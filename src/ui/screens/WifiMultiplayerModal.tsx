import React, { useEffect, useRef, useState } from 'react';
import { Activity, Camera, Copy, QrCode, Users, Wifi, X } from 'lucide-react';
import { MatchLaunchConfig } from '../../game/GameEngine';
import { QRCodeManager } from '../../multiplayer/QRCodeManager';
import { ConnectionStatus, FeasibilityDiagnostic, webRTCManager } from '../../multiplayer/WebRTCManager';
import { GameMode, SaveDataV1 } from '../../types/game';

interface WifiMultiplayerModalProps {
  save: SaveDataV1;
  onClose: () => void;
  onStartWifiMatch: (cfg: MatchLaunchConfig) => void;
  onFallbackLocalMP: (variant: '8ball' | '9ball') => void;
}

export const WifiMultiplayerModal: React.FC<WifiMultiplayerModalProps> = ({
  save,
  onClose,
  onStartWifiMatch,
  onFallbackLocalMP,
}) => {
  const [roleTab, setRoleTab] = useState<'host' | 'guest'>('host');
  const [variant, setVariant] = useState<'8ball' | '9ball'>('8ball');
  const [status, setStatus] = useState<ConnectionStatus>(webRTCManager.getStatus());
  const [statusDetail, setStatusDetail] = useState<string>('Ready on local Wi-Fi or mobile hotspot (zero internet servers).');

  const [offerCode, setOfferCode] = useState('');
  const [offerQr, setOfferQr] = useState('');
  const [answerCode, setAnswerCode] = useState('');
  const [answerQr, setAnswerQr] = useState('');

  const [pasteInput, setPasteInput] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [diag, setDiag] = useState<FeasibilityDiagnostic | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const stopScanRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    webRTCManager.setCallbacks(
      (st, detail) => {
        setStatus(st);
        if (detail) setStatusDetail(detail);
        if (st === 'connected') {
          const role = webRTCManager.getRole();
          if (role === 'host') {
            onClose();
            onStartWifiMatch({
              mode: GameMode.WIFI_MP,
              variant,
              wifiRole: 'host',
              opponentName: 'Wi-Fi Guest',
            });
          } else {
            onClose();
            onStartWifiMatch({
              mode: GameMode.WIFI_MP,
              variant,
              wifiRole: 'guest',
              opponentName: 'Wi-Fi Host',
            });
          }
        }
      },
      () => {
        // Packets during match are routed inside App/GameEngine
      },
    );

    return () => {
      stopScanRef.current?.();
    };
  }, [onClose, onStartWifiMatch, variant]);

  const handleRunFeasibility = async () => {
    const res = await webRTCManager.runLocalFeasibilityCheck();
    setDiag(res);
  };

  const handleCreateRoom = async () => {
    const code = await webRTCManager.createHostRoom(save.profile.name, variant);
    setOfferCode(code);
    const qr = await QRCodeManager.generateDataUrl(code);
    setOfferQr(qr);
  };

  const handleAcceptAnswer = async (code: string) => {
    const res = await webRTCManager.acceptGuestAnswer(code);
    if (!res.ok) {
      setStatusDetail(res.error || 'Failed to apply Answer code.');
    }
  };

  const handleJoinOffer = async (code: string) => {
    const res = await webRTCManager.joinHostOffer(code);
    if (!res.ok) {
      setStatusDetail(res.error);
      return;
    }
    setVariant(res.variant);
    setAnswerCode(res.answerCode);
    const qr = await QRCodeManager.generateDataUrl(res.answerCode);
    setAnswerQr(qr);
  };

  const startScanner = (onCode: (code: string) => void) => {
    setScanError(null);
    setScanning(true);
    window.setTimeout(() => {
      if (!videoRef.current) return;
      stopScanRef.current = QRCodeManager.startCameraScan(
        videoRef.current,
        (decoded) => {
          setScanning(false);
          onCode(decoded);
        },
        (err) => {
          setScanning(false);
          setScanError(err);
        },
      );
    }, 60);
  };

  const copyText = async (txt: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      setStatusDetail('Connection code copied to clipboard!');
    } catch {
      setStatusDetail('Select and copy the text code manually.');
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-[#d4af37]/40 bg-[#081810] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#1c3b2b] px-5 py-3">
          <div className="flex items-center gap-2">
            <Wifi className="w-5 h-5 text-[#d4af37]" />
            <h2 className="text-lg font-extrabold text-[#d4af37]">WI-FI LOCAL MULTIPLAYER (OFFLINE P2P)</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              stopScanRef.current?.();
              onClose();
            }}
            className="rounded-lg p-1.5 text-[#9eb8a8] hover:bg-[#123021] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="pool-scroll overflow-y-auto p-4 space-y-4">
          {/* Status + Feasibility Bar */}
          <div className="rounded-xl border border-[#254935] bg-[#0b2116] p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs">
              <div className="font-bold text-[#f4efe6] uppercase">
                Status: <span className="text-[#d4af37]">{status}</span>
              </div>
              <div className="text-[#a5bdb0] mt-0.5">{statusDetail}</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleRunFeasibility()}
                className="inline-flex items-center gap-1 rounded-lg border border-[#325b44] bg-[#07150e] px-3 py-1.5 text-xs font-bold text-[#f4efe6] hover:border-[#d4af37] cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5 text-[#d4af37]" /> Test Local ICE
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onFallbackLocalMP(variant);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-950/30 px-3 py-1.5 text-xs font-bold text-sky-300 cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" /> Local Pass-and-Play Fallback
              </button>
            </div>
          </div>

          {diag && (
            <div className="rounded-xl border border-[#d4af37]/40 bg-[#091c12] p-3 text-xs space-y-1">
              <div className="font-bold text-[#d4af37]">WebRTC Local Feasibility Probe</div>
              <div className="text-[#d6e0da]">{diag.summary}</div>
              <div className="text-[11px] text-[#9eb8a8]">
                Candidates gathered: {diag.hostCandidatesCount} · mDNS-only: {diag.mdnsOnlyCandidates ? 'Yes' : 'No'} · IPv4s: {diag.ipv4CandidatesFound.length > 0 ? diag.ipv4CandidatesFound.join(', ') : 'Masked/None'}
              </div>
            </div>
          )}

          {/* Role Tabs */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex rounded-lg border border-[#28503b] bg-[#06120c] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setRoleTab('host')}
                className={`px-4 py-1.5 rounded-md font-bold cursor-pointer ${
                  roleTab === 'host' ? 'bg-[#d4af37] text-[#06100b]' : 'text-[#b5c7bc]'
                }`}
              >
                1. Host (Create Room)
              </button>
              <button
                type="button"
                onClick={() => setRoleTab('guest')}
                className={`px-4 py-1.5 rounded-md font-bold cursor-pointer ${
                  roleTab === 'guest' ? 'bg-[#d4af37] text-[#06100b]' : 'text-[#b5c7bc]'
                }`}
              >
                2. Guest (Join Room)
              </button>
            </div>

            {roleTab === 'host' && (
              <div className="flex rounded-lg border border-[#28503b] bg-[#06120c] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setVariant('8ball')}
                  className={`px-3 py-1 rounded-md font-bold cursor-pointer ${
                    variant === '8ball' ? 'bg-[#17402b] text-[#d4af37]' : 'text-[#9eb8a8]'
                  }`}
                >
                  8-Ball
                </button>
                <button
                  type="button"
                  onClick={() => setVariant('9ball')}
                  className={`px-3 py-1 rounded-md font-bold cursor-pointer ${
                    variant === '9ball' ? 'bg-[#17402b] text-[#d4af37]' : 'text-[#9eb8a8]'
                  }`}
                >
                  9-Ball
                </button>
              </div>
            )}
          </div>

          {/* QR Camera Viewfinder */}
          {scanning && (
            <div className="rounded-xl border border-[#d4af37] bg-black p-3 flex flex-col items-center gap-2">
              <video ref={videoRef} className="w-64 h-48 rounded-lg object-cover bg-black" muted />
              <button
                type="button"
                onClick={() => {
                  stopScanRef.current?.();
                  setScanning(false);
                }}
                className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold text-white cursor-pointer"
              >
                Stop Camera
              </button>
            </div>
          )}
          {scanError && (
            <div className="rounded-lg bg-rose-950/40 border border-rose-500/40 px-3 py-2 text-xs text-rose-300">
              {scanError}
            </div>
          )}

          {roleTab === 'host' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[#254935] bg-[#0b2116] p-4 space-y-3">
                <div className="text-xs font-bold text-[#d4af37]">Step A — Generate Host Offer</div>
                <button
                  type="button"
                  onClick={() => void handleCreateRoom()}
                  className="w-full rounded-lg bg-[#d4af37] py-2 text-xs font-extrabold text-[#06100b] cursor-pointer"
                >
                  Create Offline Wi-Fi Room
                </button>
                {offerQr && (
                  <div className="flex flex-col items-center gap-2 pt-2">
                    <img src={offerQr} alt="Host Offer QR" className="w-44 h-44 rounded-lg bg-[#f4efe6] p-1" />
                    <div className="flex w-full gap-1">
                      <input
                        readOnly
                        value={offerCode}
                        className="flex-1 rounded bg-[#06120c] border border-[#234532] px-2 py-1 text-[10px] text-[#b5c7bc]"
                      />
                      <button
                        type="button"
                        onClick={() => void copyText(offerCode)}
                        className="rounded bg-[#17402b] px-2.5 py-1 text-xs font-bold text-[#d4af37] cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[#254935] bg-[#0b2116] p-4 space-y-3">
                <div className="text-xs font-bold text-[#d4af37]">Step B — Receive Guest Answer</div>
                <button
                  type="button"
                  onClick={() => startScanner((code) => void handleAcceptAnswer(code))}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#d4af37] bg-[#123021] py-2 text-xs font-bold text-[#d4af37] cursor-pointer"
                >
                  <Camera className="w-4 h-4" /> Scan Guest Answer QR
                </button>
                <textarea
                  rows={3}
                  placeholder="Or paste Guest's RP3D:... answer code here"
                  value={pasteInput}
                  onChange={(e) => setPasteInput(e.target.value)}
                  className="w-full rounded-lg border border-[#234532] bg-[#06120c] p-2 text-[11px] text-[#f4efe6]"
                />
                <button
                  type="button"
                  onClick={() => void handleAcceptAnswer(pasteInput)}
                  className="w-full rounded-lg bg-emerald-600 py-2 text-xs font-extrabold text-white cursor-pointer"
                >
                  Connect to Guest
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[#254935] bg-[#0b2116] p-4 space-y-3">
                <div className="text-xs font-bold text-[#d4af37]">Step A — Scan or Paste Host Offer</div>
                <button
                  type="button"
                  onClick={() => startScanner((code) => void handleJoinOffer(code))}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#d4af37] bg-[#123021] py-2 text-xs font-bold text-[#d4af37] cursor-pointer"
                >
                  <QrCode className="w-4 h-4" /> Scan Host Offer QR
                </button>
                <textarea
                  rows={3}
                  placeholder="Or paste Host's RP3D:... offer code here"
                  value={pasteInput}
                  onChange={(e) => setPasteInput(e.target.value)}
                  className="w-full rounded-lg border border-[#234532] bg-[#06120c] p-2 text-[11px] text-[#f4efe6]"
                />
                <button
                  type="button"
                  onClick={() => void handleJoinOffer(pasteInput)}
                  className="w-full rounded-lg bg-[#d4af37] py-2 text-xs font-extrabold text-[#06100b] cursor-pointer"
                >
                  Generate Answer Code
                </button>
              </div>

              <div className="rounded-xl border border-[#254935] bg-[#0b2116] p-4 space-y-3">
                <div className="text-xs font-bold text-[#d4af37]">Step B — Show Answer to Host</div>
                {answerQr ? (
                  <div className="flex flex-col items-center gap-2">
                    <img src={answerQr} alt="Guest Answer QR" className="w-44 h-44 rounded-lg bg-[#f4efe6] p-1" />
                    <div className="flex w-full gap-1">
                      <input
                        readOnly
                        value={answerCode}
                        className="flex-1 rounded bg-[#06120c] border border-[#234532] px-2 py-1 text-[10px] text-[#b5c7bc]"
                      />
                      <button
                        type="button"
                        onClick={() => void copyText(answerCode)}
                        className="rounded bg-[#17402b] px-2.5 py-1 text-xs font-bold text-[#d4af37] cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#9eb8a8]">
                    Scan or paste the Host&apos;s offer first to generate your Guest Answer QR &amp; code.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
