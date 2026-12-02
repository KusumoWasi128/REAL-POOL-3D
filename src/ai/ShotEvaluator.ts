import { EightBallRules } from '../gameplay/EightBallRules';
import { NineBallRules } from '../gameplay/NineBallRules';
import {
  BALL_RADIUS,
  POCKETS,
  TABLE_HALF_L,
  TABLE_HALF_W,
} from '../physics/TableConstants';
import { BallGroup, ShotInput } from '../types/game';
import { AIProfile } from './DifficultyManager';

export interface BallPos {
  id: number;
  x: number;
  z: number;
}

interface CandidateShot {
  score: number;
  input: ShotInput;
}

export class ShotEvaluator {
  static findBestShot(opts: {
    variant: '8ball' | '9ball';
    aiGroup: BallGroup;
    isBreakShot: boolean;
    ballInHand: boolean;
    balls: BallPos[];
    profile: AIProfile;
  }): ShotInput {
    const { variant, aiGroup, isBreakShot, ballInHand, balls, profile } = opts;

    const cue = balls.find((b) => b.id === 0) ?? { id: 0, x: -0.635, z: 0 };
    const objectBalls = balls.filter((b) => b.id !== 0);

    // Legal target IDs
    let legalTargets: number[] = [];
    if (variant === '9ball') {
      const lowest = NineBallRules.getLowestTarget(objectBalls.map((b) => b.id));
      if (lowest !== null) legalTargets = [lowest];
    } else {
      if (aiGroup === BallGroup.OPEN) {
        legalTargets = objectBalls.filter((b) => b.id !== 8).map((b) => b.id);
      } else {
        const own = EightBallRules.getRemainingForGroup(
          objectBalls.map((b) => b.id),
          aiGroup,
        );
        legalTargets = own.length > 0 ? own : [8];
      }
    }

    // Break shot: aim strongly into apex ball with slight angle variance
    if (isBreakShot) {
      const apex = objectBalls.find((b) => b.id === 1) ?? objectBalls[0];
      const aimAngle = apex ? Math.atan2(apex.z - cue.z, apex.x - cue.x) : 0;
      return {
        aimAngle: aimAngle + this.gaussianNoise(profile.aimErrorStdRad * 0.5),
        power: Math.min(1, 0.88 + (Math.random() - 0.5) * 0.1),
        spinX: 0,
        spinY: profile.useSpinControl ? 0.2 : 0,
        cueBallPlacement: ballInHand ? { x: -0.635, z: (Math.random() - 0.5) * 0.12 } : undefined,
      };
    }

    // Determine cue placement candidates if AI has ball-in-hand
    const cueCandidates: Array<{ x: number; z: number } | null> = ballInHand
      ? this.generateBallInHandCandidates(objectBalls, legalTargets)
      : [null];

    let best: CandidateShot | null = null;

    for (const placement of cueCandidates) {
      const cx = placement ? placement.x : cue.x;
      const cz = placement ? placement.z : cue.z;

      for (const targetId of legalTargets) {
        const target = objectBalls.find((b) => b.id === targetId);
        if (!target) continue;

        // 1. Direct pocket shots
        for (const pocket of POCKETS) {
          const cand = this.evaluateDirectShot(
            { x: cx, z: cz },
            target,
            pocket,
            balls,
            legalTargets,
            profile,
            placement ?? undefined,
          );
          if (cand && (!best || cand.score > best.score)) {
            best = cand;
          }
        }

        // 2. Bank shots (Expert / Master)
        if (profile.evaluateBankShots) {
          for (const pocket of POCKETS) {
            const bank = this.evaluateBankShot(
              { x: cx, z: cz },
              target,
              pocket,
              balls,
              placement ?? undefined,
            );
            if (bank && (!best || bank.score > best.score)) {
              best = bank;
            }
          }
        }
      }

      // 3. Combination shots (Pro / Expert / Master)
      if (profile.evaluateCombos && variant === '8ball') {
        for (const firstId of legalTargets) {
          const first = objectBalls.find((b) => b.id === firstId);
          if (!first) continue;
          for (const secondId of legalTargets) {
            if (secondId === firstId) continue;
            const second = objectBalls.find((b) => b.id === secondId);
            if (!second) continue;
            for (const pocket of POCKETS) {
              const combo = this.evaluateComboShot(
                { x: cx, z: cz },
                first,
                second,
                pocket,
                balls,
                placement ?? undefined,
              );
              if (combo && (!best || combo.score > best.score)) {
                best = combo;
              }
            }
          }
        }
      }
    }

    // Fallback safety hit toward a legal ball if every direct/bank/combo shot is occluded
    if (!best || best.score < 0.05) {
      const fallbackTarget = objectBalls.find((b) => legalTargets.includes(b.id)) ?? objectBalls[0];
      const placement = cueCandidates[0] ?? undefined;
      const cx = placement ? placement.x : cue.x;
      const cz = placement ? placement.z : cue.z;
      const angle = fallbackTarget
        ? Math.atan2(fallbackTarget.z - cz, fallbackTarget.x - cx)
        : 0;
      return {
        aimAngle: angle + this.gaussianNoise(profile.aimErrorStdRad),
        power: 0.42,
        spinX: 0,
        spinY: 0,
        cueBallPlacement: placement,
      };
    }

    // Apply realistic human aim & power imprecision based on difficulty
    const noisyAngle = best.input.aimAngle + this.gaussianNoise(profile.aimErrorStdRad);
    const noisyPower = Math.max(
      0.16,
      Math.min(0.98, best.input.power * (1 + (Math.random() * 2 - 1) * profile.powerError)),
    );

    return {
      ...best.input,
      aimAngle: noisyAngle,
      power: noisyPower,
    };
  }

