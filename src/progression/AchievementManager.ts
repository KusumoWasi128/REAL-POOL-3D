import { getEquipmentById } from '../equipment/EquipmentCatalog';
import { EquipmentCategory, EquipmentRarity, SaveDataV1 } from '../types/game';
import { XPManager } from './XPManager';

export type AchievementCategory = 'BEGINNER' | 'SKILL' | 'CAREER' | 'COLLECTION' | 'TOURNAMENT';

export interface AchievementDef {
  id: string;
  category: AchievementCategory;
  name: string;
  description: string;
  target: number;
  rewardCoins: number;
  rewardGems: number;
  rewardXp: number;
  getProgress: (save: SaveDataV1) => number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  // BEGINNER
  {
    id: 'ach_first_match',
    category: 'BEGINNER',
    name: 'First Match',
    description: 'Complete your first pool match in any competitive mode.',
    target: 1,
    rewardCoins: 100,
    rewardGems: 2,
    rewardXp: 50,
    getProgress: (s) => s.profile.matchesPlayed,
  },
  {
    id: 'ach_first_victory',
    category: 'BEGINNER',
    name: 'First Victory',
    description: 'Win your first match against AI or another player.',
    target: 1,
    rewardCoins: 150,
    rewardGems: 3,
    rewardXp: 75,
    getProgress: (s) => s.profile.wins,
  },
  {
    id: 'ach_first_break',
    category: 'BEGINNER',
    name: 'First Break',
    description: 'Pocket at least 5 balls across your career.',
    target: 5,
    rewardCoins: 120,
    rewardGems: 2,
    rewardXp: 60,
    getProgress: (s) => s.profile.ballsPocketed,
  },
  {
    id: 'ach_first_tournament',
    category: 'BEGINNER',
    name: 'First Tournament',
    description: 'Enter a Championship Tournament bracket.',
    target: 1,
    rewardCoins: 140,
    rewardGems: 3,
    rewardXp: 70,
    getProgress: (s) => (s.activeTournament || s.profile.tournamentWins > 0 ? 1 : 0),
  },

  // SKILL
  {
    id: 'ach_sharp_shooter',
    category: 'SKILL',
    name: 'Sharp Shooter',
    description: 'Pocket 100 balls across your career.',
    target: 100,
    rewardCoins: 450,
    rewardGems: 6,
    rewardXp: 200,
    getProgress: (s) => s.profile.ballsPocketed,
  },
  {
    id: 'ach_bank_master',
    category: 'SKILL',
    name: 'Bank Shot Master',
    description: 'Sink 5 bank shots or bank challenges.',
    target: 5,
    rewardCoins: 400,
    rewardGems: 6,
    rewardXp: 180,
    getProgress: (s) => s.profile.bankShotsMade,
  },
  {
    id: 'ach_perfect_control',
    category: 'SKILL',
    name: 'Perfect Control',
    description: 'Achieve a 3-win streak in matches.',
    target: 3,
    rewardCoins: 380,
    rewardGems: 5,
    rewardXp: 160,
    getProgress: (s) => s.profile.bestStreak,
  },
  {
    id: 'ach_long_shot',
    category: 'SKILL',
    name: 'Long Distance Shot',
    description: 'Complete 5 long shots or long-range drills.',
    target: 5,
    rewardCoins: 350,
    rewardGems: 5,
    rewardXp: 160,
    getProgress: (s) => s.profile.longShotsMade,
  },
  {
    id: 'ach_spin_specialist',
    category: 'SKILL',
    name: 'Spin Specialist',
    description: 'Sink 15 shots while applying English/draw spin.',
    target: 15,
    rewardCoins: 420,
    rewardGems: 6,
    rewardXp: 190,
    getProgress: (s) => s.profile.spinShotsMade,
  },

  // CAREER
  {
    id: 'ach_rising_star',
    category: 'CAREER',
    name: 'Rising Star',
    description: 'Reach Player Level 6 (Amateur rank).',
    target: 6,
    rewardCoins: 400,
    rewardGems: 5,
    rewardXp: 150,
    getProgress: (s) => s.profile.level,
  },
  {
    id: 'ach_pro_player',
    category: 'CAREER',
    name: 'Professional Player',
    description: 'Reach Player Level 31 (Professional rank).',
    target: 31,
    rewardCoins: 1200,
    rewardGems: 15,
    rewardXp: 400,
    getProgress: (s) => s.profile.level,
  },
  {
    id: 'ach_master_player',
    category: 'CAREER',
    name: 'Master Player',
    description: 'Reach Player Level 41 (Master rank).',
    target: 41,
    rewardCoins: 2000,
    rewardGems: 25,
    rewardXp: 600,
    getProgress: (s) => s.profile.level,
  },
  {
    id: 'ach_pool_legend',
    category: 'CAREER',
    name: 'Pool Legend',
    description: 'Reach Player Level 51 (Legend rank).',
    target: 51,
    rewardCoins: 3500,
    rewardGems: 40,
    rewardXp: 1000,
    getProgress: (s) => s.profile.level,
  },

