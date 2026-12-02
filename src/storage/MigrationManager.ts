import { QualityPreset, SaveDataV1 } from '../types/game';

export const CURRENT_SCHEMA_VERSION = 1;

export function createDefaultSaveData(): SaveDataV1 {
  const now = Date.now();
  const today = getLocalDateKey();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: now,
    profile: {
      name: 'Player 1',
      avatarId: 'ace',
      level: 1,
      xp: 0,
      coins: 500,
      gems: 25,
      trophyPoints: 0,
      upgradeMaterials: 5,
      wins: 0,
      losses: 0,
      matchesPlayed: 0,
      ballsPocketed: 0,
      tournamentWins: 0,
      bankShotsMade: 0,
      comboShotsMade: 0,
      longShotsMade: 0,
      spinShotsMade: 0,
      timeAttackHighScore: 0,
      bestStreak: 0,
      currentStreak: 0,
      title: 'Beginner',
    },
    settings: {
      quality: QualityPreset.MEDIUM,
      masterVolume: 0.85,
      sfxVolume: 0.9,
      musicVolume: 0.25,
      muted: false,
      aimAssistLength: 1.0,
      invertAimDrag: false,
      sensitivity: 1.0,
    },
    ownedEquipment: {
      cue_wooden: { id: 'cue_wooden', level: 1, unlockedAt: now },
      glove_standard: { id: 'glove_standard', level: 1, unlockedAt: now },
      tip_leather: { id: 'tip_leather', level: 1, unlockedAt: now },
      chalk_blue: { id: 'chalk_blue', level: 1, unlockedAt: now },
    },
    equipped: {
      cue: 'cue_wooden',
      glove: 'glove_standard',
      tip: 'tip_leather',
      chalk: 'chalk_blue',
    },
    upgradeHistory: [],
    achievements: {},
    completedChallenges: {},
    matchHistory: [],
    activeTournament: null,
    dailyChallenge: {
      lastSeenDateKey: today,
      records: [],
    },
  };
}

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export class MigrationManager {
  static migrateOrRecover(raw: unknown): SaveDataV1 {
    const fallback = createDefaultSaveData();
    if (!raw || typeof raw !== 'object') {
      return fallback;
    }

    const obj = raw as Record<string, unknown>;
    try {
      const version = typeof obj.schemaVersion === 'number' ? obj.schemaVersion : 1;
      // Merge defensively field by field to recover even partially corrupted objects
      const merged: SaveDataV1 = {
        schemaVersion: CURRENT_SCHEMA_VERSION,
        updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : Date.now(),
        profile: {
          ...fallback.profile,
          ...(isPlainObj(obj.profile) ? (obj.profile as Partial<SaveDataV1['profile']>) : {}),
        },
        settings: {
          ...fallback.settings,
          ...(isPlainObj(obj.settings) ? (obj.settings as Partial<SaveDataV1['settings']>) : {}),
        },
        ownedEquipment: isPlainObj(obj.ownedEquipment)
          ? { ...fallback.ownedEquipment, ...(obj.ownedEquipment as SaveDataV1['ownedEquipment']) }
          : fallback.ownedEquipment,
        equipped: {
          ...fallback.equipped,
          ...(isPlainObj(obj.equipped) ? (obj.equipped as Partial<SaveDataV1['equipped']>) : {}),
        },
        upgradeHistory: Array.isArray(obj.upgradeHistory)
          ? (obj.upgradeHistory as SaveDataV1['upgradeHistory']).slice(0, 100)
          : [],
        achievements: isPlainObj(obj.achievements)
          ? (obj.achievements as SaveDataV1['achievements'])
          : {},
        completedChallenges: isPlainObj(obj.completedChallenges)
          ? (obj.completedChallenges as SaveDataV1['completedChallenges'])
          : {},
        matchHistory: Array.isArray(obj.matchHistory)
          ? (obj.matchHistory as SaveDataV1['matchHistory']).slice(0, 100)
          : [],
        activeTournament: isPlainObj(obj.activeTournament)
          ? (obj.activeTournament as unknown as SaveDataV1['activeTournament'])
          : null,
        dailyChallenge: isPlainObj(obj.dailyChallenge)
          ? {
              lastSeenDateKey:
                typeof (obj.dailyChallenge as Record<string, unknown>).lastSeenDateKey === 'string'
                  ? ((obj.dailyChallenge as Record<string, unknown>).lastSeenDateKey as string)
                  : fallback.dailyChallenge.lastSeenDateKey,
              records: Array.isArray((obj.dailyChallenge as Record<string, unknown>).records)
                ? ((obj.dailyChallenge as Record<string, unknown>).records as SaveDataV1['dailyChallenge']['records'])
                : [],
            }
          : fallback.dailyChallenge,
      };

      // Sanitize numeric fields
      merged.profile.level = Math.max(1, Math.floor(Number(merged.profile.level) || 1));
      merged.profile.xp = Math.max(0, Math.floor(Number(merged.profile.xp) || 0));
      merged.profile.coins = Math.max(0, Math.floor(Number(merged.profile.coins) || 0));
      merged.profile.gems = Math.max(0, Math.floor(Number(merged.profile.gems) || 0));
      merged.profile.trophyPoints = Math.max(0, Math.floor(Number(merged.profile.trophyPoints) || 0));
      merged.profile.upgradeMaterials = Math.max(0, Math.floor(Number(merged.profile.upgradeMaterials) || 0));
      if (version < CURRENT_SCHEMA_VERSION) {
        merged.schemaVersion = CURRENT_SCHEMA_VERSION;
      }
      return merged;
    } catch {
      return fallback;
    }
  }
}

function isPlainObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
