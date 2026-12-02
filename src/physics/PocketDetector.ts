import { BALL_RADIUS, POCKETS, PocketDef } from './TableConstants';

export interface PocketedEvent {
  ballId: number;
  pocket: PocketDef;
}

export class PocketDetector {
  detectPocket(x: number, y: number, z: number): PocketDef | null {
    // If ball dropped below bed plane or entered pocket capture radius
    for (let i = 0; i < POCKETS.length; i++) {
      const p = POCKETS[i];
      const dx = x - p.x;
      const dz = z - p.z;
      const distSq = dx * dx + dz * dz;
      // Slightly generous capture when ball center crosses pocket lip
      const captureR = p.radius - BALL_RADIUS * 0.22;
      if (distSq <= captureR * captureR) {
        return p;
      }
    }
    if (y < -0.025) {
      // Fallback nearest pocket if ball fell past edge
      let nearest = POCKETS[0];
      let best = Infinity;
      for (const p of POCKETS) {
        const d = (x - p.x) ** 2 + (z - p.z) ** 2;
        if (d < best) {
          best = d;
          nearest = p;
        }
      }
      return nearest;
    }
    return null;
  }
}
