import { ShotCollisionReport } from '../physics/CollisionManager';
import { PocketedEvent } from '../physics/PocketDetector';

export interface NineBallEvaluationInput {
  activePlayer: 1 | 2;
  isBreakShot: boolean;
  isPushOutShot: boolean;
  remainingBallsBeforeShot: number[]; // excluding cue ball 0
  pocketedEvents: PocketedEvent[];
  collisionReport: ShotCollisionReport;
}

export interface NineBallEvaluationResult {
  nextPlayer: 1 | 2;
  foul: boolean;
  foulReason: string | null;
  ballInHand: boolean;
  canPushOutNext: boolean;
  pushOutChoiceForOpponent: boolean;
  winner: 1 | 2 | null;
  winReason: string | null;
  respotCueBall: boolean;
  respotNineBall: boolean;
  message: string;
}

export class NineBallRules {
  static getLowestTarget(activeBalls: number[]): number | null {
    const objs = activeBalls.filter((id) => id >= 1 && id <= 9);
    if (objs.length === 0) return null;
    return Math.min(...objs);
  }

  static evaluateShot(input: NineBallEvaluationInput): NineBallEvaluationResult {
    const {
      activePlayer,
      isBreakShot,
      isPushOutShot,
      remainingBallsBeforeShot,
      pocketedEvents,
      collisionReport,
    } = input;

    const otherPlayer: 1 | 2 = activePlayer === 1 ? 2 : 1;
    const lowestTarget = this.getLowestTarget(remainingBallsBeforeShot) ?? 1;
    const pocketedIds = pocketedEvents.map((e) => e.ballId);
    const cueScratched = pocketedIds.includes(0);
    const ninePocketed = pocketedIds.includes(9);
    const objectPocketed = pocketedIds.filter((id) => id >= 1 && id <= 9);

    // Push Out shot: no ball-first or cushion foul applies, only scratch is a foul
    if (isPushOutShot) {
      if (cueScratched) {
        return {
          nextPlayer: otherPlayer,
          foul: true,
          foulReason: 'Scratch saat Push Out!',
          ballInHand: true,
          canPushOutNext: false,
          pushOutChoiceForOpponent: false,
          winner: null,
          winReason: null,
          respotCueBall: true,
          respotNineBall: ninePocketed,
          message: 'Scratch saat Push Out — Lawan mendapat Bola Bebas.',
        };
      }
      return {
        nextPlayer: otherPlayer,
        foul: false,
        foulReason: null,
        ballInHand: false,
        canPushOutNext: false,
        pushOutChoiceForOpponent: true,
        winner: null,
        winReason: null,
        respotCueBall: false,
        respotNineBall: ninePocketed,
        message: 'Push Out selesai — Lawan boleh lanjut atau kembalikan giliran.',
      };
    }

    let foul = false;
    let foulReason: string | null = null;

    if (cueScratched) {
      foul = true;
      foulReason = 'Scratch! Bola putih masuk lubang.';
    } else if (collisionReport.firstCueHitBallId === null) {
      foul = true;
      foulReason = 'Foul: Bola putih tidak mengenai bola apa pun.';
    } else if (collisionReport.firstCueHitBallId !== lowestTarget) {
      foul = true;
      foulReason = `Foul: Harus mengenai bola terkecil (#${lowestTarget}) lebih dulu.`;
    } else if (
      pocketedEvents.length === 0 &&
      !collisionReport.cushionHitAfterContact &&
      !(isBreakShot && collisionReport.cushionCollisions >= 4)
    ) {
      foul = true;
      foulReason = 'Foul: Tidak ada bola masuk dan tidak ada bola menyentuh bantalan.';
    }

    if (foul) {
      return {
        nextPlayer: otherPlayer,
        foul: true,
        foulReason,
        ballInHand: true,
        canPushOutNext: false,
        pushOutChoiceForOpponent: false,
        winner: null,
        winReason: null,
        respotCueBall: cueScratched,
        respotNineBall: ninePocketed,
        message: foulReason || 'Foul — Bola Bebas.',
      };
    }

    if (ninePocketed) {
      return {
        nextPlayer: activePlayer,
        foul: false,
        foulReason: null,
        ballInHand: false,
        canPushOutNext: false,
        pushOutChoiceForOpponent: false,
        winner: activePlayer,
        winReason: isBreakShot ? 'Golden Break! Bola 9 masuk saat break!' : 'Bola 9 masuk secara sah!',
        respotCueBall: false,
        respotNineBall: false,
        message: isBreakShot ? 'Golden Break! Menang!' : 'Bola 9 masuk! Menang!',
      };
    }

    const madeAny = objectPocketed.length > 0;
    return {
      nextPlayer: madeAny ? activePlayer : otherPlayer,
      foul: false,
      foulReason: null,
      ballInHand: false,
      canPushOutNext: isBreakShot && !madeAny,
      pushOutChoiceForOpponent: false,
      winner: null,
      winReason: null,
      respotCueBall: false,
      respotNineBall: false,
      message: madeAny
        ? 'Pukulan bagus! Lanjutkan giliran.'
        : isBreakShot
        ? 'Break sah! Lawan boleh memukul atau Push Out.'
        : 'Giliran berpindah ke lawan.',
    };
  }
}
