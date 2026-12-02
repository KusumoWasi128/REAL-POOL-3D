import { BALL_RADIUS, TABLE_HALF_L, TABLE_HALF_W } from '../physics/TableConstants';
import { EquipmentStats } from '../types/game';

export interface AimRayResult {
  endX: number;
  endZ: number;
  hitKind: 'ball' | 'cushion' | 'none';
  hitBall: {
    id: number;
    x: number;
    z: number;
    targetX: number;
    targetZ: number;
  } | null;
  cueBounce: {
    startX: number;
    startZ: number;
    endX: number;
    endZ: number;
  } | null;
}

function clampRayToTable(
  startX: number,
  startZ: number,
  dirX: number,
  dirZ: number,
  desiredLen: number,
): { x: number; z: number; hitWall: 'x' | 'z' | null; dist: number } {
  const marginX = TABLE_HALF_L - BALL_RADIUS;
  const marginZ = TABLE_HALF_W - BALL_RADIUS;
  let maxT = desiredLen;
  let hitWall: 'x' | 'z' | null = null;

  if (dirX > 1e-5) {
    const tx = (marginX - startX) / dirX;
    if (tx < maxT) {
      maxT = tx;
      hitWall = 'x';
    }
  } else if (dirX < -1e-5) {
    const tx = (-marginX - startX) / dirX;
    if (tx < maxT) {
      maxT = tx;
      hitWall = 'x';
    }
  }

  if (dirZ > 1e-5) {
    const tz = (marginZ - startZ) / dirZ;
    if (tz < maxT) {
      maxT = tz;
      hitWall = 'z';
    }
  } else if (dirZ < -1e-5) {
    const tz = (-marginZ - startZ) / dirZ;
    if (tz < maxT) {
      maxT = tz;
      hitWall = 'z';
    }
  }

  maxT = Math.max(0.01, maxT);
  return {
    x: startX + dirX * maxT,
    z: startZ + dirZ * maxT,
    hitWall,
    dist: maxT,
  };
}

