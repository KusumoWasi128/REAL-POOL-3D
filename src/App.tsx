import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  Play,
  RotateCw,
  Settings,
  ShoppingBag,
  Target,
  Trophy,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { soundEngine } from './audio/SoundEngine';
import { GameEngine, MatchLaunchConfig, MatchSummary } from './game/GameEngine';
import { webRTCManager } from './multiplayer/WebRTCManager';
import { initPWA, useOnlineStatus } from './pwa/PWAHooks';
import { saveManager } from './storage/SaveManager';
import { createDefaultSaveData } from './storage/MigrationManager';
import { AIDifficulty, CameraPreset, GameHUDState, GameMode, SaveDataV1 } from './types/game';
import { PWAInstallButton } from './ui/components/PWAInstallButton';
import { GameHUD } from './ui/game-hud/GameHUD';
import { AchievementsModal } from './ui/screens/AchievementsModal';
import { CareerModal } from './ui/screens/CareerModal';
import { ChallengeModal } from './ui/screens/ChallengeModal';
import { EquipmentShopModal } from './ui/screens/EquipmentShopModal';
import { PlayModesModal } from './ui/screens/PlayModesModal';
import { SettingsOfflineModal } from './ui/screens/SettingsOfflineModal';
import { TournamentModal } from './ui/screens/TournamentModal';
import { WifiMultiplayerModal } from './ui/screens/WifiMultiplayerModal';