  // COLLECTION
  {
    id: 'ach_first_cue',
    category: 'COLLECTION',
    name: 'First Cue',
    description: 'Own at least 2 different Cue Sticks.',
    target: 2,
    rewardCoins: 220,
    rewardGems: 3,
    rewardXp: 100,
    getProgress: (s) =>
      Object.keys(s.ownedEquipment).filter((id) => getEquipmentById(id)?.category === EquipmentCategory.CUE).length,
  },
  {
    id: 'ach_cue_collector',
    category: 'COLLECTION',
    name: 'Cue Collector',
    description: 'Collect 4 Cue Sticks in your inventory.',
    target: 4,
    rewardCoins: 750,
    rewardGems: 10,
    rewardXp: 250,
    getProgress: (s) =>
      Object.keys(s.ownedEquipment).filter((id) => getEquipmentById(id)?.category === EquipmentCategory.CUE).length,
  },
  {
    id: 'ach_glove_collector',
    category: 'COLLECTION',
    name: 'Glove Collector',
    description: 'Collect 3 Billiard Gloves.',
    target: 3,
    rewardCoins: 500,
    rewardGems: 8,
    rewardXp: 200,
    getProgress: (s) =>
      Object.keys(s.ownedEquipment).filter((id) => getEquipmentById(id)?.category === EquipmentCategory.GLOVE).length,
  },
  {
    id: 'ach_legendary_equip',
    category: 'COLLECTION',
    name: 'Legendary Equipment',
    description: 'Acquire any Legendary rarity item.',
    target: 1,
    rewardCoins: 1000,
    rewardGems: 15,
    rewardXp: 350,
    getProgress: (s) =>
      Object.keys(s.ownedEquipment).some((id) => getEquipmentById(id)?.rarity === EquipmentRarity.LEGENDARY) ? 1 : 0,
  },

  // TOURNAMENT
  {
    id: 'ach_first_champ',
    category: 'TOURNAMENT',
    name: 'First Champion',
    description: 'Win your first Championship Tournament.',
    target: 1,
    rewardCoins: 800,
    rewardGems: 12,
    rewardXp: 350,
    getProgress: (s) => s.profile.tournamentWins,
  },
  {
    id: 'ach_three_champ',
    category: 'TOURNAMENT',
    name: 'Three Time Champion',
    description: 'Win 3 Championship Tournaments.',
    target: 3,
    rewardCoins: 1800,
    rewardGems: 25,
    rewardXp: 650,
    getProgress: (s) => s.profile.tournamentWins,
  },
  {
    id: 'ach_tourney_legend',
    category: 'TOURNAMENT',
    name: 'Tournament Legend',
    description: 'Win 10 Championship Tournaments.',
    target: 10,
    rewardCoins: 4000,
    rewardGems: 50,
    rewardXp: 1200,
    getProgress: (s) => s.profile.tournamentWins,
  },
];

export class AchievementManager {
  static syncProgress(save: SaveDataV1): string[] {
    const newlyUnlocked: string[] = [];
    for (const def of ACHIEVEMENTS) {
      const prog = Math.min(def.target, def.getProgress(save));
      const existing = save.achievements[def.id] ?? {
        id: def.id,
        progress: 0,
        unlocked: false,
        claimed: false,
      };
      existing.progress = prog;
      if (!existing.unlocked && prog >= def.target) {
        existing.unlocked = true;
        existing.unlockedAt = Date.now();
        newlyUnlocked.push(def.name);
      }
      save.achievements[def.id] = existing;
    }
    return newlyUnlocked;
  }

  static claimReward(save: SaveDataV1, achievementId: string): boolean {
    const def = ACHIEVEMENTS.find((a) => a.id === achievementId);
    const state = save.achievements[achievementId];
    if (!def || !state || !state.unlocked || state.claimed) {
      return false; // Prevent duplicate claims
    }
    state.claimed = true;
    save.profile.coins += def.rewardCoins;
    save.profile.gems += def.rewardGems;
    XPManager.grantXP(save.profile, def.rewardXp);
    return true;
  }
}