export class ShotController {
  /**
   * Computes swept circle-circle intersection for ghost ball, object-ball path,
   * cue-ball post-impact deflection (tangent + follow/draw), and cushion rebound.
   */
  static computeAimPreview(
    cuePos: { x: number; z: number },
    aimAngle: number,
    activeBalls: Array<{ id: number; x: number; z: number }>,
    maxGuideFactor: number, // 0.35..1.0 based on Aim stat & settings
    spinX = 0,
    spinY = 0,
  ): AimRayResult {
    const dx = Math.cos(aimAngle);
    const dz = Math.sin(aimAngle);
    const minDist = BALL_RADIUS * 2;
    const minDistSq = minDist * minDist;

    // Distance to table cushion walls
    const wallRay = clampRayToTable(cuePos.x, cuePos.z, dx, dz, 3.2);
    let bestT = Math.max(0.05, wallRay.dist);
    let hitTarget: { id: number; x: number; z: number } | null = null;

    for (const b of activeBalls) {
      if (b.id === 0) continue;
      const ocX = b.x - cuePos.x;
      const ocZ = b.z - cuePos.z;
      const proj = ocX * dx + ocZ * dz;
      if (proj <= 0) continue;
      const perpSq = ocX * ocX + ocZ * ocZ - proj * proj;
      if (perpSq >= minDistSq) continue;
      const thc = Math.sqrt(minDistSq - perpSq);
      const t = proj - thc;
      if (t > 0.001 && t < bestT) {
        bestT = t;
        hitTarget = b;
      }
    }

    const endX = cuePos.x + dx * bestT;
    const endZ = cuePos.z + dz * bestT;

    // Case 1: Cue ball hits an object ball first
    if (hitTarget) {
      const nxRaw = hitTarget.x - endX;
      const nzRaw = hitTarget.z - endZ;
      const nLen = Math.hypot(nxRaw, nzRaw) || 1;
      const nx = nxRaw / nLen;
      const nz = nzRaw / nLen;

      // Fuller hit transfers more speed to object ball
      const cosCut = Math.max(0, Math.min(1, dx * nx + dz * nz));
      const objLen = (0.16 + maxGuideFactor * 0.62) * (0.45 + 0.55 * cosCut);
      const clampedObj = clampRayToTable(hitTarget.x, hitTarget.z, nx, nz, objLen);

      // Post-impact cue ball direction:
      // Elastic tangential deflection (90 deg to line of centers) + topspin(follow)/backspin(draw) curve
      const tangX = dx - cosCut * nx;
      const tangZ = dz - cosCut * nz;
      const postX = tangX + spinY * 0.48 * dx;
      const postZ = tangZ + spinY * 0.48 * dz;
      const postMag = Math.hypot(postX, postZ);

      let cueBounce: AimRayResult['cueBounce'] = null;
      if (postMag > 0.04) {
        const ucx = postX / postMag;
        const ucz = postZ / postMag;
        const cueDeflLen = (0.14 + maxGuideFactor * 0.46) * Math.min(1, postMag * 1.15);
        const clampedCue = clampRayToTable(endX, endZ, ucx, ucz, cueDeflLen);
        cueBounce = {
          startX: endX,
          startZ: endZ,
          endX: clampedCue.x,
          endZ: clampedCue.z,
        };
      }

      return {
        endX,
        endZ,
        hitKind: 'ball',
        hitBall: {
          id: hitTarget.id,
          x: hitTarget.x,
          z: hitTarget.z,
          targetX: clampedObj.x,
          targetZ: clampedObj.z,
        },
        cueBounce,
      };
    }

    // Case 2: Cue ball hits a cushion directly — compute reflected rebound (with subtle sidespin throw)
    if (wallRay.hitWall) {
      let rx = wallRay.hitWall === 'x' ? -dx : dx;
      let rz = wallRay.hitWall === 'z' ? -dz : dz;

      // Subtle english (spinX) deflection along rail tangent
      if (Math.abs(spinX) > 0.05) {
        const throwRad = spinX * 0.14;
        const cosR = Math.cos(throwRad);
        const sinR = Math.sin(throwRad);
        const trx = rx * cosR - rz * sinR;
        const trz = rx * sinR + rz * cosR;
        rx = trx;
        rz = trz;
      }

      const rLen = Math.hypot(rx, rz) || 1;
      const urx = rx / rLen;
      const urz = rz / rLen;
      const bounceDesired = 0.24 + maxGuideFactor * 0.62;
      const reboundWall = clampRayToTable(endX, endZ, urx, urz, bounceDesired);
      let bounceT = reboundWall.dist;
      let kickHit: { id: number; x: number; z: number } | null = null;

      // Check if cushion rebound intersects an object ball (kick-shot preview!)
      for (const b of activeBalls) {
        if (b.id === 0) continue;
        const ocX = b.x - endX;
        const ocZ = b.z - endZ;
        const proj = ocX * urx + ocZ * urz;
        if (proj <= 0) continue;
        const perpSq = ocX * ocX + ocZ * ocZ - proj * proj;
        if (perpSq >= minDistSq) continue;
        const thc = Math.sqrt(minDistSq - perpSq);
        const t = proj - thc;
        if (t > 0.01 && t < bounceT) {
          bounceT = t;
          kickHit = b;
        }
      }

      const bEndX = endX + urx * bounceT;
      const bEndZ = endZ + urz * bounceT;
      let kickObj: AimRayResult['hitBall'] = null;
      if (kickHit) {
        const knx = kickHit.x - bEndX;
        const knz = kickHit.z - bEndZ;
        const knLen = Math.hypot(knx, knz) || 1;
        const clampedKick = clampRayToTable(
          kickHit.x,
          kickHit.z,
          knx / knLen,
          knz / knLen,
          0.18 + maxGuideFactor * 0.35,
        );
        kickObj = {
          id: kickHit.id,
          x: kickHit.x,
          z: kickHit.z,
          targetX: clampedKick.x,
          targetZ: clampedKick.z,
        };
      }

      return {
        endX,
        endZ,
        hitKind: 'cushion',
        hitBall: kickObj,
        cueBounce: {
          startX: endX,
          startZ: endZ,
          endX: bEndX,
          endZ: bEndZ,
        },
      };
    }

    return { endX, endZ, hitKind: 'none', hitBall: null, cueBounce: null };
  }

  /**
   * Maps normalized power (0..1) + spin + equipment stats to actual cue ball velocity & spin.
   * Equipment gives a balanced edge (up to ~14% power, ~18% spin control, slight jitter reduction)
   * so player skill remains the primary factor.
   */
  static resolveStrikeParams(
    rawPower: number,
    rawSpinX: number,
    rawSpinY: number,
    aimAngle: number,
    stats: EquipmentStats,
  ): { speed: number; spinX: number; spinY: number; angle: number } {
    const powerScale = 1 + ((stats.power - 30) / 100) * 0.18;
    const clampedPower = Math.max(0.06, Math.min(1, rawPower));
    // Non-linear power curve gives fine soft-touch control at low power and strong break at 100%
    const speed = (0.85 + Math.pow(clampedPower, 1.35) * 7.8) * powerScale;

    const spinScale = 0.8 + (stats.spin / 100) * 0.35;
    const spinX = Math.max(-1, Math.min(1, rawSpinX)) * spinScale;
    const spinY = Math.max(-1, Math.min(1, rawSpinY)) * spinScale;

    // Slight miscue inaccuracy ONLY if extreme spin is applied with very low Chalk/Control at high power
    const spinMag = Math.hypot(rawSpinX, rawSpinY);
    const controlFactor = stats.control / 100;
    const miscueRisk = Math.max(0, spinMag - (0.68 + controlFactor * 0.28)) * clampedPower;
    const jitter = miscueRisk > 0 ? (Math.random() - 0.5) * miscueRisk * 0.045 : 0;

    return {
      speed,
      spinX,
      spinY,
      angle: aimAngle + jitter,
    };
  }
}
