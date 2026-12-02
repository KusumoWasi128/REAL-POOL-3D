import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  HardDrive,
  RotateCcw,
  Settings,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus } from '../../pwa/PWAHooks';
import { BackupManager } from '../../storage/BackupManager';
import { saveManager } from '../../storage/SaveManager';
import { QualityPreset, SaveDataV1 } from '../../types/game';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface SettingsOfflineModalProps {
  save: SaveDataV1;
  onClose: () => void;
  onSettingsChanged: () => void;
}

export const SettingsOfflineModal: React.FC<SettingsOfflineModalProps> = ({
  save,
  onClose,
  onSettingsChanged,
}) => {
  const { isOnline, offlineCachedReady } = useOnlineStatus();
  const [confirmReset, setConfirmReset] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const s = save.settings;

  const updateSetting = (mutator: (draft: SaveDataV1) => void) => {
    saveManager.update(mutator, true);
    onSettingsChanged();
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = BackupManager.validateAndImport(text);
    if (res.ok) {
      saveManager.replaceAll(res.data);
      onSettingsChanged();
      setFeedback(res.warning ? `Restored! (${res.warning})` : 'Save data restored successfully!');
    } else {
      setFeedback(`Import failed: ${res.error}`);
    }
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-[#d4af37]/40 bg-[#081810] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#1c3b2b] px-5 py-3">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-[#d4af37]" />
            <h2 className="text-lg font-extrabold text-[#d4af37]">SETTINGS, OFFLINE PWA & BACKUP</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#9eb8a8] hover:bg-[#123021] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="pool-scroll overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Graphics & Controls */}
          <div className="rounded-xl border border-[#254935] bg-[#0b2116] p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#d4af37]">Graphics & Performance</h3>
            <p className="text-[11px] text-[#9eb8a8]">
              Optimized for 3–4 GB RAM Android phones (Galaxy A07 class) up to high-refresh tablets.
            </p>
            <div className="grid grid-cols-3 gap-2">
              {([QualityPreset.LOW, QualityPreset.MEDIUM, QualityPreset.HIGH] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => updateSetting((d) => { d.settings.quality = q; })}
                  className={`rounded-lg border py-2 text-xs font-extrabold cursor-pointer ${
                    s.quality === q
                      ? 'border-[#d4af37] bg-[#17402b] text-[#d4af37]'
                      : 'border-[#1d3b2b] bg-[#07150e] text-[#9eb8a8]'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>

            <div className="space-y-2 pt-2 border-t border-[#1a3727]">
              <SliderRow
                label="Aim Guide Length"
                value={Math.round(s.aimAssistLength * 100)}
                min={35}
                max={100}
                unit="%"
                onChange={(v) => updateSetting((d) => { d.settings.aimAssistLength = v / 100; })}
              />
              <SliderRow
                label="Aim Sensitivity"
                value={Math.round(s.sensitivity * 100)}
                min={40}
                max={200}
                unit="%"
                onChange={(v) => updateSetting((d) => { d.settings.sensitivity = v / 100; })}
              />
            </div>
          </div>

          {/* Audio Settings */}
          <div className="rounded-xl border border-[#254935] bg-[#0b2116] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#d4af37]">Procedural Web Audio</h3>
              <button
                type="button"
                onClick={() => updateSetting((d) => { d.settings.muted = !d.settings.muted; })}
                className={`rounded-lg px-3 py-1 text-xs font-bold cursor-pointer ${
                  s.muted ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {s.muted ? 'Muted' : 'Audio On'}
              </button>
            </div>
            <SliderRow
              label="Master Volume"
              value={Math.round(s.masterVolume * 100)}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => updateSetting((d) => { d.settings.masterVolume = v / 100; })}
            />
            <SliderRow
              label="Table SFX"
              value={Math.round(s.sfxVolume * 100)}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => updateSetting((d) => { d.settings.sfxVolume = v / 100; })}
            />
            <SliderRow
              label="Lounge Ambience"
              value={Math.round(s.musicVolume * 100)}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => updateSetting((d) => { d.settings.musicVolume = v / 100; })}
            />
          </div>

          {/* Offline PWA Status */}
          <div className="rounded-xl border border-[#254935] bg-[#0b2116] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#d4af37] flex items-center gap-1.5">
                {isOnline ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <WifiOff className="w-4 h-4 text-amber-400" />}
                Offline PWA Readiness
              </h3>
              <PWAInstallButton />
            </div>
            <p className="text-xs text-[#b5c7bc] leading-relaxed">
              {offlineCachedReady
                ? 'All 3D textures, procedural audio, Rapier physics WASM, and game modes are bundled locally via Service Worker & IndexedDB. Once installed or cached, REAL POOL 3D runs 100% offline with zero cloud servers.'
                : 'Service Worker caching initializes automatically on first load.'}
            </p>
            <div className="rounded-lg bg-[#07150e] border border-[#1a3727] px-3 py-2 text-[11px] text-[#9eb8a8] flex justify-between">
              <span>Network State:</span>
              <strong className={isOnline ? 'text-emerald-400' : 'text-amber-300'}>
                {isOnline ? 'Online' : 'Offline Mode (Local Cache Active)'}
              </strong>
            </div>
          </div>

          {/* Local Save Backup & Restore */}
          <div className="rounded-xl border border-[#254935] bg-[#0b2116] p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#d4af37] flex items-center gap-1.5">
              <HardDrive className="w-4 h-4" /> Local Save & Backup (IndexedDB v{save.schemaVersion})
            </h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  BackupManager.downloadSaveFile(save);
                  setFeedback('Save exported as JSON file.');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#d4af37] px-3 py-1.5 text-xs font-extrabold text-[#06100b] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export Save JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#325b44] bg-[#07150e] px-3 py-1.5 text-xs font-bold text-[#f4efe6] hover:border-[#d4af37] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" /> Import Save
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleImportFile(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-1.5 text-xs font-bold text-rose-300 hover:bg-rose-900/40 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Progress
              </button>
            </div>
            {feedback && (
              <div className="rounded-lg bg-[#07150e] border border-[#d4af37]/40 px-3 py-1.5 text-xs text-[#d4af37]">
                {feedback}
              </div>
            )}
          </div>
        </div>

        {confirmReset && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
            <div className="w-full max-w-sm rounded-xl border border-rose-500/60 bg-[#0c1d14] p-5 space-y-3">
              <h4 className="text-sm font-extrabold text-rose-300">Reset All Career Progress?</h4>
              <p className="text-xs text-[#c5d4cb]">
                A safety backup JSON file of your current save will automatically download before resetting your profile.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-lg border border-[#2f5b43] px-3 py-1.5 text-xs font-semibold text-[#c5d4cb] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void saveManager.resetWithAutoBackup().then(() => {
                      setConfirmReset(false);
                      onSettingsChanged();
                      setFeedback('Backup downloaded and profile reset cleanly.');
                    });
                  }}
                  className="rounded-lg bg-rose-600 px-4 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                >
                  Backup & Reset
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, unit, onChange }) => (
  <div className="flex items-center gap-3 text-xs">
    <span className="w-28 text-[#b5c7bc]">{label}</span>
    <input
      type="range"
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="flex-1 accent-[#d4af37] cursor-pointer"
    />
    <span className="w-10 text-right font-bold text-[#d4af37] tabular-nums">
      {value}{unit}
    </span>
  </div>
);
