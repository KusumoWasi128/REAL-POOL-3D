export interface SignalingPayload {
  v: 1;
  type: 'offer' | 'answer';
  sdp: string;
  hostName?: string;
  variant?: '8ball' | '9ball';
}

export class ManualSignaling {
  static encode(payload: SignalingPayload): string {
    const json = JSON.stringify(payload);
    // UTF-8 safe base64 encoding
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return 'RP3D:' + btoa(bin);
  }

  static decode(raw: string): { ok: true; payload: SignalingPayload } | { ok: false; error: string } {
    const trimmed = raw.trim();
    if (!trimmed.startsWith('RP3D:')) {
      return { ok: false, error: 'Code must begin with RP3D:' };
    }
    try {
      const b64 = trimmed.slice(5);
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      const json = new TextDecoder().decode(bytes);
      const parsed = JSON.parse(json) as Partial<SignalingPayload>;
      if (parsed.v !== 1 || (parsed.type !== 'offer' && parsed.type !== 'answer') || typeof parsed.sdp !== 'string') {
        return { ok: false, error: 'Invalid signaling payload structure.' };
      }
      return { ok: true, payload: parsed as SignalingPayload };
    } catch {
      return { ok: false, error: 'Corrupted or incomplete connection code.' };
    }
  }
}
