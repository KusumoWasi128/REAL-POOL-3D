import React, { useState } from 'react';
import { Bot, Clock, Cpu, Target, Trophy, Users, Wifi, X } from 'lucide-react';
import { AIDifficulty, GameMode } from '../../types/game';
import { MatchLaunchConfig } from '../../game/GameEngine';

interface PlayModesModalProps {
  onClose: () => void;
  onLaunch: (cfg: MatchLaunchConfig) => void;
  onOpenTournament: () => void;
  onOpenChallenge: () => void;
  onOpenWifi: () => void;
}

export const PlayModesModal: React.FC<PlayModesModalProps> = ({
  onClose,
  onLaunch,
  onOpenTournament,
  onOpenChallenge,
  onOpenWifi,
}) => {
  const [variant, setVariant] = useState<'8ball' | '9ball'>('8ball');
  const [aiDiff, setAiDiff] = useState<AIDifficulty>(AIDifficulty.AMATEUR);

  const diffs: Array<{ id: AIDifficulty; label: string; desc: string }> = [
    { id: AIDifficulty.BEGINNER, label: 'Beginner', desc: 'Forgiving aim & simple shots' },
    { id: AIDifficulty.AMATEUR, label: 'Amateur', desc: 'Solid fundamentals & cuts' },
    { id: AIDifficulty.PROFESSIONAL, label: 'Professional', desc: 'Position play & spin' },
    { id: AIDifficulty.EXPERT, label: 'Expert', desc: 'Bank shots & combos' },
    { id: AIDifficulty.MASTER, label: 'Master', desc: 'Deep lookahead & precision' },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-[#d4af37]/40 bg-[#081810] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#1c3b2b] px-5 py-3">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-extrabold tracking-wide text-[#d4af37]">SELECT GAME MODE</h2>
            <div className="flex rounded-lg border border-[#28503b] bg-[#06120c] p-0.5">
              <button
                type="button"
                onClick={() => setVariant('8ball')}
                className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                  variant === '8ball' ? 'bg-[#d4af37] text-[#06100b]' : 'text-[#b5c7bc]'
                }`}
              >
                8-Ball Rules
              </button>
              <button
                type="button"
                onClick={() => setVariant('9ball')}
                className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                  variant === '9ball' ? 'bg-[#d4af37] text-[#06100b]' : 'text-[#b5c7bc]'
                }`}
              >
                9-Ball Rules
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

        <div className="pool-scroll overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* VS AI Card */}
          <div className="rounded-xl border border-[#254935] bg-[#0b2116] p-4 flex flex-col justify-between md:col-span-2">
            <div>
              <div className="flex items-center gap-2 text-[#d4af37] font-bold text-sm">
                <Bot className="w-4 h-4" />
                Single Player vs AI Opponent ({variant === '8ball' ? '8-Ball' : '9-Ball'})
              </div>
              <p className="text-xs text-[#a5bdb0] mt-1">
                Challenge realistic physics-abiding AI across 5 skill tiers.
              </p>
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-5 gap-2">
                {diffs.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setAiDiff(d.id)}
                    className={`rounded-lg border p-2 text-left transition cursor-pointer ${
                      aiDiff === d.id
                        ? 'border-[#d4af37] bg-[#143825] text-[#f4efe6]'
                        : 'border-[#1d3b2b] bg-[#07150e] text-[#9eb8a8] hover:border-[#396a4f]'
                    }`}
                  >
                    <div className="text-xs font-bold">{d.label}</div>
                    <div className="text-[10px] opacity-80 leading-tight mt-0.5">{d.desc}</div>
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onLaunch({
                  mode: GameMode.VS_AI,
                  variant,
                  aiDifficulty: aiDiff,
                })
              }
              className="mt-3 w-full sm:w-auto self-end rounded-lg bg-[#d4af37] px-5 py-2 text-xs font-extrabold text-[#06100b] hover:bg-[#e8c652] cursor-pointer"
            >
              Start Match vs {aiDiff.toUpperCase()} AI
            </button>
          </div>

          {/* 8-Ball / 9-Ball Solo Rules Table */}
          <button
            type="button"
            onClick={() => onLaunch({ mode: variant === '8ball' ? GameMode.EIGHT_BALL : GameMode.NINE_BALL, variant })}
            className="rounded-xl border border-[#254935] bg-[#0b2116] p-4 text-left hover:border-[#d4af37] transition cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#f4efe6]">
              <Cpu className="w-4 h-4 text-[#d4af37]" />
              {variant === '8ball' ? '8-Ball Solo Rules Match' : '9-Ball Solo Rules Match'}
            </div>
            <p className="text-xs text-[#9eb8a8] mt-1">
              Full official {variant === '8ball' ? 'Solids & Stripes' : '1–9 Rotation & Push Out'} rules on a solo table.
            </p>
          </button>

          {/* Practice Mode */}
          <button
            type="button"
            onClick={() => onLaunch({ mode: GameMode.PRACTICE, variant })}
            className="rounded-xl border border-[#254935] bg-[#0b2116] p-4 text-left hover:border-[#d4af37] transition cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#f4efe6]">
              <Target className="w-4 h-4 text-emerald-400" />
              Practice Mode (Free Play)
            </div>
            <p className="text-xs text-[#9eb8a8] mt-1">
              No fouls, unlimited shots, free cue-ball placement, spin training, and instant rack reset.
            </p>
          </button>

          {/* Local Multiplayer */}
          <button
            type="button"
            onClick={() => onLaunch({ mode: GameMode.LOCAL_MP, variant, opponentName: 'Player 2' })}
            className="rounded-xl border border-[#254935] bg-[#0b2116] p-4 text-left hover:border-[#d4af37] transition cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#f4efe6]">
              <Users className="w-4 h-4 text-sky-400" />
              Local Multiplayer (Pass & Play)
            </div>
            <p className="text-xs text-[#9eb8a8] mt-1">
              Two players take turns on the same phone or tablet in {variant === '8ball' ? '8-Ball' : '9-Ball'}.
            </p>
          </button>

          {/* Wi-Fi Multiplayer */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenWifi();
            }}
            className="rounded-xl border border-[#254935] bg-[#0b2116] p-4 text-left hover:border-[#d4af37] transition cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#f4efe6]">
              <Wifi className="w-4 h-4 text-amber-400" />
              Wi-Fi Local Multiplayer (Offline P2P)
            </div>
            <p className="text-xs text-[#9eb8a8] mt-1">
              Connect two devices on the same Wi-Fi or hotspot using QR / manual signaling without internet.
            </p>
          </button>

          {/* Time Attack */}
          <button
            type="button"
            onClick={() => onLaunch({ mode: GameMode.TIME_ATTACK, variant: '8ball' })}
            className="rounded-xl border border-[#254935] bg-[#0b2116] p-4 text-left hover:border-[#d4af37] transition cursor-pointer"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#f4efe6]">
              <Clock className="w-4 h-4 text-rose-400" />
              Time Attack (90s Rush)
            </div>
            <p className="text-xs text-[#9eb8a8] mt-1">
              Beat the 90-second clock with combo multipliers, rack-clear bonuses, and foul penalties.
            </p>
          </button>

          {/* Tournament & Challenge shortcuts */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTournament();
              }}
              className="rounded-xl border border-[#254935] bg-[#0b2116] p-4 text-left hover:border-[#d4af37] transition cursor-pointer"
            >
              <div className="flex items-center gap-1.5 text-sm font-bold text-[#d4af37]">
                <Trophy className="w-4 h-4" />
                Tournament
              </div>
              <p className="text-[11px] text-[#9eb8a8] mt-1">16-Player Knockout Cup</p>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenChallenge();
              }}
              className="rounded-xl border border-[#254935] bg-[#0b2116] p-4 text-left hover:border-[#d4af37] transition cursor-pointer"
            >
              <div className="flex items-center gap-1.5 text-sm font-bold text-emerald-400">
                <Target className="w-4 h-4" />
                Challenges
              </div>
              <p className="text-[11px] text-[#9eb8a8] mt-1">Skill Drills & Daily</p>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
