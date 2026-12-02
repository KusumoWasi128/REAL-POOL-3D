import { AIDifficulty, SaveDataV1, TournamentMatch, TournamentState } from '../types/game';
import { XPManager } from '../progression/XPManager';

const ROUND_NAMES = ['Qualifier', 'Quarter Final', 'Semi Final', 'Grand Final'];

const AI_POOL: Array<{ name: string; difficulty: AIDifficulty; rating: number }> = [
  { name: 'Kenji Sato', difficulty: AIDifficulty.BEGINNER, rating: 900 },
  { name: 'Marco Silva', difficulty: AIDifficulty.AMATEUR, rating: 1180 },
  { name: 'Nadia Novak', difficulty: AIDifficulty.AMATEUR, rating: 1250 },
  { name: 'Liam O\'Connor', difficulty: AIDifficulty.PROFESSIONAL, rating: 1520 },
  { name: 'Sofia Rossi', difficulty: AIDifficulty.PROFESSIONAL, rating: 1610 },
  { name: 'Tariq Hassan', difficulty: AIDifficulty.EXPERT, rating: 1890 },
  { name: 'Mei Lin', difficulty: AIDifficulty.EXPERT, rating: 2040 },
  { name: 'Viktor K.', difficulty: AIDifficulty.MASTER, rating: 2380 },
];

export class TournamentManager {
  static getRoundName(roundIndex: number): string {
    return ROUND_NAMES[roundIndex] ?? 'Match';
  }

  static createTournament(playerName: string, variant: '8ball' | '9ball'): TournamentState {
    // 16-player bracket -> 8 Qualifier matches, 4 Quarter, 2 Semi, 1 Final
    const opponents = [
      ...AI_POOL,
      { name: 'Alex Turner', difficulty: AIDifficulty.BEGINNER, rating: 940 },
      { name: 'Chloe Park', difficulty: AIDifficulty.AMATEUR, rating: 1210 },
      { name: 'Lucas Weber', difficulty: AIDifficulty.PROFESSIONAL, rating: 1560 },
      { name: 'Hana Kim', difficulty: AIDifficulty.PROFESSIONAL, rating: 1640 },
      { name: 'Andre Moreau', difficulty: AIDifficulty.EXPERT, rating: 1920 },
      { name: 'Zara Ali', difficulty: AIDifficulty.EXPERT, rating: 1990 },
      { name: 'Dmitri Volkov', difficulty: AIDifficulty.MASTER, rating: 2310 },
    ];

    const matches: TournamentMatch[] = [];
    // Match 0 has the Player vs Beginner/Amateur opponent
    matches.push({
      id: 'r0_m0',
      roundIndex: 0,
      playerA: { name: playerName, isPlayer: true, rating: 1200 },
      playerB: { name: opponents[0].name, isPlayer: false, difficulty: opponents[0].difficulty, rating: opponents[0].rating },
      winner: null,
    });

    for (let i = 1; i < 8; i++) {
      const a = opponents[i * 2 - 1];
      const b = opponents[i * 2];
      matches.push({
        id: `r0_m${i}`,
        roundIndex: 0,
        playerA: { name: a.name, isPlayer: false, difficulty: a.difficulty, rating: a.rating },
        playerB: { name: b.name, isPlayer: false, difficulty: b.difficulty, rating: b.rating },
        winner: null,
      });
    }

    return {
      id: `tour_${Date.now()}`,
      name: variant === '8ball' ? 'Emerald Masters 8-Ball Cup' : 'Golden Crown 9-Ball Open',
      variant,
      currentRound: 0,
      eliminated: false,
      completed: false,
      champion: false,
      matches,
      rewardClaimed: false,
      startedAt: Date.now(),
    };
  }

  static getPlayerNextMatch(t: TournamentState): TournamentMatch | null {
    if (t.completed || t.eliminated) return null;
    return (
      t.matches.find(
        (m) => m.roundIndex === t.currentRound && (m.playerA.isPlayer || m.playerB.isPlayer) && !m.winner,
      ) ?? null
    );
  }

