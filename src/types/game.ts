export enum GameMode {
  EIGHT_BALL = 'eight_ball',
  NINE_BALL = 'nine_ball',
  PRACTICE = 'practice',
  VS_AI = 'vs_ai',
  TOURNAMENT = 'tournament',
  CHALLENGE = 'challenge',
  TIME_ATTACK = 'time_attack',
  LOCAL_MP = 'local_mp',
  WIFI_MP = 'wifi_mp',
}

export enum AIDifficulty {
  BEGINNER = 'beginner',
  AMATEUR = 'amateur',
  PROFESSIONAL = 'professional',
  EXPERT = 'expert',
  MASTER = 'master',
}

export enum QualityPreset {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
}

export enum CameraPreset {
  PERSPECTIVE = 'perspective',
  ANGLED = 'angled',
  AIMING = 'aiming',
  FOLLOW = 'follow',
}

export enum BallGroup {
  OPEN = 'open',
  SOLIDS = 'solids',
  STRIPES = 'stripes',
}

export enum EquipmentCategory {
  CUE = 'cue',
  GLOVE = 'glove',
  TIP = 'tip',
  CHALK = 'chalk',
}

export enum EquipmentRarity {
  COMMON = 'Common',
  UNCOMMON = 'Uncommon',
  RARE = 'Rare',
  EPIC = 'Epic',
  LEGENDARY = 'Legendary',
}

export interface EquipmentStats {
  aim: number;        // 0-100 (extends aim guide & reduces jitter)
  power: number;      // 0-100 (max strike impulse multiplier)
  spin: number;       // 0-100 (spin responsiveness & english transfer)
  control: number;    // 0-100 (cue ball stability & miscue resistance)
}

export interface EquipmentItem {
  id: string;
  name: string;
  category: EquipmentCategory;
  rarity: EquipmentRarity;
  description: string;
  baseStats: EquipmentStats;
  maxLevel: number;
  priceCoins: number;
  priceGems: number;
  visualTheme: string;
  accentHex: string;
}

export interface OwnedEquipmentState {
  id: string;
  level: number;
  unlockedAt: number;
}

export interface UpgradeHistoryEntry {
  itemId: string;
  itemName: string;
  fromLevel: number;
  toLevel: number;
  costCoins: number;
  costMaterials: number;
  timestamp: number;
}

export interface BallSnapshot {
  id: number; // 0 = cue ball, 1..15 = object balls
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  pocketed: boolean;
}

export interface ShotInput {
  aimAngle: number;       // radians in XZ plane
  power: number;          // 0.05..1.0
  spinX: number;          // -1..1 (left/right english)
  spinY: number;          // -1..1 (draw/topspin)
  cueBallPlacement?: { x: number; z: number };
}

export interface PlayerProfile {
  name: string;
  avatarId: string;
  level: number;
  xp: number;
  coins: number;
  gems: number;
  trophyPoints: number;
  upgradeMaterials: number;
  wins: number;
  losses: number;
  matchesPlayed: number;
  ballsPocketed: number;
  tournamentWins: number;
  bankShotsMade: number;
  comboShotsMade: number;
  longShotsMade: number;
  spinShotsMade: number;
  timeAttackHighScore: number;
  bestStreak: number;
  currentStreak: number;
  title: string;
}

export interface GameSettings {
  quality: QualityPreset;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  muted: boolean;
  aimAssistLength: number; // 0.5..1.0
  invertAimDrag: boolean;
  sensitivity: number;
}

export interface MatchRecord {
  id: string;
  mode: GameMode;
  variant: '8ball' | '9ball' | 'time_attack' | 'challenge' | 'practice';
  opponentName: string;
  won: boolean;
  scoreSummary: string;
  ballsPocketed: number;
  fouls: number;
  xpEarned: number;
  coinsEarned: number;
  timestamp: number;
}

export interface AchievementProgress {
  id: string;
  progress: number;
  unlocked: boolean;
  claimed: boolean;
  unlockedAt?: number;
}

export interface DailyChallengeRecord {
  dateKey: string; // YYYY-MM-DD local device date
  challengeId: string;
  completed: boolean;
  claimed: boolean;
  score: number;
}

export interface DailyChallengeState {
  lastSeenDateKey: string;
  records: DailyChallengeRecord[];
}

export interface TournamentMatch {
  id: string;
  roundIndex: number; // 0: Qualifier, 1: Quarter, 2: Semi, 3: Final
  playerA: { name: string; isPlayer: boolean; difficulty?: AIDifficulty; rating: number };
  playerB: { name: string; isPlayer: boolean; difficulty?: AIDifficulty; rating: number };
  winner: 'A' | 'B' | null;
}

export interface TournamentState {
  id: string;
  name: string;
  variant: '8ball' | '9ball';
  currentRound: number;
  eliminated: boolean;
  completed: boolean;
  champion: boolean;
  matches: TournamentMatch[];
  rewardClaimed: boolean;
  startedAt: number;
}

export interface SaveDataV1 {
  schemaVersion: number;
  updatedAt: number;
  profile: PlayerProfile;
  settings: GameSettings;
  ownedEquipment: Record<string, OwnedEquipmentState>;
  equipped: {
    cue: string;
    glove: string;
    tip: string;
    chalk: string;
  };
  upgradeHistory: UpgradeHistoryEntry[];
  achievements: Record<string, AchievementProgress>;
  completedChallenges: Record<string, { stars: number; bestShots: number; completedAt: number }>;
  matchHistory: MatchRecord[];
  activeTournament: TournamentState | null;
  dailyChallenge: DailyChallengeState;
}

export interface ChallengeMission {
  id: string;
  title: string;
  type: 'pocket_specific' | 'bank_shot' | 'combo_shot' | 'long_shot' | 'multi_ball' | 'cue_placement' | 'limited_shot';
  difficulty: 'Easy' | 'Medium' | 'Hard' | 'Master';
  description: string;
  maxShots: number;
  targetBalls: number[];
  requireBank?: boolean;
  requireCombo?: boolean;
  requireTargetZone?: { x: number; z: number; radius: number };
  rewardCoins: number;
  rewardGems: number;
  rewardXp: number;
  rewardMaterials: number;
  cueBallStart: { x: number; z: number };
  rack: Array<{ id: number; x: number; z: number }>;
}

export interface GameHUDState {
  mode: GameMode;
  variant: '8ball' | '9ball';
  activePlayer: 1 | 2;
  player1Name: string;
  player2Name: string;
  player1Group: BallGroup;
  player2Group: BallGroup;
  isBreakShot: boolean;
  ballInHand: boolean;
  canPushOut: boolean;
  pushOutOffered: boolean;
  lowestTargetBall: number | null;
  pocketedBalls: number[];
  phase: 'aiming' | 'shooting' | 'simulating' | 'ai_thinking' | 'game_over';
  statusBanner: string;
  foulMessage: string | null;
  shotsTaken: number;
  maxShots?: number;
  timeRemainingSec?: number;
  timeAttackScore?: number;
  comboMultiplier?: number;
  targetZone?: { x: number; z: number; radius: number };
  winner: 1 | 2 | null;
  winReason: string | null;
}
