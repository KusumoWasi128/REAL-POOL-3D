import { ShotCollisionReport } from '../physics/CollisionManager';
import { PocketedEvent } from '../physics/PocketDetector';
import { BallGroup } from '../types/game';

export interface EightBallEvaluationInput {
  activePlayer: 1 | 2;
  player1Group: BallGroup;
  player2Group: BallGroup;
  isBreakShot: boolean;
  remainingBallsBeforeShot: number[]; // excluding cue ball 0
  pocketedEvents: PocketedEvent[];
  collisionReport: ShotCollisionReport;
}

export interface EightBallEvaluationResult {
  nextPlayer: 1 | 2;
  player1Group: BallGroup;
  player2Group: BallGroup;
  foul: boolean;
  foulReason: string | null;
  ballInHand: boolean;
  winner: 1 | 2 | null;
  winReason: string | null;
  respotCueBall: boolean;
  respotEightBall: boolean;
  message: string;
}

export class EightBallRules {
  static isSolid(id: number): boolean {
    return id >= 1 && id <= 7;
  }

  static isStripe(id: number): boolean {
    return id >= 9 && id <= 15;
  }

  static getRemainingForGroup(activeBalls: number[], group: BallGroup): number[] {
    if (group === BallGroup.SOLIDS) return activeBalls.filter((id) => this.isSolid(id));
    if (group === BallGroup.STRIPES) return activeBalls.filter((id) => this.isStripe(id));
    return activeBalls.filter((id) => id !== 8);
  }

