import { AIDifficulty, BallGroup, ShotInput } from '../types/game';
import { AI_PROFILES } from './DifficultyManager';
import { BallPos, ShotEvaluator } from './ShotEvaluator';

export class AIController {
  private timerId: number | null = null;

  cancel(): void {
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  planAndExecute(
    opts: {
      difficulty: AIDifficulty;
      variant: '8ball' | '9ball';
      aiGroup: BallGroup;
      isBreakShot: boolean;
      ballInHand: boolean;
      balls: BallPos[];
    },
    onAimReady: (shot: ShotInput) => void,
    onExecuteShot: (shot: ShotInput) => void,
  ): void {
    this.cancel();
    const profile = AI_PROFILES[opts.difficulty];

    const shot = ShotEvaluator.findBestShot({
      variant: opts.variant,
      aiGroup: opts.aiGroup,
      isBreakShot: opts.isBreakShot,
      ballInHand: opts.ballInHand,
      balls: opts.balls,
      profile,
    });

    // Show AI aiming on table, then execute shot smoothly
    this.timerId = window.setTimeout(() => {
      onAimReady(shot);
      this.timerId = window.setTimeout(() => {
        onExecuteShot(shot);
      }, Math.round(profile.thinkTimeMs * 0.6));
    }, Math.round(profile.thinkTimeMs * 0.45));
  }
}