  static getOpponentDifficultyForRound(roundIndex: number): AIDifficulty {
    if (roundIndex === 0) return AIDifficulty.AMATEUR;
    if (roundIndex === 1) return AIDifficulty.PROFESSIONAL;
    if (roundIndex === 2) return AIDifficulty.EXPERT;
    return AIDifficulty.MASTER;
  }

  static recordPlayerMatchResult(save: SaveDataV1, playerWon: boolean): {
    tournamentFinished: boolean;
    champion: boolean;
    rewards: { coins: number; gems: number; trophyPoints: number; xp: number };
  } {
    const t = save.activeTournament;
    if (!t) {
      return { tournamentFinished: false, champion: false, rewards: { coins: 0, gems: 0, trophyPoints: 0, xp: 0 } };
    }

    const roundMatches = t.matches.filter((m) => m.roundIndex === t.currentRound);
    for (const m of roundMatches) {
      if (m.playerA.isPlayer || m.playerB.isPlayer) {
        m.winner = m.playerA.isPlayer ? (playerWon ? 'A' : 'B') : playerWon ? 'B' : 'A';
      } else if (!m.winner) {
        // Simulate AI vs AI match weighted by rating
        const probA = 1 / (1 + Math.pow(10, (m.playerB.rating - m.playerA.rating) / 400));
        m.winner = Math.random() < probA ? 'A' : 'B';
      }
    }

    if (!playerWon) {
      t.eliminated = true;
      t.completed = true;
      t.champion = false;
      const rewards = this.grantPlacementReward(save, t);
      return { tournamentFinished: true, champion: false, rewards };
    }

    if (t.currentRound >= 3) {
      t.completed = true;
      t.champion = true;
      save.profile.tournamentWins += 1;
      const rewards = this.grantPlacementReward(save, t);
      return { tournamentFinished: true, champion: true, rewards };
    }

    // Advance winners to next round
    const nextRound = t.currentRound + 1;
    const winners = roundMatches.map((m) => (m.winner === 'A' ? m.playerA : m.playerB));
    for (let i = 0; i < winners.length; i += 2) {
      const pA = winners[i];
      const pB = winners[i + 1];
      // Escalate AI opponent difficulty cleanly by round
      const diff = this.getOpponentDifficultyForRound(nextRound);
      t.matches.push({
        id: `r${nextRound}_m${i / 2}`,
        roundIndex: nextRound,
        playerA: pA.isPlayer ? pA : { ...pA, difficulty: diff },
        playerB: pB.isPlayer ? pB : { ...pB, difficulty: diff },
        winner: null,
      });
    }
    t.currentRound = nextRound;

    return {
      tournamentFinished: false,
      champion: false,
      rewards: { coins: 0, gems: 0, trophyPoints: 0, xp: 0 },
    };
  }

  private static grantPlacementReward(
    save: SaveDataV1,
    t: TournamentState,
  ): { coins: number; gems: number; trophyPoints: number; xp: number } {
    if (t.rewardClaimed) return { coins: 0, gems: 0, trophyPoints: 0, xp: 0 };
    t.rewardClaimed = true;

    let coins = 120;
    let gems = 0;
    let trophyPoints = 5;
    let xp = 80;

    if (t.champion) {
      coins = 1800;
      gems = 20;
      trophyPoints = 100;
      xp = 550;
    } else if (t.currentRound === 3) {
      coins = 900;
      gems = 8;
      trophyPoints = 55;
      xp = 300;
    } else if (t.currentRound === 2) {
      coins = 500;
      gems = 4;
      trophyPoints = 30;
      xp = 190;
    } else if (t.currentRound === 1) {
      coins = 260;
      gems = 1;
      trophyPoints = 15;
      xp = 120;
    }

    save.profile.coins += coins;
    save.profile.gems += gems;
    save.profile.trophyPoints += trophyPoints;
    save.profile.upgradeMaterials += t.champion ? 6 : 2;
    XPManager.grantXP(save.profile, xp);

    return { coins, gems, trophyPoints, xp };
  }
}