  private static evaluateDirectShot(
    cue: { x: number; z: number },
    target: BallPos,
    pocket: { x: number; z: number },
    allBalls: BallPos[],
    legalTargets: number[],
    profile: AIProfile,
    placement?: { x: number; z: number },
  ): CandidateShot | null {
    const toPocketX = pocket.x - target.x;
    const toPocketZ = pocket.z - target.z;
    const distToPocket = Math.hypot(toPocketX, toPocketZ);
    if (distToPocket < 0.01) return null;

    const dirPx = toPocketX / distToPocket;
    const dirPz = toPocketZ / distToPocket;

    // Ghost ball center behind target along pocket line
    const ghostX = target.x - dirPx * (BALL_RADIUS * 2);
    const ghostZ = target.z - dirPz * (BALL_RADIUS * 2);

    // Ghost ball must lie inside table bounds
    if (
      Math.abs(ghostX) > TABLE_HALF_L - BALL_RADIUS * 0.6 ||
      Math.abs(ghostZ) > TABLE_HALF_W - BALL_RADIUS * 0.6
    ) {
      return null;
    }

    const toGhostX = ghostX - cue.x;
    const toGhostZ = ghostZ - cue.z;
    const distCueToGhost = Math.hypot(toGhostX, toGhostZ);
    if (distCueToGhost < 0.01) return null;

    const dirCx = toGhostX / distCueToGhost;
    const dirCz = toGhostZ / distCueToGhost;

    // Cut angle dot product: 1.0 = dead straight, 0.0 = 90-degree impossible thin cut
    const cutDot = dirCx * dirPx + dirCz * dirPz;
    if (cutDot < 0.2) return null;

    // Check occlusion along cue -> ghost and target -> pocket
    if (this.isSegmentOccluded(cue.x, cue.z, ghostX, ghostZ, allBalls, [0, target.id])) {
      return null;
    }
    if (this.isSegmentOccluded(target.x, target.z, pocket.x, pocket.z, allBalls, [0, target.id])) {
      return null;
    }

    // Score shot quality
    let score = cutDot * 1.4 - distToPocket * 0.25 - distCueToGhost * 0.16;

    // Scratch penalty check: does cue ball line after hit point straight into another pocket?
    const tangentX = -dirPx;
    const tangentZ = dirPz;
    for (const p of POCKETS) {
      const tx = p.x - ghostX;
      const tz = p.z - ghostZ;
      const td = Math.hypot(tx, tz) || 1;
      const align = Math.abs((tx / td) * tangentX + (tz / td) * tangentZ);
      if (align > 0.96 && cutDot < 0.92) {
        score -= 0.45;
      }
    }

    // Lookahead leave score (Master / Expert / Pro)
    let spinY = 0;
    if (profile.lookaheadDepth > 0) {
      const remainingOthers = allBalls.filter(
        (b) => b.id !== 0 && b.id !== target.id && legalTargets.includes(b.id),
      );
      if (remainingOthers.length > 0) {
        const nextBall = remainingOthers[0];
        const distToNext = Math.hypot(nextBall.x - ghostX, nextBall.z - ghostZ);
        score += Math.max(0, 0.35 - distToNext * 0.15);
      }
      if (profile.useSpinControl) {
        spinY = cutDot > 0.88 ? -0.35 : 0.2;
      }
    }

    const requiredPower = Math.min(0.86, Math.max(0.28, (distCueToGhost + distToPocket) * 0.28 / Math.max(0.45, cutDot)));

    return {
      score,
      input: {
        aimAngle: Math.atan2(dirCz, dirCx),
        power: requiredPower,
        spinX: 0,
        spinY,
        cueBallPlacement: placement,
      },
    };
  }

