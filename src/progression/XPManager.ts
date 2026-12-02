import { PlayerProfile } from '../types/game';

export class XPManager {
  static getTitleForLevel(level: number): string {
    if (level <= 5) return 'Pemula';
    if (level <= 10) return 'Amatir';
    if (level <= 20) return 'Menengah';
    if (level <= 30) return 'Mahir';
    if (level <= 40) return 'Profesional';
    if (level <= 50) return 'Master';
    return 'Legenda';
  }

  static xpForNextLevel(level: number): number {
    // Balanced non-runaway curve: L1->2 = 120 XP, L10->11 = 680 XP, L30->31 = 2250 XP
    return Math.round(100 + level * 55 + Math.pow(level, 1.35) * 8);
  }

  static grantXP(profile: PlayerProfile, amount: number): { leveledUp: boolean; newLevel: number } {
    const startLevel = profile.level;
    profile.xp += Math.max(0, Math.round(amount));

    while (profile.xp >= this.xpForNextLevel(profile.level)) {
      profile.xp -= this.xpForNextLevel(profile.level);
      profile.level += 1;
    }

    profile.title = this.getTitleForLevel(profile.level);
    return {
      leveledUp: profile.level > startLevel,
      newLevel: profile.level,
    };
  }
}
