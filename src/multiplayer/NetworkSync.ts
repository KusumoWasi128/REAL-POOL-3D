import { BallSnapshot, GameHUDState, ShotInput } from '../types/game';

export type NetworkPacket =
  | { kind: 'match_start'; variant: '8ball' | '9ball'; hostName: string; guestName: string; snapshots: BallSnapshot[]; hud: GameHUDState }
  | { kind: 'snapshot'; snapshots: BallSnapshot[]; hud: GameHUDState }
  | { kind: 'cue_aim'; aimAngle: number; power: number; spinX: number; spinY: number }
  | { kind: 'cue_place'; x: number; z: number }
  | { kind: 'shot_input'; input: ShotInput }
  | { kind: 'ping'; ts: number }
  | { kind: 'pong'; ts: number }
  | { kind: 'room_closed'; reason: string };

export const MAX_NETWORK_MESSAGE_BYTES = 32 * 1024;

export function validateIncomingPacket(raw: string): NetworkPacket | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_NETWORK_MESSAGE_BYTES) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<NetworkPacket>;
    if (!parsed || typeof parsed.kind !== 'string') return null;

    switch (parsed.kind) {
      case 'shot_input': {
        const inp = (parsed as { input?: Partial<ShotInput> }).input;
        if (
          !inp ||
          typeof inp.aimAngle !== 'number' ||
          !Number.isFinite(inp.aimAngle) ||
          typeof inp.power !== 'number' ||
          inp.power < 0.01 ||
          inp.power > 1.05 ||
          typeof inp.spinX !== 'number' ||
          Math.abs(inp.spinX) > 1.5 ||
          typeof inp.spinY !== 'number' ||
          Math.abs(inp.spinY) > 1.5
        ) {
          return null;
        }
        return parsed as NetworkPacket;
      }
      case 'cue_aim': {
        const p = parsed as { aimAngle?: unknown; power?: unknown; spinX?: unknown; spinY?: unknown };
        if (
          typeof p.aimAngle !== 'number' ||
          typeof p.power !== 'number' ||
          typeof p.spinX !== 'number' ||
          typeof p.spinY !== 'number'
        ) {
          return null;
        }
        return parsed as NetworkPacket;
      }
      case 'cue_place': {
        const p = parsed as { x?: unknown; z?: unknown };
        if (typeof p.x !== 'number' || typeof p.z !== 'number') return null;
        return parsed as NetworkPacket;
      }
      case 'match_start':
      case 'snapshot':
      case 'ping':
      case 'pong':
      case 'room_closed':
        return parsed as NetworkPacket;
      default:
        return null;
    }
  } catch {
    return null;
  }
}