  static evaluateShot(input: EightBallEvaluationInput): EightBallEvaluationResult {
    const {
      activePlayer,
      isBreakShot,
      remainingBallsBeforeShot,
      pocketedEvents,
      collisionReport,
    } = input;

    let p1Group = input.player1Group;
    let p2Group = input.player2Group;
    const otherPlayer: 1 | 2 = activePlayer === 1 ? 2 : 1;
    const activeGroup = activePlayer === 1 ? p1Group : p2Group;

    const pocketedIds = pocketedEvents.map((e) => e.ballId);
    const cueScratched = pocketedIds.includes(0);
    const eightPocketed = pocketedIds.includes(8);
    const objectPocketed = pocketedIds.filter((id) => id !== 0 && id !== 8);

    // Count player's remaining group balls before shot
    const activeGroupRemainingBefore =
      activeGroup === BallGroup.OPEN
        ? remainingBallsBeforeShot.filter((id) => id !== 8)
        : this.getRemainingForGroup(remainingBallsBeforeShot, activeGroup);

    // Special break shot rules
    if (isBreakShot) {
      if (eightPocketed && cueScratched) {
        return {
          nextPlayer: otherPlayer,
          player1Group: p1Group,
          player2Group: p2Group,
          foul: true,
          foulReason: 'Scratch saat break! Bola 8 diletakkan ulang.',
          ballInHand: true,
          winner: null,
          winReason: null,
          respotCueBall: true,
          respotEightBall: true,
          message: 'Foul saat break — Lawan mendapat Bola Bebas (Ball in Hand).',
        };
      }
      if (eightPocketed) {
        // Respot 8 ball cleanly & player continues if object balls also dropped
        return {
          nextPlayer: objectPocketed.length > 0 ? activePlayer : otherPlayer,
          player1Group: p1Group,
          player2Group: p2Group,
          foul: false,
          foulReason: null,
          ballInHand: false,
          winner: null,
          winReason: null,
          respotCueBall: false,
          respotEightBall: true,
          message: 'Bola 8 masuk saat break dan diletakkan ulang.',
        };
      }
      if (cueScratched) {
        return {
          nextPlayer: otherPlayer,
          player1Group: p1Group,
          player2Group: p2Group,
          foul: true,
          foulReason: 'Bola putih masuk lubang saat break!',
          ballInHand: true,
          winner: null,
          winReason: null,
          respotCueBall: true,
          respotEightBall: false,
          message: 'Scratch saat break — Bola Bebas.',
        };
      }
      const legalBreak = objectPocketed.length > 0 || collisionReport.cushionCollisions >= 4;
      if (!legalBreak) {
        return {
          nextPlayer: otherPlayer,
          player1Group: p1Group,
          player2Group: p2Group,
          foul: true,
          foulReason: 'Break tidak sah (kurang dari 4 pantulan bantalan).',
          ballInHand: true,
          winner: null,
          winReason: null,
          respotCueBall: false,
          respotEightBall: false,
          message: 'Break tidak sah — Lawan mendapat Bola Bebas.',
        };
      }
      return {
        nextPlayer: objectPocketed.length > 0 ? activePlayer : otherPlayer,
        player1Group: p1Group,
        player2Group: p2Group,
        foul: false,
        foulReason: null,
        ballInHand: false,
        winner: null,
        winReason: null,
        respotCueBall: false,
        respotEightBall: false,
        message: objectPocketed.length > 0 ? 'Break bagus! Meja masih terbuka.' : 'Break sah. Meja terbuka.',
      };
    }

    // Standard post-break shot validation
    let foul = false;
    let foulReason: string | null = null;

    if (cueScratched) {
      foul = true;
      foulReason = 'Scratch! Bola putih masuk lubang.';
    } else if (collisionReport.firstCueHitBallId === null) {
      foul = true;
      foulReason = 'Foul: Bola putih tidak mengenai bola sasaran.';
    } else {
      const firstHit = collisionReport.firstCueHitBallId;
      if (activeGroup === BallGroup.OPEN) {
        if (firstHit === 8) {
          foul = true;
          foulReason = 'Foul: Tidak boleh memukul Bola 8 pertama saat meja terbuka.';
        }
      } else if (activeGroupRemainingBefore.length > 0) {
        const hitOwn =
          (activeGroup === BallGroup.SOLIDS && this.isSolid(firstHit)) ||
          (activeGroup === BallGroup.STRIPES && this.isStripe(firstHit));
        if (!hitOwn) {
          foul = true;
          foulReason = `Foul: Harus mengenai bola ${activeGroup === BallGroup.SOLIDS ? 'Solid' : 'Stripe'} terlebih dahulu.`;
        }
      } else {
        // Player was shooting for the 8-Ball
        if (firstHit !== 8) {
          foul = true;
          foulReason = 'Foul: Harus mengenai Bola 8 terlebih dahulu.';
        }
      }

      if (!foul && pocketedEvents.length === 0 && !collisionReport.cushionHitAfterContact) {
        foul = true;
        foulReason = 'Foul: Tidak ada bola masuk dan tidak ada bola menyentuh bantalan setelah tumbukan.';
      }
    }

    // 8-ball resolution
    if (eightPocketed) {
      const clearedGroup = activeGroup !== BallGroup.OPEN && activeGroupRemainingBefore.length === 0;
      if (!foul && clearedGroup) {
        return {
          nextPlayer: activePlayer,
          player1Group: p1Group,
          player2Group: p2Group,
          foul: false,
          foulReason: null,
          ballInHand: false,
          winner: activePlayer,
          winReason: 'Bola 8 masuk secara sah!',
          respotCueBall: false,
          respotEightBall: false,
          message: 'Bola 8 masuk secara sah! Menang!',
        };
      }
      return {
        nextPlayer: otherPlayer,
        player1Group: p1Group,
        player2Group: p2Group,
        foul: true,
        foulReason: foulReason || 'Bola 8 masuk terlalu awal!',
        ballInHand: false,
        winner: otherPlayer,
        winReason: cueScratched
          ? 'Bola putih scratch saat memasukkan Bola 8.'
          : 'Bola 8 masuk sebelum kelompok bola habis.',
        respotCueBall: cueScratched,
        respotEightBall: false,
        message: 'Bola 8 masuk ilegal — Kalah!',
      };
    }

    // Assign groups on first legal post-break pocketing if table is open
    if (!foul && activeGroup === BallGroup.OPEN && objectPocketed.length > 0) {
      const solidsMade = objectPocketed.some((id) => this.isSolid(id));
      const stripesMade = objectPocketed.some((id) => this.isStripe(id));
      if (solidsMade && !stripesMade) {
        if (activePlayer === 1) {
          p1Group = BallGroup.SOLIDS;
          p2Group = BallGroup.STRIPES;
        } else {
          p2Group = BallGroup.SOLIDS;
          p1Group = BallGroup.STRIPES;
        }
      } else if (stripesMade && !solidsMade) {
        if (activePlayer === 1) {
          p1Group = BallGroup.STRIPES;
          p2Group = BallGroup.SOLIDS;
        } else {
          p2Group = BallGroup.STRIPES;
          p1Group = BallGroup.SOLIDS;
        }
      } else {
        // Both solid & stripe dropped on open shot: assign first pocketed object ball
        const firstId = objectPocketed[0];
        const chosen = this.isSolid(firstId) ? BallGroup.SOLIDS : BallGroup.STRIPES;
        const other = chosen === BallGroup.SOLIDS ? BallGroup.STRIPES : BallGroup.SOLIDS;
        if (activePlayer === 1) {
          p1Group = chosen;
          p2Group = other;
        } else {
          p2Group = chosen;
          p1Group = other;
        }
      }
    }

    if (foul) {
      return {
        nextPlayer: otherPlayer,
        player1Group: p1Group,
        player2Group: p2Group,
        foul: true,
        foulReason,
        ballInHand: true,
        winner: null,
        winReason: null,
        respotCueBall: cueScratched,
        respotEightBall: false,
        message: foulReason || 'Foul — Bola Bebas.',
      };
    }

    // Did active player pocket one of their own balls?
    const updatedActiveGroup = activePlayer === 1 ? p1Group : p2Group;
    const madeOwnBall =
      updatedActiveGroup === BallGroup.SOLIDS
        ? objectPocketed.some((id) => this.isSolid(id))
        : updatedActiveGroup === BallGroup.STRIPES
        ? objectPocketed.some((id) => this.isStripe(id))
        : objectPocketed.length > 0;

    return {
      nextPlayer: madeOwnBall ? activePlayer : otherPlayer,
      player1Group: p1Group,
      player2Group: p2Group,
      foul: false,
      foulReason: null,
      ballInHand: false,
      winner: null,
      winReason: null,
      respotCueBall: false,
      respotEightBall: false,
      message: madeOwnBall ? 'Pukulan bagus! Lanjutkan giliran.' : 'Giliran berpindah ke lawan.',
    };
  }
}