  private static evaluateBankShot(
    cue: { x: number; z: number },
    target: BallPos,
    pocket: { x: number; z: number },
    allBalls: BallPos[],
    placement?: { x: number; z: number },
  ): CandidateShot | null {
    // Mirror pocket across top (-Z) and bottom (+Z) cushions
    const rails = [-TABLE_HALF_W + BALL_RADIUS, TABLE_HALF_W - BALL_RADIUS];
    let best: CandidateShot | null = null;

    for (const railZ of rails) {
      const mirrorPz = 2 * railZ - pocket.z;
      const vx = pocket.x - target.x;
      const vz = mirrorPz - target.z;
      const len = Math.hypot(vx, vz) || 1;
      const dx = vx / len;
      const dz = vz / len;

      const ghostX = target.x - dx * (BALL_RADIUS * 2);
      const ghostZ = target.z - dz * (BALL_RADIUS * 2);
      const cx = ghostX - cue.x;
      const cz = ghostZ - cue.z;
      const clen = Math.hypot(cx, cz) || 1;
      const cutDot = (cx / clen) * dx + (cz / clen) * dz;
      if (cutDot < 0.55) continue;

      if (this.isSegmentOccluded(cue.x, cue.z, ghostX, ghostZ, allBalls, [0, target.id])) continue;

      const score = cutDot * 0.65 - 0.35; // Bank shots naturally lower priority than clean direct shots
      if (!best || score > best.score) {
        best = {
          score,
          input: {
            aimAngle: Math.atan2(cz, cx),
            power: 0.62,
            spinX: 0,
            spinY: 0,
            cueBallPlacement: placement,
          },
        };
      }
    }
    return best;
  }

  private static evaluateComboShot(
    cue: { x: number; z: number },
    first: BallPos,
    second: BallPos,
    pocket: { x: number; z: number },
    allBalls: BallPos[],
    placement?: { x: number; z: number },
  ): CandidateShot | null {
    const pDx = pocket.x - second.x;
    const pDz = pocket.z - second.z;
    const pLen = Math.hypot(pDx, pDz) || 1;
    const ghost2X = second.x - (pDx / pLen) * (BALL_RADIUS * 2);
    const ghost2Z = second.z - (pDz / pLen) * (BALL_RADIUS * 2);

    const fDx = ghost2X - first.x;
    const fDz = ghost2Z - first.z;
    const fLen = Math.hypot(fDx, fDz) || 1;
    const dot2 = (fDx / fLen) * (pDx / pLen) + (fDz / fLen) * (pDz / pLen);
    if (dot2 < 0.65) return null;

    const ghost1X = first.x - (fDx / fLen) * (BALL_RADIUS * 2);
    const ghost1Z = first.z - (fDz / fLen) * (BALL_RADIUS * 2);
    const cDx = ghost1X - cue.x;
    const cDz = ghost1Z - cue.z;
    const cLen = Math.hypot(cDx, cDz) || 1;
    const dot1 = (cDx / cLen) * (fDx / fLen) + (cDz / cLen) * (fDz / fLen);
    if (dot1 < 0.55) return null;

    if (this.isSegmentOccluded(cue.x, cue.z, ghost1X, ghost1Z, allBalls, [0, first.id, second.id])) {
      return null;
    }

    return {
      score: dot1 * dot2 * 0.85 - 0.15,
      input: {
        aimAngle: Math.atan2(cDz, cDx),
        power: 0.6,
        spinX: 0,
        spinY: 0,
        cueBallPlacement: placement,
      },
    };
  }

  private static isSegmentOccluded(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    balls: BallPos[],
    ignoreIds: number[],
  ): boolean {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 1e-6) return false;
    const blockR = BALL_RADIUS * 1.96;
    const blockRSq = blockR * blockR;

    for (const b of balls) {
      if (ignoreIds.includes(b.id)) continue;
      const t = Math.max(0, Math.min(1, ((b.x - x1) * dx + (b.z - z1) * dz) / lenSq));
      const px = x1 + t * dx;
      const pz = z1 + t * dz;
      const dSq = (b.x - px) ** 2 + (b.z - pz) ** 2;
      if (dSq < blockRSq) return true;
    }
    return false;
  }

  private static generateBallInHandCandidates(
    objectBalls: BallPos[],
    legalTargets: number[],
  ): Array<{ x: number; z: number }> {
    const candidates: Array<{ x: number; z: number }> = [];
    for (const targetId of legalTargets.slice(0, 4)) {
      const target = objectBalls.find((b) => b.id === targetId);
      if (!target) continue;
      for (const pocket of POCKETS) {
        const dx = target.x - pocket.x;
        const dz = target.z - pocket.z;
        const len = Math.hypot(dx, dz) || 1;
        const cx = target.x + (dx / len) * 0.34;
        const cz = target.z + (dz / len) * 0.34;
        if (
          Math.abs(cx) < TABLE_HALF_L - BALL_RADIUS * 2 &&
          Math.abs(cz) < TABLE_HALF_W - BALL_RADIUS * 2
        ) {
          const overlaps = objectBalls.some(
            (b) => Math.hypot(b.x - cx, b.z - cz) < BALL_RADIUS * 2.2,
          );
          if (!overlaps) candidates.push({ x: cx, z: cz });
        }
      }
    }
    if (candidates.length === 0) {
      candidates.push({ x: -0.635, z: 0 });
    }
    return candidates.slice(0, 6);
  }

  private static gaussianNoise(std: number): number {
    const u1 = Math.max(1e-6, Math.random());
    const u2 = Math.random();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * std;
  }
}
