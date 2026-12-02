import React, { useState } from 'react';
import { Play, Trophy, X } from 'lucide-react';
import { MatchLaunchConfig } from '../../game/GameEngine';
import { saveManager } from '../../storage/SaveManager';
import { TournamentManager } from '../../tournament/TournamentManager';
import { AIDifficulty, GameMode, SaveDataV1 } from '../../types/game';

interface TournamentModalProps {
  save: SaveDataV1;
  onClose: () => void;
  onStartMatch: (cfg: MatchLaunchConfig) => void;
}

export const TournamentModal: React.FC<TournamentModalProps> = ({ save, onClose, onStartMatch }) => {
  const [variant, setVariant] = useState<'8ball' | '9ball'>('8ball');
  const tour = save.activeTournament;

  const handleStartNew = () => {
    saveManager.update((s) => {
      s.activeTournament = TournamentManager.createTournament(s.profile.name, variant);
    }, true);
  };

  const handlePlayNext = () => {
    if (!tour) return;
    const match = TournamentManager.getPlayerNextMatch(tour);
    if (!match) return;
    const opp = match.playerA.isPlayer ? match.playerB : match.playerA;
    onClose();
    onStartMatch({
      mode: GameMode.TOURNAMENT,
      variant: tour.variant,
      aiDifficulty: opp.difficulty || TournamentManager.getOpponentDifficultyForRound(tour.currentRound),
      opponentName: opp.name,
    });
  };

  const rounds = [0, 1, 2, 3];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-[#d4af37]/40 bg-[#081810] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#1c3b2b] px-5 py-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#d4af37]" />
            <h2 className="text-lg font-extrabold text-[#d4af37]">CHAMPIONSHIP TOURNAMENT</h2>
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
          {!tour ? (
            <div className="rounded-xl border border-[#254935] bg-[#0b2116] p-6 text-center space-y-4">
              <Trophy className="w-12 h-12 text-[#d4af37] mx-auto" />
              <div>
                <h3 className="text-base font-extrabold text-[#f4efe6]">16-Player Knockout Championship</h3>
                <p className="text-xs text-[#9eb8a8] mt-1 max-w-md mx-auto">
                  Advance through Qualifier, Quarter Final, Semi Final, and Grand Final against escalating AI contenders. Win up to 1,800 Coins, 20 Gems, and 100 Trophy Points!
                </p>
              </div>
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setVariant('8ball')}
                  className={`px-4 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                    variant === '8ball'
                      ? 'border-[#d4af37] bg-[#17402b] text-[#d4af37]'
                      : 'border-[#254935] bg-[#07150e] text-[#9eb8a8]'
                  }`}
                >
                  8-Ball Cup
                </button>
                <button
                  type="button"
                  onClick={() => setVariant('9ball')}
                  className={`px-4 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                    variant === '9ball'
                      ? 'border-[#d4af37] bg-[#17402b] text-[#d4af37]'
                      : 'border-[#254935] bg-[#07150e] text-[#9eb8a8]'
                  }`}
                >
                  9-Ball Open
                </button>
              </div>
              <button
                type="button"
                onClick={handleStartNew}
                className="rounded-xl bg-[#d4af37] px-6 py-2.5 text-sm font-extrabold text-[#06100b] hover:bg-[#e7c44f] cursor-pointer"
              >
                Enter Tournament Bracket
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#254935] bg-[#0b2116] px-4 py-3">
                <div>
                  <div className="text-sm font-extrabold text-[#f4efe6]">{tour.name}</div>
                  <div className="text-xs text-[#9eb8a8]">
                    {tour.completed
                      ? tour.champion
                        ? 'Tournament Champion! Trophy Awarded!'
                        : `Eliminated in ${TournamentManager.getRoundName(tour.currentRound)}`
                      : `Current Stage: ${TournamentManager.getRoundName(tour.currentRound)}`}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {!tour.completed && (
                    <button
                      type="button"
                      onClick={handlePlayNext}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#d4af37] px-4 py-2 text-xs font-extrabold text-[#06100b] hover:bg-[#e7c44f] cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" /> Play Next Match
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      saveManager.update((s) => {
                        s.activeTournament = null;
                      }, true);
                    }}
                    className="rounded-lg border border-[#325b44] bg-[#07150e] px-3 py-2 text-xs font-semibold text-[#c5d4cb] hover:border-[#d4af37] cursor-pointer"
                  >
                    {tour.completed ? 'New Tournament' : 'Abandon'}
                  </button>
                </div>
              </div>

              {/* Bracket Columns */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {rounds.map((rIdx) => {
                  const roundMatches = tour.matches.filter((m) => m.roundIndex === rIdx);
                  return (
                    <div key={rIdx} className="space-y-2">
                      <div className="text-xs font-extrabold uppercase tracking-wider text-[#d4af37] border-b border-[#1d3b2b] pb-1">
                        {TournamentManager.getRoundName(rIdx)}
                      </div>
                      {roundMatches.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-[#1e3d2d] p-3 text-[11px] text-[#6d8779] text-center">
                          Awaiting previous round
                        </div>
                      ) : (
                        roundMatches.map((m) => (
                          <div
                            key={m.id}
                            className={`rounded-lg border p-2 text-xs space-y-1 ${
                              m.playerA.isPlayer || m.playerB.isPlayer
                                ? 'border-[#d4af37]/60 bg-[#112f1f]'
                                : 'border-[#1d3a2a] bg-[#0a1c12]'
                            }`}
                          >
                            <div
                              className={`flex justify-between ${
                                m.winner === 'A'
                                  ? 'font-bold text-emerald-300'
                                  : m.winner === 'B'
                                  ? 'opacity-50'
                                  : 'text-[#f4efe6]'
                              }`}
                            >
                              <span className="truncate">{m.playerA.name}</span>
                              {m.winner === 'A' && <span>W</span>}
                            </div>
                            <div
                              className={`flex justify-between ${
                                m.winner === 'B'
                                  ? 'font-bold text-emerald-300'
                                  : m.winner === 'A'
                                  ? 'opacity-50'
                                  : 'text-[#f4efe6]'
                              }`}
                            >
                              <span className="truncate">{m.playerB.name}</span>
                              {m.winner === 'B' && <span>W</span>}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
