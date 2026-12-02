import { ManualSignaling } from './ManualSignaling';
import { MAX_NETWORK_MESSAGE_BYTES, NetworkPacket, validateIncomingPacket } from './NetworkSync';

export type ConnectionRole = 'host' | 'guest';
export type ConnectionStatus = 'idle' | 'gathering' | 'waiting_answer' | 'connecting' | 'connected' | 'disconnected' | 'failed';

export interface FeasibilityDiagnostic {
  webrtcSupported: boolean;
  hostCandidatesCount: number;
  mdnsOnlyCandidates: boolean;
  ipv4CandidatesFound: string[];
  summary: string;
}

export class WebRTCManager {
  private pc: RTCPeerConnection | null = null;
  private channel: RTCDataChannel | null = null;
  private role: ConnectionRole = 'host';
  private status: ConnectionStatus = 'idle';
  private pingTimer: number | null = null;
  private lastPongAt = 0;

  private onStatusChange?: (status: ConnectionStatus, detail?: string) => void;
  private onPacket?: (packet: NetworkPacket) => void;

  setCallbacks(
    onStatusChange: (status: ConnectionStatus, detail?: string) => void,
    onPacket: (packet: NetworkPacket) => void,
  ): void {
    this.onStatusChange = onStatusChange;
    this.onPacket = onPacket;
  }

  getStatus(): ConnectionStatus {
    return this.status;
  }

  getRole(): ConnectionRole {
    return this.role;
  }

  private setStatus(next: ConnectionStatus, detail?: string): void {
    this.status = next;
    this.onStatusChange?.(next, detail);
  }

  /**
   * Runs a real local-only ICE host candidate probe (iceServers: [])
   * to test whether this browser exposes raw local IPv4 candidates or mDNS (.local) obfuscated candidates.
   */
  async runLocalFeasibilityCheck(): Promise<FeasibilityDiagnostic> {
    if (typeof RTCPeerConnection === 'undefined') {
      return {
        webrtcSupported: false,
        hostCandidatesCount: 0,
        mdnsOnlyCandidates: false,
        ipv4CandidatesFound: [],
        summary: 'WebRTC is not supported in this browser. Use Local Pass-and-Play mode instead.',
      };
    }

    const pc = new RTCPeerConnection({ iceServers: [] });
    pc.createDataChannel('probe');
    const candidates: string[] = [];

    pc.onicecandidate = (ev) => {
      if (ev.candidate?.candidate) {
        candidates.push(ev.candidate.candidate);
      }
    };

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await new Promise<void>((resolve) => {
        const timeout = window.setTimeout(resolve, 1800);
        pc.onicegatheringstatechange = () => {
          if (pc.iceGatheringState === 'complete') {
            window.clearTimeout(timeout);
            resolve();
          }
        };
      });
    } finally {
      pc.close();
    }

