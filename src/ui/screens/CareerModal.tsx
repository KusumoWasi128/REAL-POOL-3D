import React, { useState } from 'react';
import { Award, History, Medal, User, X } from 'lucide-react';
import { CareerManager } from '../../progression/CareerManager';
import { XPManager } from '../../progression/XPManager';
import { saveManager } from '../../storage/SaveManager';
import { SaveDataV1 } from '../../types/game';

interface CareerModalProps {
  save: SaveDataV1;
  onClose: () => void;
}

const AVATARS = [
  { id: 'ace', label: 'Ace' },
  { id: 'shark', label: 'Shark' },
  { id: 'crown', label: 'Crown' },
  { id: 'diamond', label: 'Diamond' },
];

export const CareerModal: React.FC<CareerModalProps> = ({ save, onClose }) => {
  const [tab, setTab] = useState<'profile' | 'leaderboard' | 'history'>('profile');
  const [nameInput, setNameInput] = useState(save.profile.name);
  const p = save.profile;
  const winRate = p.matchesPlayed > 0 ? Math.round((p.wins / p.matchesPlayed) * 100) : 0;
  const xpGoal = XPManager.xpForNextLevel(p.level);
  const leaderboard = CareerManager.getLocalLeaderboard(save);

  const handleSaveName = () => {
    const clean = nameInput.trim().slice(0, 18) || 'Player 1';
    setNameInput(clean);
    saveManager.update((s) => {
      s.profile.name = clean;
    }, true);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-[#d4af37]/40 bg-[#081810] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#1c3b2b] px-5 py-3">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-extrabold text-[#d4af37]">CAREER & STATISTICS</h2>
            <div className="flex rounded-lg border border-[#28503b] bg-[#06120c] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setTab('profile')}
                className={`px-3 py-1 rounded-md font-bold cursor-pointer ${
                  tab === 'profile' ? 'bg-[#d4af37] text-[#06100b]' : 'text-[#b5c7bc]'
                }`}
              >
                Profile & Stats
              </button>
              <button
                type="button"
                onClick={() => setTab('leaderboard')}
                className={`px-3 py-1 rounded-md font-bold cursor-pointer ${
                  tab === 'leaderboard' ? 'bg-[#d4af37] text-[#06100b]' : 'text-[#b5c7bc]'
                }`}
              >
                Local Ranking
              </button>
              <button
                type="button"
                onClick={() => setTab('history')}
                className={`px-3 py-1 rounded-md font-bold cursor-pointer ${
                  tab === 'history' ? 'bg-[#d4af37] text-[#06100b]' : 'text-[#b5c7bc]'
                }`}
              >
                Match History
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#9eb8a8] hover:bg-[#123021] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="pool-scroll overflow-y-auto p-4">
          {tab === 'profile' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Identity Card */}
              <div className="rounded-xl border border-[#254935] bg-[#0b2116] p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#d4af37]">
                  <User className="w-4 h-4" /> Player Profile
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={nameInput}
                    maxLength={18}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="flex-1 rounded-lg border border-[#2a543d] bg-[#06120c] px-3 py-1.5 text-sm text-[#f4efe6] focus:border-[#d4af37] outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveName}
                    className="rounded-lg bg-[#d4af37] px-3 py-1.5 text-xs font-bold text-[#06100b] cursor-pointer"
                  >
                    Save
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  {AVATARS.map((av) => (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() =>
                        saveManager.update((s) => {
                          s.profile.avatarId = av.id;
                        }, true)
                      }
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold border cursor-pointer ${
                        p.avatarId === av.id
                          ? 'border-[#d4af37] bg-[#163d28] text-[#d4af37]'
                          : 'border-[#1f3e2e] bg-[#07150e] text-[#9eb8a8]'
                      }`}
                    >
                      {av.label}
                    </button>
                  ))}
                </div>
                <div className="pt-2 border-t border-[#1d3a2a]">
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-bold text-[#f4efe6]">
                      Level {p.level} · {p.title}
                    </span>
                    <span className="text-[#9eb8a8] tabular-nums">
                      {p.xp} / {xpGoal} XP
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#06120c] overflow-hidden">
                    <div
                      className="h-full bg-[#d4af37]"
                      style={{ width: `${Math.min(100, Math.round((p.xp / xpGoal) * 100))}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Career Stats Grid */}
              <div className="rounded-xl border border-[#254935] bg-[#0b2116] p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-[#d4af37] mb-3">
                  <Award className="w-4 h-4" /> Career Milestones
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <StatBox label="Matches" value={p.matchesPlayed} />
                  <StatBox label="Wins" value={p.wins} />
                  <StatBox label="Win Rate" value={`${winRate}%`} />
                  <StatBox label="Balls Sunk" value={p.ballsPocketed} />
                  <StatBox label="Tourney Wins" value={p.tournamentWins} />
                  <StatBox label="Best Streak" value={p.bestStreak} />
                  <StatBox label="Time Attack" value={p.timeAttackHighScore} />
                  <StatBox label="Bank Shots" value={p.bankShotsMade} />
                  <StatBox label="Trophy Pts" value={p.trophyPoints} />
                </div>
              </div>
            </div>
          )}

          {tab === 'leaderboard' && (
            <div className="space-y-3">
              <div className="rounded-lg border border-[#254935] bg-[#0b2116] px-3 py-2 text-xs text-[#a5bdb0]">
                Local Device Ranking — compares your offline career rating against AI club champions (no internet server required).
              </div>
              <div className="space-y-1.5">
                {leaderboard.map((entry, idx) => (
                  <div
                    key={entry.name}
                    className={`flex items-center justify-between rounded-xl border px-4 py-2.5 ${
                      entry.isPlayer
                        ? 'border-[#d4af37] bg-[#143724]'
                        : 'border-[#1d3a2a] bg-[#0a1d13]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-6 text-sm font-extrabold text-[#d4af37] tabular-nums">
                        #{idx + 1}
                      </span>
                      <div>
                        <div className="text-sm font-bold text-[#f4efe6]">
                          {entry.name} {entry.isPlayer && '(You)'}
                        </div>
                        <div className="text-[11px] text-[#9eb8a8]">{entry.title}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-5 text-xs tabular-nums">
                      <span className="text-[#b5c7bc]">Wins: {entry.wins}</span>
                      <span className="text-[#b5c7bc]">Cups: {entry.tournamentWins}</span>
                      <span className="inline-flex items-center gap-1 font-extrabold text-[#d4af37]">
                        <Medal className="w-3.5 h-3.5" /> {entry.rating}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'history' && (
            <div className="space-y-2">
              {save.matchHistory.length === 0 ? (
                <div className="rounded-xl border border-[#254935] bg-[#0b2116] p-6 text-center text-xs text-[#9eb8a8]">
                  <History className="w-6 h-6 mx-auto mb-2 opacity-60" />
                  No completed matches yet. Play a match to record your career history!
                </div>
              ) : (
                save.matchHistory.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded-xl border border-[#1d3a2a] bg-[#0a1d13] px-4 py-2.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${
                            m.won ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {m.won ? 'WIN' : 'LOSS'}
                        </span>
                        <span className="text-xs font-bold text-[#f4efe6]">
                          vs {m.opponentName} ({m.variant.toUpperCase()})
                        </span>
                      </div>
                      <div className="text-[11px] text-[#9eb8a8] mt-0.5">{m.scoreSummary}</div>
                    </div>
                    <div className="text-right text-xs tabular-nums">
                      <div className="text-[#d4af37] font-bold">+{m.coinsEarned} Coins</div>
                      <div className="text-[#9eb8a8]">+{m.xpEarned} XP</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const StatBox: React.FC<{ label: string; value: string | number }> = ({ label, value }) => (
  <div className="rounded-lg border border-[#1b3628] bg-[#07150e] p-2">
    <div className="text-sm font-extrabold text-[#f4efe6] tabular-nums">{value}</div>
    <div className="text-[10px] text-[#9eb8a8] uppercase">{label}</div>
  </div>
);
