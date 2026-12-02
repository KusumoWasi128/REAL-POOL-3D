import React, { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../../pwa/PWAHooks';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#d4af37] px-3 py-1.5 text-xs font-bold text-[#06100b] hover:bg-[#e5c34f] transition cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#d4af37]/50 bg-[#0b2317] px-3 py-1.5 text-xs font-semibold text-[#f4efe6] hover:bg-[#113523] transition cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5 text-[#d4af37]" />
          Install PWA
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-sm rounded-xl border border-[#d4af37]/40 bg-[#091c12] p-5 shadow-2xl">
              <h3 className="text-base font-bold text-[#d4af37]">Install REAL POOL 3D</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#d7dfd9]">
                1. Tap the <strong>Share</strong> icon in your browser toolbar.
                <br />
                2. Scroll and select <strong>Add to Home Screen</strong> for full offline landscape play.
              </p>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-4 w-full rounded-lg bg-[#d4af37] py-2 text-xs font-bold text-[#06100b]"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