type ActiveModal =
  | 'none'
  | 'play'
  | 'career'
  | 'tournament'
  | 'challenge'
  | 'equipment'
  | 'shop'
  | 'achievements'
  | 'settings'
  | 'wifi';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [save, setSave] = useState<SaveDataV1>(() => createDefaultSaveData());
  const [screen, setScreen] = useState<'title' | 'playing'>('title');
  const [modal, setModal] = useState<ActiveModal>('none');
  const [paused, setPaused] = useState(false);
  const [matchSummary, setMatchSummary] = useState<MatchSummary | null>(null);
  const [lastLaunchConfig, setLastLaunchConfig] = useState<MatchLaunchConfig>({
    mode: GameMode.VS_AI,
    variant: '8ball',
    aiDifficulty: AIDifficulty.AMATEUR,
  });

  const [hud, setHud] = useState<GameHUDState | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>(CameraPreset.PERSPECTIVE);
  const [power, setPower] = useState(0.68);
  const [spinX, setSpinX] = useState(0);
  const [spinY, setSpinY] = useState(0);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);

  const { isOnline } = useOnlineStatus();

  useEffect(() => {
    initPWA();
    const unsub = saveManager.subscribe((next) => setSave(next));
    void saveManager.load().then((loaded) => {
      setSave(loaded);
      engineRef.current?.applySavedVisualSettings();
    });

    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 768;
      setIsPortraitMobile(portrait);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);

    return () => {
      unsub();
      window.removeEventListener('resize', checkOrientation);
    };
  }, []);

  // Initialize Three.js + Rapier GameEngine once in isolated container
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const engine = new GameEngine(
      mountEl,
      (nextHud) => setHud(nextHud),
      (summary) => setMatchSummary(summary),
    );
    engineRef.current = engine;
    void engine.init();

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Poll aim state into React HUD only when playing and aiming (10Hz light sync for slider/spin)
  useEffect(() => {
    if (screen !== 'playing') return;
    const id = window.setInterval(() => {
      const eng = engineRef.current;
      if (!eng) return;
      const st = eng.getAimState();
      setPower(st.power);
      setSpinX(st.spinX);
      setSpinY(st.spinY);
    }, 100);
    return () => window.clearInterval(id);
  }, [screen]);

  // Keyboard shortcut on Title screen (`Enter` / `Space` quick start, `Escape` close modal/pause)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (screen === 'title' && modal === 'none' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        launchMatch({
          mode: GameMode.VS_AI,
          variant: '8ball',
          aiDifficulty: AIDifficulty.AMATEUR,
        });
      } else if (e.code === 'Escape') {
        if (modal !== 'none') setModal('none');
        else if (screen === 'playing' && !matchSummary) {
          setPaused((prev) => {
            const next = !prev;
            engineRef.current?.setPaused(next);
            return next;
          });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, modal, matchSummary]);

  const tryLockLandscape = async () => {
    try {
      const orient = window.screen.orientation as unknown as { lock?: (mode: string) => Promise<void> };
      await orient?.lock?.('landscape');
    } catch {
      // Supported only in installed PWA / fullscreen on Android; ignore gracefully otherwise
    }
  };

  const launchMatch = (cfg: MatchLaunchConfig) => {
    soundEngine.playMenuClick();
    void tryLockLandscape();
    setLastLaunchConfig(cfg);
    setModal('none');
    setPaused(false);
    setMatchSummary(null);
    setScreen('playing');
    setCameraPreset(CameraPreset.PERSPECTIVE);

    if (cfg.mode === GameMode.WIFI_MP) {
      webRTCManager.setCallbacks(
        (st) => {
          if (st === 'disconnected' || st === 'failed') {
            setMatchSummary({
              won: false,
              title: 'Wi-Fi Connection Lost',
              subtitle: 'Peer disconnected or local Wi-Fi link timed out.',
              xpEarned: 0,
              coinsEarned: 0,
              gemsEarned: 0,
              trophyPointsEarned: 0,
              unlockedAchievements: [],
            });
          }
        },
        (pkt) => engineRef.current?.handleNetworkPacket(pkt),
      );
    }

    engineRef.current?.startMatch(cfg);
  };

  const returnToHub = () => {
    soundEngine.playMenuClick();
    if (lastLaunchConfig.mode === GameMode.WIFI_MP) {
      webRTCManager.close('Returned to Hub');
    }
    setPaused(false);
    setMatchSummary(null);
    setScreen('title');
    engineRef.current?.enterTitleShowcase();
  };

  const canShoot = Boolean(
    screen === 'playing' &&
      !paused &&
      !matchSummary &&
      hud &&
      hud.phase === 'aiming' &&
      ((hud.mode !== GameMode.VS_AI && hud.mode !== GameMode.TOURNAMENT) || hud.activePlayer === 1) &&
      (hud.mode !== GameMode.WIFI_MP ||
        (lastLaunchConfig.wifiRole === 'guest' ? hud.activePlayer === 2 : hud.activePlayer === 1)),
  );

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#06100b] text-[#f4efe6]">
      {/* Isolated Three.js WebGL Mount */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* TITLE SCREEN / MAIN HUB */}
      {screen === 'title' && (
        <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
          {/* Top Bar: Profile + Currency + PWA Status */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-[#d4af37]/35 bg-[#07150e]/92 px-3.5 py-2 shadow-lg">
              <div className="w-8 h-8 rounded-full bg-[#15452b] border border-[#d4af37] flex items-center justify-center text-xs font-extrabold text-[#d4af37]">
                L{save.profile.level}
              </div>
              <div>
                <div className="text-xs font-extrabold text-[#f4efe6] leading-tight">
                  {save.profile.name}
                </div>
                <div className="text-[10px] text-[#d4af37] font-semibold">
                  {save.profile.title} · {save.profile.wins}W-{save.profile.losses}L
                </div>
              </div>
              <div className="h-6 w-px bg-[#1f3e2e] mx-1" />
              <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
                <span className="text-[#d4af37]">{save.profile.coins} Coins</span>
                <span className="text-sky-400">{save.profile.gems} Gems</span>
                <span className="hidden sm:inline text-emerald-400">{save.profile.trophyPoints} TP</span>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              {!isOnline && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-[#1a1406]/95 px-2.5 py-1.5 text-[11px] font-bold text-amber-300">
                  <WifiOff className="w-3.5 h-3.5" /> Offline Ready
                </span>
              )}
              <PWAInstallButton />
              <button
                type="button"
                onClick={() => {
                  soundEngine.playMenuClick();
                  setModal('settings');
                }}
                className="rounded-lg border border-[#2a4f3b] bg-[#07150e]/92 p-2 text-[#e6dfd3] hover:border-[#d4af37] cursor-pointer"
                title="Settings & Backup"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Left-aligned Title Lockup leaving center 3D table showcase open */}
          <div className="pointer-events-auto max-w-sm rounded-2xl border border-[#d4af37]/30 bg-[#07140d]/88 p-4 sm:p-5 shadow-2xl">
            <svg viewBox="0 0 320 72" className="w-60 sm:w-72 h-auto" aria-label="REAL POOL 3D">
              <defs>
                <linearGradient id="titleGold" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#f8e187" />
                  <stop offset="55%" stopColor="#d4af37" />
                  <stop offset="100%" stopColor="#b0841a" />
                </linearGradient>
              </defs>
              <circle cx="28" cy="36" r="22" fill="#14161a" stroke="url(#titleGold)" strokeWidth="2.5" />
              <circle cx="28" cy="36" r="9.5" fill="#f7f4ec" />
              <text x="28" y="40.5" textAnchor="middle" fontSize="13" fontWeight="900" fill="#111317">
                8
              </text>
              <text
                x="64"
                y="34"
                fontSize="26"
                fontWeight="900"
                letterSpacing="1.5"
                fill="url(#titleGold)"
              >
                REAL POOL 3D
              </text>
              <text
                x="65"
                y="53"
                fontSize="10.5"
                fontWeight="700"
                letterSpacing="2.4"
                fill="#9ec2ae"
              >
                OFFLINE 3D BILLIARDS
              </text>
            </svg>

            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  launchMatch({
                    mode: GameMode.VS_AI,
                    variant: '8ball',
                    aiDifficulty: AIDifficulty.AMATEUR,
                  })
                }
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#d4af37] px-4 py-2.5 text-sm font-extrabold text-[#06100b] hover:bg-[#e8c652] shadow-lg cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" /> QUICK PLAY (8-BALL)
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playMenuClick();
                  setModal('play');
                }}
                className="rounded-xl border border-[#d4af37]/60 bg-[#0d2a1b] px-3.5 py-2.5 text-xs font-extrabold text-[#d4af37] hover:bg-[#16422b] cursor-pointer"
              >
                ALL MODES
              </button>
            </div>
            <p className="mt-2 text-[10px] text-[#9eb8a8]">
              Press Enter/Space to Quick Play · 9 Modes · Offline Career &amp; Wi-Fi P2P
            </p>
          </div>

          {/* Bottom Unified Navigation Dock */}
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-[#244734] bg-[#07150e]/94 p-2 shadow-2xl self-center">
            <HubButton icon={<Play className="w-4 h-4" />} label="Play" onClick={() => setModal('play')} accent />
            <HubButton icon={<BarChart3 className="w-4 h-4" />} label="Career" onClick={() => setModal('career')} />
            <HubButton icon={<Trophy className="w-4 h-4" />} label="Tournament" onClick={() => setModal('tournament')} />
            <HubButton icon={<Target className="w-4 h-4" />} label="Challenge" onClick={() => setModal('challenge')} />
            <HubButton
              icon={<Target className="w-4 h-4 text-emerald-400" />}
              label="Practice"
              onClick={() => launchMatch({ mode: GameMode.PRACTICE, variant: '8ball' })}
            />
            <HubButton icon={<Wrench className="w-4 h-4" />} label="Equipment" onClick={() => setModal('equipment')} />
            <HubButton icon={<ShoppingBag className="w-4 h-4" />} label="Shop" onClick={() => setModal('shop')} />
            <HubButton icon={<Award className="w-4 h-4" />} label="Achievements" onClick={() => setModal('achievements')} />
            <HubButton icon={<Settings className="w-4 h-4" />} label="Settings" onClick={() => setModal('settings')} />
          </div>
        </div>
      )}

      {/* IN-GAME HUD */}
      {screen === 'playing' && hud && (
        <GameHUD
          hud={hud}
          cameraPreset={cameraPreset}
          power={power}
          spinX={spinX}
          spinY={spinY}
          muted={save.settings.muted}
          canShoot={canShoot}
          onPowerChange={(val) => {
            setPower(val);
            engineRef.current?.setPower(val);
          }}
          onSpinChange={(x, y) => {
            setSpinX(x);
            setSpinY(y);
            engineRef.current?.setSpin(x, y);
          }}
          onShoot={() => engineRef.current?.executeLocalShot()}
          onCycleCamera={() => {
            const next = engineRef.current?.cycleCamera();
            if (next) setCameraPreset(next);
          }}
          onResetCamera={() => {
            engineRef.current?.resetCamera();
            setCameraPreset(CameraPreset.PERSPECTIVE);
          }}
          onPause={() => {
            setPaused(true);
            engineRef.current?.setPaused(true);
          }}
          onToggleMute={() => {
            saveManager.update((s) => {
              s.settings.muted = !s.settings.muted;
            }, true);
            engineRef.current?.applySavedVisualSettings();
          }}
          onResetPractice={() => engineRef.current?.resetPracticeRack()}
          onDeclarePushOut={() => engineRef.current?.declarePushOut()}
          onRespondPushOut={(accept) => engineRef.current?.respondPushOut(accept)}
        />
      )}

      {/* PAUSE MODAL */}
      {screen === 'playing' && paused && !matchSummary && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-xs rounded-2xl border border-[#d4af37]/50 bg-[#081911] p-5 text-center space-y-3 shadow-2xl">
            <h3 className="text-lg font-extrabold text-[#d4af37]">GAME PAUSED</h3>
            <button
              type="button"
              onClick={() => {
                setPaused(false);
                engineRef.current?.setPaused(false);
              }}
              className="w-full rounded-xl bg-[#d4af37] py-2.5 text-xs font-extrabold text-[#06100b] cursor-pointer"
            >
              Resume Match
            </button>
            <button
              type="button"
              onClick={() => setModal('settings')}
              className="w-full rounded-xl border border-[#2a543d] bg-[#0c2417] py-2.5 text-xs font-bold text-[#f4efe6] cursor-pointer"
            >
              Settings &amp; Quality
            </button>
            {lastLaunchConfig.mode !== GameMode.WIFI_MP && (
              <button
                type="button"
                onClick={() => launchMatch(lastLaunchConfig)}
                className="w-full rounded-xl border border-[#2a543d] bg-[#0c2417] py-2.5 text-xs font-bold text-[#f4efe6] cursor-pointer"
              >
                Restart Match
              </button>
            )}
            <button
              type="button"
              onClick={returnToHub}
              className="w-full rounded-xl border border-rose-500/40 bg-rose-950/30 py-2.5 text-xs font-bold text-rose-300 cursor-pointer"
            >
              Quit to Main Hub
            </button>
          </div>
        </div>
      )}

      {/* MATCH COMPLETE SUMMARY MODAL */}
      {screen === 'playing' && matchSummary && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#d4af37] bg-[#081911] p-5 text-center space-y-4 shadow-2xl">
            <div
              className={`text-xl font-extrabold ${
                matchSummary.won ? 'text-[#d4af37]' : 'text-rose-400'
              }`}
            >
              {matchSummary.title}
            </div>
            <p className="text-xs text-[#c7d6cd]">{matchSummary.subtitle}</p>

            <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
              <div className="rounded-lg border border-[#214532] bg-[#06120c] p-2">
                <div className="font-extrabold text-[#d4af37]">+{matchSummary.coinsEarned}</div>
                <div className="text-[10px] text-[#9eb8a8]">Coins</div>
              </div>
              <div className="rounded-lg border border-[#214532] bg-[#06120c] p-2">
                <div className="font-extrabold text-sky-400">+{matchSummary.xpEarned}</div>
                <div className="text-[10px] text-[#9eb8a8]">XP</div>
              </div>
              <div className="rounded-lg border border-[#214532] bg-[#06120c] p-2">
                <div className="font-extrabold text-emerald-400">+{matchSummary.gemsEarned}</div>
                <div className="text-[10px] text-[#9eb8a8]">Gems</div>
              </div>
            </div>

            {matchSummary.leveledUpTo && (
              <div className="rounded-lg bg-[#163f29] border border-[#d4af37]/50 py-1.5 text-xs font-bold text-[#d4af37]">
                Level Up! Reached Level {matchSummary.leveledUpTo}
              </div>
            )}

            {matchSummary.unlockedAchievements.length > 0 && (
              <div className="rounded-lg bg-[#0d281a] border border-emerald-500/40 p-2 text-xs text-emerald-300">
                Achievement Unlocked: {matchSummary.unlockedAchievements.join(', ')}
              </div>
            )}

            <div className="flex gap-2 justify-center pt-1">
              {lastLaunchConfig.mode === GameMode.TOURNAMENT && !matchSummary.tournamentFinished ? (
                <button
                  type="button"
                  onClick={() => {
                    returnToHub();
                    setModal('tournament');
                  }}
                  className="rounded-xl bg-[#d4af37] px-5 py-2.5 text-xs font-extrabold text-[#06100b] cursor-pointer"
                >
                  View Bracket &amp; Next Round
                </button>
              ) : (
                lastLaunchConfig.mode !== GameMode.WIFI_MP && (
                  <button
                    type="button"
                    onClick={() => launchMatch(lastLaunchConfig)}
                    className="rounded-xl bg-[#d4af37] px-5 py-2.5 text-xs font-extrabold text-[#06100b] cursor-pointer"
                  >
                    Play Again
                  </button>
                )
              )}
              <button
                type="button"
                onClick={returnToHub}
                className="rounded-xl border border-[#2e5a42] bg-[#0c2417] px-5 py-2.5 text-xs font-bold text-[#f4efe6] cursor-pointer"
              >
                Main Hub
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LANDSCAPE ORIENTATION HELPER FOR PORTRAIT MOBILE */}
      {isPortraitMobile && (
        <div className="fixed inset-x-3 bottom-3 z-50 flex items-center justify-between gap-2 rounded-xl border border-[#d4af37] bg-[#0a2115]/95 px-3 py-2 text-xs shadow-xl">
          <div className="flex items-center gap-2 text-[#f4efe6]">
            <RotateCw className="w-4 h-4 text-[#d4af37] shrink-0" />
            <span>Rotate your device to landscape for the best 3D table view.</span>
          </div>
          <button
            type="button"
            onClick={() => setIsPortraitMobile(false)}
            className="text-[11px] font-bold text-[#d4af37] shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* MODALS */}
      {modal === 'play' && (
        <PlayModesModal
          onClose={() => setModal('none')}
          onLaunch={launchMatch}
          onOpenTournament={() => setModal('tournament')}
          onOpenChallenge={() => setModal('challenge')}
          onOpenWifi={() => setModal('wifi')}
        />
      )}
      {modal === 'career' && <CareerModal save={save} onClose={() => setModal('none')} />}
      {modal === 'tournament' && (
        <TournamentModal save={save} onClose={() => setModal('none')} onStartMatch={launchMatch} />
      )}
      {modal === 'challenge' && (
        <ChallengeModal save={save} onClose={() => setModal('none')} onStartMatch={launchMatch} />
      )}
      {(modal === 'equipment' || modal === 'shop') && (
        <EquipmentShopModal
          save={save}
          initialTab={modal === 'shop' ? 'shop' : 'equipment'}
          onClose={() => setModal('none')}
          onEquipmentChanged={() => engineRef.current?.applySavedVisualSettings()}
        />
      )}
      {modal === 'achievements' && (
        <AchievementsModal save={save} onClose={() => setModal('none')} />
      )}
      {modal === 'settings' && (
        <SettingsOfflineModal
          save={save}
          onClose={() => setModal('none')}
          onSettingsChanged={() => engineRef.current?.applySavedVisualSettings()}
        />
      )}
      {modal === 'wifi' && (
        <WifiMultiplayerModal
          save={save}
          onClose={() => setModal('none')}
          onStartWifiMatch={launchMatch}
          onFallbackLocalMP={(variant) =>
            launchMatch({
              mode: GameMode.LOCAL_MP,
              variant,
              opponentName: 'Player 2',
            })
          }
        />
      )}
    </div>
  );
}

const HubButton: React.FC<{
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  accent?: boolean;
}> = ({ icon, label, onClick, accent }) => (
  <button
    type="button"
    onClick={() => {
      soundEngine.playMenuClick();
      onClick();
    }}
    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
      accent
        ? 'bg-[#d4af37] text-[#06100b] hover:bg-[#e8c652]'
        : 'border border-[#204230] bg-[#0a2015] text-[#e6dfd3] hover:border-[#d4af37]'
    }`}
  >
    {icon}
    <span>{label}</span>
  </button>
);
