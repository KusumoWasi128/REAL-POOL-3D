import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../../pwa/PWAHooks';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isInIframe, install } = usePWAInstall();
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Suppress button once app is already running as an installed PWA
  if (isInstalled) {
    return null;
  }

  const handleDirectInstall = async () => {
    if (isInstallable) {
      await install();
      return;
    }

    // If running inside an embedded preview iframe, browsers block native install prompts;
    // try escaping to top window or inform briefly without an instruction popup.
    if (isInIframe) {
      try {
        if (window.top && window.top !== window.self) {
          window.top.location.href = window.location.href;
          return;
        }
      } catch {
        // Cross-origin frame prevented top navigation
      }
    }

    setStatusMsg('Buka langsung di Chrome Android untuk install 1-klik.');
    window.setTimeout(() => setStatusMsg(null), 3000);
  };

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => void handleDirectInstall()}
        title="Install to Your Android"
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#f2d06b] bg-[#d4af37] px-3 py-1.5 text-xs font-extrabold text-[#06100b] shadow-md hover:bg-[#e7c44f] transition cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Install to Your Android</span>
      </button>

      {statusMsg && (
        <div className="absolute right-0 top-full mt-1.5 z-50 whitespace-nowrap rounded-lg border border-[#d4af37]/50 bg-[#091c12] px-2.5 py-1 text-[11px] font-semibold text-[#f4efe6] shadow-xl">
          {statusMsg}
        </div>
      )}
    </div>
  );
};
