import React, { useRef, useState } from 'react';
import {
  Camera,
  Eye,
  EyeOff,
  Pause,
  RotateCcw,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BallGroup, CameraPreset, GameHUDState, GameMode } from '../../types/game';
import { BallBadge } from '../components/BallBadge';

interface GameHUDProps {
  hud: GameHUDState;
  cameraPreset: CameraPreset;
  power: number;
  spinX: number;
  spinY: number;
  muted: boolean;
  canShoot: boolean;
  onPowerChange: (val: number) => void;
  onSpinChange: (x: number, y: number) => void;
  onShoot: () => void;
  onCycleCamera: () => void;
  onResetCamera: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  onResetPractice: () => void;
  onDeclarePushOut: () => void;
  onRespondPushOut: (accept: boolean) => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  cameraPreset,
  power,
  spinX,
  spinY,
  muted,
  canShoot,
  onPowerChange,
  onSpinChange,
  onShoot,
  onCycleCamera,
  onResetCamera,
  onPause,
  onToggleMute,
  onResetPractice,
  onDeclarePushOut,
  onRespondPushOut,
}) => {
  const [hudHidden, setHudHidden] = useState(false);
  const spinPadRef = useRef<HTMLDivElement>(null);

  const handleSpinPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canShoot) return;
    const rect = spinPadRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    const len = Math.hypot(nx, ny);
    const clampedX = len > 1 ? nx / len : nx;
    const clampedY = len > 1 ? ny / len : ny;
    onSpinChange(Number(clampedX.toFixed(2)), Number(clampedY.toFixed(2)));
  };

  const groupLabel = (g: BallGroup) => {
    if (g === BallGroup.SOLIDS) return 'Solids 1–7';
    if (g === BallGroup.STRIPES) return 'Stripes 9–15';
    return 'Open Table';
  };

  const cameraLabel: Record<CameraPreset, string> = {
    [CameraPreset.PERSPECTIVE]: '3D Broadcast',
    [CameraPreset.AIMING]: 'Cue Aim',
    [CameraPreset.ANGLED]: 'Angled',
    [CameraPreset.FOLLOW]: 'Follow',
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2 sm:p-3">
      {/* TOP PERIMETER CLUSTER */}
      <div className="flex items-start justify-between gap-2">
        {/* Player 1 Card */}
        <div
          className={`pointer-events-auto flex items-center gap-2 rounded-lg border px-2.5 py-1.5 transition ${
            hud.activePlayer === 1
              ? 'border-[#d4af37] bg-[#0b2317]/95 shadow-lg'
              : 'border-[#254434] bg-[#07140d]/90 opacity-80'
          }`}
        >
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-[#f4efe6] truncate max-w-[100px]">
                {hud.player1Name}
              </span>
              {hud.activePlayer === 1 && (
                <span className="rounded bg-[#d4af37] px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-[#06100b]">
                  Turn
                </span>
              )}
            </div>
            <span className="text-[10px] text-[#9eb8a8]">
              {hud.variant === '9ball'
                ? hud.lowestTargetBall
                  ? `Target: #${hud.lowestTargetBall}`
                  : '9-Ball'
                : groupLabel(hud.player1Group)}
            </span>
          </div>
        </div>

        {/* Center Status / Score / Timer */}
        <div className="pointer-events-auto flex flex-col items-center gap-1">
          <div className="flex items-center gap-2 rounded-lg border border-[#d4af37]/35 bg-[#07150e]/95 px-3 py-1">
            {hud.mode === GameMode.TIME_ATTACK ? (
              <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
                <span className="text-[#d4af37]">TIME {hud.timeRemainingSec ?? 0}s</span>
                <span className="text-[#f4efe6]">SCORE {hud.timeAttackScore ?? 0}</span>
                <span className="text-emerald-400">{hud.comboMultiplier ?? 1}x</span>
              </div>
            ) : hud.mode === GameMode.CHALLENGE ? (
              <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
                <span className="text-[#d4af37]">{hud.statusBanner}</span>
                <span className="text-[#f4efe6]">
                  Shots {hud.shotsTaken}/{hud.maxShots ?? 1}
                </span>
              </div>
            ) : (
              <span className="text-xs font-semibold text-[#f4efe6] max-w-[260px] truncate text-center">
                {hud.foulMessage ? (
                  <span className="text-rose-400 font-bold">{hud.foulMessage}</span>
                ) : (
                  hud.statusBanner
                )}
              </span>
            )}
          </div>

          {/* Pocketed Ball Tray */}
          {hud.pocketedBalls.length > 0 && (
            <div className="flex items-center gap-1 rounded-md bg-[#06120c]/90 border border-[#1f3b2c] px-2 py-0.5">
              {hud.pocketedBalls.slice(-10).map((id) => (
                <BallBadge key={id} id={id} size="sm" />
              ))}
            </div>
          )}
        </div>

        {/* Right Top: Player 2 + Utility Buttons */}
        <div className="flex items-center gap-1.5">
          {hud.mode !== GameMode.PRACTICE &&
            hud.mode !== GameMode.CHALLENGE &&
            hud.mode !== GameMode.TIME_ATTACK && (
              <div
                className={`pointer-events-auto flex items-center gap-2 rounded-lg border px-2.5 py-1.5 transition ${
                  hud.activePlayer === 2
                    ? 'border-[#d4af37] bg-[#0b2317]/95 shadow-lg'
                    : 'border-[#254434] bg-[#07140d]/90 opacity-80'
                }`}
              >
                <div className="flex flex-col text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    {hud.activePlayer === 2 && (
                      <span className="rounded bg-[#d4af37] px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-[#06100b]">
                        Turn
                      </span>
                    )}
                    <span className="text-xs font-bold text-[#f4efe6] truncate max-w-[100px]">
                      {hud.player2Name}
                    </span>
                  </div>
                  <span className="text-[10px] text-[#9eb8a8]">
                    {hud.variant === '9ball'
                      ? hud.lowestTargetBall
                        ? `Target: #${hud.lowestTargetBall}`
                        : '9-Ball'
                      : groupLabel(hud.player2Group)}
                  </span>
                </div>
              </div>
            )}

          <div className="pointer-events-auto flex items-center gap-1">
            <button
              type="button"
              onClick={onCycleCamera}
              title="Cycle Camera (C)"
              className="flex items-center gap-1 rounded-lg border border-[#2c4f3d] bg-[#081911]/95 px-2.5 py-1.5 text-[11px] font-semibold text-[#e6dfd3] hover:border-[#d4af37] cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-[#d4af37]" />
              <span className="hidden md:inline">{cameraLabel[cameraPreset]}</span>
            </button>
            <button
              type="button"
              onClick={onResetCamera}
              title="Reset Camera (R)"
              className="rounded-lg border border-[#2c4f3d] bg-[#081911]/95 p-1.5 text-[#e6dfd3] hover:border-[#d4af37] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              title="Mute / Unmute"
              className="rounded-lg border border-[#2c4f3d] bg-[#081911]/95 p-1.5 text-[#e6dfd3] hover:border-[#d4af37] cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setHudHidden((v) => !v)}
              title="Toggle Controls Visibility"
              className="rounded-lg border border-[#2c4f3d] bg-[#081911]/95 p-1.5 text-[#e6dfd3] hover:border-[#d4af37] cursor-pointer"
            >
              {hudHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onPause}
              title="Pause (Esc)"
              className="rounded-lg border border-[#d4af37]/50 bg-[#0b2317]/95 p-1.5 text-[#d4af37] hover:bg-[#143a27] cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 9-BALL PUSH OUT OFFER DIALOG */}
      {hud.pushOutOffered && canShoot && (
        <div className="pointer-events-auto self-center rounded-xl border border-[#d4af37] bg-[#081a11]/95 px-5 py-3 shadow-2xl">
          <p className="text-xs font-bold text-[#d4af37] text-center">Opponent Declared Push Out</p>
          <p className="text-[11px] text-[#cfe0d5] mt-1 text-center">
            Play from the current cue ball position or pass the shot back?
          </p>
          <div className="mt-2.5 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => onRespondPushOut(true)}
              className="rounded-lg bg-[#d4af37] px-3 py-1.5 text-xs font-bold text-[#06100b] cursor-pointer"
            >
              Play Shot
            </button>
            <button
              type="button"
              onClick={() => onRespondPushOut(false)}
              className="rounded-lg border border-[#3a614c] bg-[#0f2b1d] px-3 py-1.5 text-xs font-semibold text-[#f4efe6] cursor-pointer"
            >
              Pass Back
            </button>
          </div>
        </div>
      )}

      {/* SIDE & BOTTOM CONTROLS (Compact perimeter, >=85% center unobstructed) */}
      {!hudHidden && (
        <div className="flex items-end justify-between gap-2">
          {/* Left Flank: Spin / English Pad + Mode Actions */}
          <div className="pointer-events-auto flex items-end gap-2">
            <div className="flex flex-col items-center rounded-xl border border-[#254434] bg-[#07150e]/92 p-2">
              <div className="flex w-full items-center justify-between mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#9eb8a8]">
                  Spin
                </span>
                <button
                  type="button"
                  onClick={() => onSpinChange(0, 0)}
                  className="text-[10px] font-semibold text-[#d4af37] hover:underline cursor-pointer"
                >
                  Center
                </button>
              </div>
              <div
                ref={spinPadRef}
                onPointerDown={handleSpinPointer}
                onPointerMove={(e) => {
                  if (e.buttons === 1) handleSpinPointer(e);
                }}
                className="relative w-16 h-16 rounded-full bg-[#f5f1e6] border-2 border-[#d4af37]/60 shadow-inner cursor-crosshair touch-none"
              >
                <div className="absolute inset-x-2 top-1/2 h-px bg-black/15" />
                <div className="absolute inset-y-2 left-1/2 w-px bg-black/15" />
                <div
                  className="absolute w-3.5 h-3.5 -ml-[7px] -mt-[7px] rounded-full bg-[#c8232c] border border-white shadow"
                  style={{
                    left: `${50 + spinX * 38}%`,
                    top: `${50 - spinY * 38}%`,
                  }}
                />
              </div>
            </div>

            {hud.ballInHand && canShoot && (
              <div className="rounded-lg border border-[#d4af37]/50 bg-[#0b2317]/95 px-2.5 py-1.5 text-[11px] font-semibold text-[#d4af37]">
                Ball in Hand: Drag Cue Ball
              </div>
            )}

            {hud.canPushOut && canShoot && (
              <button
                type="button"
                onClick={onDeclarePushOut}
                className="rounded-lg border border-[#d4af37] bg-[#0f2b1d]/95 px-3 py-2 text-xs font-bold text-[#d4af37] hover:bg-[#19442e] cursor-pointer"
              >
                Push Out
              </button>
            )}

            {hud.mode === GameMode.PRACTICE && (
              <button
                type="button"
                onClick={onResetPractice}
                className="rounded-lg border border-[#3a614c] bg-[#0a2115]/95 px-3 py-2 text-xs font-semibold text-[#f4efe6] hover:border-[#d4af37] cursor-pointer"
              >
                Reset Rack
              </button>
            )}
          </div>

          {/* Center Bottom: Minimal Keyboard Hint on Desktop */}
          <div className="hidden lg:flex items-center gap-3 rounded-lg bg-[#06120c]/85 border border-[#1f3b2c] px-3 py-1 text-[10px] text-[#9eb8a8]">
            <span>Drag Table Aim · Shift Fine Aim · Space Shoot · C Camera · Esc Pause</span>
          </div>

          {/* Right Flank: Power Slider & Shoot CTA */}
          <div className="pointer-events-auto flex items-end gap-2">
            <div className="flex flex-col items-center rounded-xl border border-[#254434] bg-[#07150e]/92 px-2.5 py-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#d4af37] tabular-nums mb-1">
                {Math.round(power * 100)}%
              </span>
              <input
                type="range"
                min={8}
                max={100}
                value={Math.round(power * 100)}
                disabled={!canShoot}
                onChange={(e) => onPowerChange(Number(e.target.value) / 100)}
                aria-label="Shot Power"
                className="h-24 w-5 accent-[#d4af37] cursor-pointer [writing-mode:vertical-lr] [direction:rtl]"
              />
            </div>

            <button
              type="button"
              disabled={!canShoot}
              onClick={onShoot}
              className={`flex flex-col items-center justify-center w-16 h-16 rounded-full border-2 font-extrabold text-xs tracking-wide shadow-xl transition cursor-pointer ${
                canShoot
                  ? 'border-[#f7dc7a] bg-[#d4af37] text-[#06100b] hover:bg-[#e7c44f] active:scale-95'
                  : 'border-[#254434] bg-[#0a1d13] text-[#5e7869] cursor-not-allowed'
              }`}
            >
              <Target className="w-5 h-5 mb-0.5" />
              SHOOT
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
