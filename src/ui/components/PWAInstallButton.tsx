import React, { useState } from 'react';
import { Check, Copy, Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../pwa/PWAHooks';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  // Suppress shortcut automatically once running inside installed standalone app
  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (!ok) {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard permission unavailable
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        title="Install to Your Android"
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#f2d06b] bg-[#d4af37] px-3 py-1.5 text-xs font-extrabold text-[#06100b] shadow-md hover:bg-[#e7c44f] transition cursor-pointer"
      >
        {isInstallable ? (
          <Download className="w-3.5 h-3.5" />
        ) : (
          <Smartphone className="w-3.5 h-3.5" />
        )}
        <span>Install to Your Android</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#d4af37]/50 bg-[#091c12] p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-[#d4af37]" />
                <h3 className="text-base font-extrabold text-[#d4af37]">
                  Install to Your Android
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg p-1 text-[#9eb8a8] hover:bg-[#123021] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInIframe && (
              <div className="rounded-xl border border-amber-500/40 bg-[#1c1607] p-3 text-xs text-amber-200 leading-relaxed">
                Browser memblokir instalasi langsung di dalam jendela pratinjau. Salin link di bawah lalu buka langsung di browser <strong>Chrome Android</strong> agar muncul tombol <strong>Instal Aplikasi</strong>.
              </div>
            )}

            {isIOS ? (
              <div className="rounded-xl border border-[#254935] bg-[#0b2116] p-3.5 text-xs text-[#d7dfd9] space-y-1.5 leading-relaxed">
                <div className="font-bold text-[#f4efe6]">Cara Instal di iPhone / iPad (Safari):</div>
                <p>1. Ketuk ikon <strong>Bagikan (Share)</strong> di bar bawah Safari.</p>
                <p>2. Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</p>
                <p>3. Ketuk <strong>Tambah</strong> untuk membuka aplikasi layar penuh.</p>
              </div>
            ) : (
              <div className="rounded-xl border border-[#254935] bg-[#0b2116] p-3.5 text-xs text-[#d7dfd9] space-y-1.5 leading-relaxed">
                <div className="font-bold text-[#f4efe6]">Cara Instal di HP Android (Chrome / Edge):</div>
                <p>1. Buka link game langsung di <strong>Chrome Android</strong>.</p>
                <p>2. Ketuk ikon menu <strong>titik tiga (⋮)</strong> di pojok kanan atas browser.</p>
                <p>3. Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke Layar Utama</strong>.</p>
                <p className="text-[11px] text-[#9eb8a8] pt-1">
                  Setelah terpasang, ikon REAL POOL 3D akan muncul di layar utama HP dan bisa dimainkan 100% offline.
                </p>
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#325b44] bg-[#0d281a] py-2 text-xs font-bold text-[#f4efe6] hover:border-[#d4af37] cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    Link Tersalin!
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#d4af37]" />
                    Salin Link Game
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg bg-[#d4af37] px-5 py-2 text-xs font-extrabold text-[#06100b] hover:bg-[#e7c44f] cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
