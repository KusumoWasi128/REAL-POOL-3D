import React, { useState } from 'react';
import { Award, Check, X } from 'lucide-react';
import {
  ACHIEVEMENTS,
  AchievementCategory,
  AchievementManager,
} from '../../progression/AchievementManager';
import { saveManager } from '../../storage/SaveManager';
import { SaveDataV1 } from '../../types/game';

interface AchievementsModalProps {
  save: SaveDataV1;
  onClose: () => void;
}

const CATEGORIES: AchievementCategory[] = ['BEGINNER', 'SKILL', 'CAREER', 'COLLECTION', 'TOURNAMENT'];

export const AchievementsModal: React.FC<AchievementsModalProps> = ({ save, onClose }) => {
  const [cat, setCat] = useState<AchievementCategory | 'ALL'>('ALL');

  const items = ACHIEVEMENTS.filter((a) => cat === 'ALL' || a.category === cat);

  const handleClaim = (id: string) => {
    saveManager.update((s) => {
      AchievementManager.syncProgress(s);
      AchievementManager.claimReward(s, id);
    }, true);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-[#d4af37]/40 bg-[#081810] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#1c3b2b] px-5 py-3">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-[#d4af37]" />
            <h2 className="text-lg font-extrabold text-[#d4af37]">ACHIEVEMENTS</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#9eb8a8] hover:bg-[#123021] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-[#193627] px-5 py-2.5 bg-[#06120c]">
          <button
            type="button"
            onClick={() => setCat('ALL')}
            className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
              cat === 'ALL' ? 'bg-[#d4af37] text-[#06100b]' : 'text-[#9eb8a8]'
            }`}
          >
            All
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                cat === c ? 'bg-[#d4af37] text-[#06100b]' : 'text-[#9eb8a8]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="pool-scroll overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          {items.map((def) => {
            const st = save.achievements[def.id];
            const prog = Math.min(def.target, st?.progress ?? def.getProgress(save));
            const unlocked = st?.unlocked || prog >= def.target;
            const claimed = Boolean(st?.claimed);
            const pct = Math.min(100, Math.round((prog / def.target) * 100));

            return (
              <div
                key={def.id}
                className={`rounded-xl border p-3.5 flex flex-col justify-between ${
                  unlocked ? 'border-[#d4af37]/60 bg-[#0e2a1b]' : 'border-[#1d3a2a] bg-[#0a1d13]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#f4efe6]">{def.name}</span>
                    <span className="text-[10px] font-bold uppercase text-[#9eb8a8]">{def.category}</span>
                  </div>
                  <p className="text-xs text-[#a5bdb0] mt-1">{def.description}</p>
                  <div className="mt-2.5">
                    <div className="flex justify-between text-[11px] text-[#9eb8a8] tabular-nums mb-1">
                      <span>Progress</span>
                      <span>
                        {prog} / {def.target}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#06120c] overflow-hidden">
                      <div className="h-full bg-[#d4af37]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>

                <div className="mt-3 pt-2 border-t border-[#183425] flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#d4af37]">
                    +{def.rewardCoins} Coins · +{def.rewardGems} Gems · +{def.rewardXp} XP
                  </span>
                  {claimed ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
                      <Check className="w-3.5 h-3.5" /> Claimed
                    </span>
                  ) : unlocked ? (
                    <button
                      type="button"
                      onClick={() => handleClaim(def.id)}
                      className="rounded-lg bg-[#d4af37] px-3 py-1 text-xs font-extrabold text-[#06100b] hover:bg-[#e7c44f] cursor-pointer"
                    >
                      Claim Reward
                    </button>
                  ) : (
                    <span className="text-[11px] text-[#6d8779]">Locked</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