    const ipv4Regex = /(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})/;
    const ipv4CandidatesFound: string[] = [];
    let mdnsCount = 0;

    for (const c of candidates) {
      if (c.includes('.local')) mdnsCount++;
      const m = c.match(ipv4Regex);
      if (m && m[1] !== '0.0.0.0') {
        ipv4CandidatesFound.push(m[1]);
      }
    }

    const mdnsOnlyCandidates = candidates.length > 0 && ipv4CandidatesFound.length === 0 && mdnsCount > 0;
    let summary = '';
    if (ipv4CandidatesFound.length > 0) {
      summary = `Direct local IPv4 host candidates available (${ipv4CandidatesFound.join(', ')}). Offline Wi-Fi P2P is supported on this browser.`;
    } else if (mdnsOnlyCandidates) {
      summary = 'Browser masks local IP using mDNS (.local) candidates. Direct P2P works on LANs with multicast mDNS enabled, but some Android hotspots block mDNS—if handshake times out, use Local Multiplayer fallback.';
    } else {
      summary = 'No local host ICE candidates gathered. Offline P2P may be restricted on this network; Local Pass-and-Play is ready as fallback.';
    }

    return {
      webrtcSupported: true,
      hostCandidatesCount: candidates.length,
      mdnsOnlyCandidates,
      ipv4CandidatesFound,
      summary,
    };
  }

  async createHostRoom(hostName: string, variant: '8ball' | '9ball'): Promise<string> {
    this.close('Restarting room');
    this.role = 'host';
    this.setStatus('gathering', 'Gathering local Wi-Fi network candidates...');

    this.pc = new RTCPeerConnection({ iceServers: [] });
    this.channel = this.pc.createDataChannel('real-pool-3d', { ordered: true });
    this.wireDataChannel(this.channel);
    this.wirePeerEvents();

    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);
    await this.waitForIceComplete(this.pc, 3200);

    const localSdp = this.pc.localDescription?.sdp ?? offer.sdp ?? '';
    this.setStatus('waiting_answer', 'Share Offer QR/Code with Guest, then scan Guest Answer.');
    return ManualSignaling.encode({
      v: 1,
      type: 'offer',
      sdp: localSdp,
      hostName,
      variant,
    });
  }

  async acceptGuestAnswer(answerCode: string): Promise<{ ok: boolean; error?: string }> {
    if (!this.pc || this.role !== 'host') {
      return { ok: false, error: 'Host room is not active.' };
    }
    const decoded = ManualSignaling.decode(answerCode);
    if (!decoded.ok) return { ok: false, error: decoded.error };
    if (decoded.payload.type !== 'answer') {
      return { ok: false, error: 'Expected an Answer code from Guest.' };
    }
    try {
      this.setStatus('connecting', 'Establishing local peer connection...');
      await this.pc.setRemoteDescription({ type: 'answer', sdp: decoded.payload.sdp });
      return { ok: true };
    } catch (err) {
      this.setStatus('failed', 'Failed to apply Guest Answer.');
      return { ok: false, error: (err as Error)?.message || 'Invalid Answer SDP.' };
    }
  }

  async joinHostOffer(offerCode: string): Promise<{ ok: true; answerCode: string; hostName: string; variant: '8ball' | '9ball' } | { ok: false; error: string }> {
    const decoded = ManualSignaling.decode(offerCode);
    if (!decoded.ok) return { ok: false, error: decoded.error };
    if (decoded.payload.type !== 'offer') {
      return { ok: false, error: 'Expected an Offer code from Host.' };
    }

    this.close('Joining room');
    this.role = 'guest';
    this.setStatus('gathering', 'Generating Guest Answer for Host...');

    this.pc = new RTCPeerConnection({ iceServers: [] });
    this.wirePeerEvents();
    this.pc.ondatachannel = (ev) => {
      this.channel = ev.channel;
      this.wireDataChannel(this.channel);
    };

    try {
      await this.pc.setRemoteDescription({ type: 'offer', sdp: decoded.payload.sdp });
      const answer = await this.pc.createAnswer();
      await this.pc.setLocalDescription(answer);
      await this.waitForIceComplete(this.pc, 3200);

      const localSdp = this.pc.localDescription?.sdp ?? answer.sdp ?? '';
      this.setStatus('connecting', 'Send Answer QR/Code back to Host.');
      return {
        ok: true,
        answerCode: ManualSignaling.encode({
          v: 1,
          type: 'answer',
          sdp: localSdp,
        }),
        hostName: decoded.payload.hostName || 'Host',
        variant: decoded.payload.variant || '8ball',
      };
    } catch (err) {
      this.setStatus('failed', 'Failed to process Host Offer.');
      return { ok: false, error: (err as Error)?.message || 'Invalid Offer SDP.' };
    }
  }

  send(packet: NetworkPacket): boolean {
    if (!this.channel || this.channel.readyState !== 'open') return false;
    const raw = JSON.stringify(packet);
    if (raw.length > MAX_NETWORK_MESSAGE_BYTES) return false;
    try {
      this.channel.send(raw);
      return true;
    } catch {
      return false;
    }
  }

  close(reason = 'Room closed'): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.channel && this.channel.readyState === 'open') {
      try {
        this.channel.send(JSON.stringify({ kind: 'room_closed', reason } satisfies NetworkPacket));
      } catch {
        // ignore
      }
    }
    this.channel?.close();
    this.pc?.close();
    this.channel = null;
    this.pc = null;
    if (this.status !== 'idle') {
      this.setStatus('idle');
    }
  }

  private wireDataChannel(ch: RTCDataChannel): void {
    ch.onopen = () => {
      this.lastPongAt = Date.now();
      this.setStatus('connected', 'Connected over local Wi-Fi P2P');
      this.startHeartbeat();
    };
    ch.onclose = () => {
      this.setStatus('disconnected', 'Peer DataChannel closed.');
    };
    ch.onerror = () => {
      this.setStatus('failed', 'DataChannel error occurred.');
    };
    ch.onmessage = (ev) => {
      if (typeof ev.data !== 'string') return;
      const pkt = validateIncomingPacket(ev.data);
      if (!pkt) return; // Silently drop malformed/oversized messages
      if (pkt.kind === 'ping') {
        this.send({ kind: 'pong', ts: pkt.ts });
        return;
      }
      if (pkt.kind === 'pong') {
        this.lastPongAt = Date.now();
        return;
      }
      if (pkt.kind === 'room_closed') {
        this.setStatus('disconnected', pkt.reason);
        return;
      }
      this.onPacket?.(pkt);
    };
  }

  private wirePeerEvents(): void {
    if (!this.pc) return;
    this.pc.onconnectionstatechange = () => {
      const state = this.pc?.connectionState;
      if (state === 'failed') {
        this.setStatus('failed', 'ICE connection failed (local mDNS/AP isolation may block direct P2P).');
      } else if (state === 'disconnected') {
        this.setStatus('disconnected', 'Peer temporarily disconnected.');
      }
    };
  }

  private startHeartbeat(): void {
    if (this.pingTimer !== null) window.clearInterval(this.pingTimer);
    this.pingTimer = window.setInterval(() => {
      if (this.status !== 'connected') return;
      this.send({ kind: 'ping', ts: Date.now() });
      if (Date.now() - this.lastPongAt > 11000) {
        this.setStatus('disconnected', 'Connection timed out.');
      }
    }, 3000);
  }

  private waitForIceComplete(pc: RTCPeerConnection, timeoutMs: number): Promise<void> {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((resolve) => {
      const t = window.setTimeout(resolve, timeoutMs);
      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState === 'complete') {
          window.clearTimeout(t);
          resolve();
        }
      };
    });
  }
}

export const webRTCManager = new WebRTCManager();
