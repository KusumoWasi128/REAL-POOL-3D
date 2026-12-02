import { AIDifficulty } from '../types/game';

export interface AIProfile {
  difficulty: AIDifficulty;
  label: string;
  aimErrorStdRad: number;     // angular standard deviation in radians
  powerError: number;         // fractional power error
  evaluateBankShots: boolean;
  evaluateCombos: boolean;
  useSpinControl: boolean;
  lookaheadDepth: number;     // 0 = pure greedy, 1 = considers next ball position
  thinkTimeMs: number;
}

export const AI_PROFILES: Record<AIDifficulty, AIProfile> = {
  [AIDifficulty.BEGINNER]: {
    difficulty: AIDifficulty.BEGINNER,
    label: 'Beginner',
    aimErrorStdRad: 0.085,
    powerError: 0.2,
    evaluateBankShots: false,
    evaluateCombos: false,
    useSpinControl: false,
    lookaheadDepth: 0,
    thinkTimeMs: 750,
  },
  [AIDifficulty.AMATEUR]: {
    difficulty: AIDifficulty.AMATEUR,
    label: 'Amateur',
    aimErrorStdRad: 0.048,
    powerError: 0.14,
    evaluateBankShots: false,
    evaluateCombos: false,
    useSpinControl: false,
    lookaheadDepth: 0,
    thinkTimeMs: 850,
  },
  [AIDifficulty.PROFESSIONAL]: {
    difficulty: AIDifficulty.PROFESSIONAL,
    label: 'Professional',
    aimErrorStdRad: 0.024,
    powerError: 0.08,
    evaluateBankShots: false,
    evaluateCombos: true,
    useSpinControl: true,
    lookaheadDepth: 1,
    thinkTimeMs: 950,
  },
  [AIDifficulty.EXPERT]: {
    difficulty: AIDifficulty.EXPERT,
    label: 'Expert',
    aimErrorStdRad: 0.012,
    powerError: 0.05,
    evaluateBankShots: true,
    evaluateCombos: true,
    useSpinControl: true,
    lookaheadDepth: 1,
    thinkTimeMs: 1050,
  },
  [AIDifficulty.MASTER]: {
    difficulty: AIDifficulty.MASTER,
    label: 'Master',
    aimErrorStdRad: 0.0055,
    powerError: 0.025,
    evaluateBankShots: true,
    evaluateCombos: true,
    useSpinControl: true,
    lookaheadDepth: 2,
    thinkTimeMs: 1150,
  },
};
