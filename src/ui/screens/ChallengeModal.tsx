import React from 'react';
import { Calendar, CheckCircle2, Play, Target, X } from 'lucide-react';
import { CHALLENGE_MISSIONS } from '../../gameplay/ChallengeDefinitions';
import { MatchLaunchConfig } from '../../game/GameEngine';
import { DailyChallengeManager } from '../../progression/DailyChallenge';
import { GameMode, SaveDataV1 } from '../../types/game';

interface ChallengeModalProps {
  save: SaveDataV1;
  onClose: () => void;
  onStartMatch: (cfg: MatchLaunchConfig) => void;
}

export const ChallengeModal: React.FC<ChallengeModalProps> = ({ save, onClose, onStartMatch }) => {
  const { todayKey, clockRolledBack } = DailyChallengeManager.checkClockConsistency(save);
  const dailyMission = DailyChallengeManager.getChallengeForDate(todayKey);
  const todayRec = DailyChallengeManager.getTodayRecord(save);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-[#d4af37]/40 bg-[#081810] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#1c3b2b] px-5 py-3">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-[#d4af37]" />
            <h2 className="text-lg font-extrabold text-[#d4af37]">CHALLENGES & DAILY MISSION</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#9eb8a8] hover:bg-[#123021] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="pool-scroll overflow-y-auto p-4 space-y-4">
          {/* Offline Daily Challenge Card */}
          <div className="rounded-xl border border-[#d4af37]/60 bg-[#102d1e] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#d4af37]">
                  <Calendar className="w-4 h-4" />
                  Offline Daily Challenge ({todayKey})
                </div>
                <h3 className="text-base font-extrabold text-[#f4efe6] mt-1">{dailyMission.title}</h3>
                <p className="text-xs text-[#c2d4ca] mt-0.5">{dailyMission.description}</p>
                <p className="text-[10px] text-[#8ba898] mt-1.5">
                  Note: Daily missions are generated deterministically from your device&apos;s local clock without a remote server; device time cannot be cryptographically verified offline.
                </p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <div className="text-xs font-bold text-[#d4af37]">
                  +{dailyMission.rewardCoins} Coins · +{dailyMission.rewardGems} Gems
                </div>
                {todayRec?.claimed ? (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-300">
                    <CheckCircle2 className="w-4 h-4" /> Completed Today
                  </span>
                ) : clockRolledBack ? (
                  <span className="rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-bold text-rose-300">
                    Clock Rollback Detected
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onStartMatch({
                        mode: GameMode.CHALLENGE,
                        variant: '8ball',
                        challenge: dailyMission,
                        isDailyChallenge: true,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#d4af37] px-4 py-2 text-xs font-extrabold text-[#06100b] hover:bg-[#e7c44f] cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" /> Play Daily
                  </button>
                )}
              </div>
            </div>

            {save.dailyChallenge.records.length > 0 && (
              <div className="mt-3 pt-2 border-t border-[#224d36] flex flex-wrap gap-2">
                {save.dailyChallenge.records.slice(0, 5).map((r) => (
                  <span
                    key={r.dateKey}
                    className="rounded border border-[#2a5940] bg-[#081910] px-2 py-0.5 text-[10px] text-[#b5c7bc]"
                  >
                    {r.dateKey}: {r.score} pts
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Skill Challenge Missions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {CHALLENGE_MISSIONS.map((ch) => {
              const done = save.completedChallenges[ch.id];
              return (
                <div
                  key={ch.id}
                  className="rounded-xl border border-[#234532] bg-[#0b2116] p-3.5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#f4efe6]">{ch.title}</span>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                          ch.difficulty === 'Master'
                            ? 'bg-amber-500/20 text-amber-300'
                            : ch.difficulty === 'Hard'
                            ? 'bg-purple-500/20 text-purple-300'
                            : ch.difficulty === 'Medium'
                            ? 'bg-sky-500/20 text-sky-300'
                            : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {ch.difficulty}
                      </span>
                    </div>
                    <p className="text-xs text-[#9eb8a8] mt-1">{ch.description}</p>
                  </div>

                  <div className="mt-3 flex items-center justify-between pt-2 border-t border-[#183324]">
                    <div className="text-[11px] text-[#d4af37] font-semibold">
                      +{ch.rewardCoins} Coins · +{ch.rewardGems} Gems · Max {ch.maxShots} shots
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onStartMatch({
                          mode: GameMode.CHALLENGE,
                          variant: '8ball',
                          challenge: ch,
                        });
                      }}
                      className="rounded-lg bg-[#d4af37] px-3 py-1.5 text-xs font-extrabold text-[#06100b] hover:bg-[#e7c44f] cursor-pointer"
                    >
                      {done ? 'Replay' : 'Start'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
