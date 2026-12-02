import { CHALLENGE_MISSIONS } from '../gameplay/ChallengeDefinitions';
import { getLocalDateKey } from '../storage/MigrationManager';
import { ChallengeMission, DailyChallengeRecord, SaveDataV1 } from '../types/game';
import { XPManager } from './XPManager';

function hashDateKey(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export class DailyChallengeManager {
  static getTodayKey(): string {
    return getLocalDateKey(new Date());
  }

  static getChallengeForDate(dateKey: string): ChallengeMission {
    const idx = hashDateKey(dateKey) % CHALLENGE_MISSIONS.length;
    const base = CHALLENGE_MISSIONS[idx];
    return {
      ...base,
      id: `daily_${dateKey}_${base.id}`,
      title: `Daily: ${base.title}`,
      rewardCoins: Math.round(base.rewardCoins * 1.35),
      rewardGems: base.rewardGems + 3,
      rewardXp: Math.round(base.rewardXp * 1.25),
    };
  }

  /**
   * Anti-tamper monotonic date check: detects if device clock was rolled backward
   * relative to the last recorded local session date.
   */
  static checkClockConsistency(save: SaveDataV1): {
    todayKey: string;
    clockRolledBack: boolean;
  } {
    const todayKey = this.getTodayKey();
    const lastKey = save.dailyChallenge.lastSeenDateKey || todayKey;
    const clockRolledBack = todayKey < lastKey;
    if (!clockRolledBack && todayKey > lastKey) {
      save.dailyChallenge.lastSeenDateKey = todayKey;
    }
    return { todayKey, clockRolledBack };
  }

  static getTodayRecord(save: SaveDataV1): DailyChallengeRecord | null {
    const todayKey = this.getTodayKey();
    return save.dailyChallenge.records.find((r) => r.dateKey === todayKey) ?? null;
  }

  static markCompletedAndClaim(save: SaveDataV1, shotsUsed: number): {
    rewarded: boolean;
    reason?: string;
    coins: number;
    gems: number;
    xp: number;
  } {
    const { todayKey, clockRolledBack } = this.checkClockConsistency(save);
    if (clockRolledBack) {
      return {
        rewarded: false,
        reason: 'Device clock rollback detected relative to prior save date. Daily reward locked until clock matches.',
        coins: 0,
        gems: 0,
        xp: 0,
      };
    }

    const existing = save.dailyChallenge.records.find((r) => r.dateKey === todayKey);
    if (existing && existing.claimed) {
      return {
        rewarded: false,
        reason: 'Daily Challenge reward already claimed today.',
        coins: 0,
        gems: 0,
        xp: 0,
      };
    }

    const mission = this.getChallengeForDate(todayKey);
    const score = Math.max(100, 1000 - shotsUsed * 120);

    if (existing) {
      existing.completed = true;
      existing.claimed = true;
      existing.score = Math.max(existing.score, score);
    } else {
      save.dailyChallenge.records.unshift({
        dateKey: todayKey,
        challengeId: mission.id,
        completed: true,
        claimed: true,
        score,
      });
      if (save.dailyChallenge.records.length > 60) {
        save.dailyChallenge.records.length = 60;
      }
    }

    save.profile.coins += mission.rewardCoins;
    save.profile.gems += mission.rewardGems;
    save.profile.upgradeMaterials += mission.rewardMaterials;
    XPManager.grantXP(save.profile, mission.rewardXp);

    return {
      rewarded: true,
      coins: mission.rewardCoins,
      gems: mission.rewardGems,
      xp: mission.rewardXp,
    };
  }
}
