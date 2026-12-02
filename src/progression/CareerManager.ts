import { AIDifficulty, SaveDataV1 } from '../types/game';

export interface LocalLeaderboardEntry {
  name: string;
  isPlayer: boolean;
  title: string;
  rating: number;
  wins: number;
  tournamentWins: number;
  difficulty?: AIDifficulty;
}

const AI_RIVALS: LocalLeaderboardEntry[] = [
  { name: 'Viktor "The Viper"', isPlayer: false, title: 'Legend', rating: 2450, wins: 142, tournamentWins: 12, difficulty: AIDifficulty.MASTER },
  { name: 'Mei Lin', isPlayer: false, title: 'Master', rating: 2050, wins: 98, tournamentWins: 7, difficulty: AIDifficulty.EXPERT },
  { name: 'Carlos Mendoza', isPlayer: false, title: 'Professional', rating: 1620, wins: 64, tournamentWins: 3, difficulty: AIDifficulty.PROFESSIONAL },
  { name: 'Elena Vance', isPlayer: false, title: 'Amateur', rating: 1240, wins: 31, tournamentWins: 1, difficulty: AIDifficulty.AMATEUR },
  { name: 'Rookie Sam', isPlayer: false, title: 'Beginner', rating: 920, wins: 12, tournamentWins: 0, difficulty: AIDifficulty.BEGINNER },
];

export class CareerManager {
  static getPlayerRating(save: SaveDataV1): number {
    const p = save.profile;
    return Math.round(800 + p.level * 30 + p.wins * 18 + p.tournamentWins * 85 + p.trophyPoints * 2);
  }

  static getLocalLeaderboard(save: SaveDataV1): LocalLeaderboardEntry[] {
    const playerEntry: LocalLeaderboardEntry = {
      name: save.profile.name,
      isPlayer: true,
      title: save.profile.title,
      rating: this.getPlayerRating(save),
      wins: save.profile.wins,
      tournamentWins: save.profile.tournamentWins,
    };

    return [...AI_RIVALS, playerEntry].sort((a, b) => b.rating - a.rating);
  }
}
