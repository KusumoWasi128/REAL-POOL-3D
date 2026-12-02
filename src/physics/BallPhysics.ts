import type RAPIER_NS from '@dimforge/rapier3d-compat';
import { BALL_RADIUS } from './TableConstants';

export interface BallBodyRecord {
  id: number;
  body: RAPIER_NS.RigidBody;
  collider: RAPIER_NS.Collider;
  pocketed: boolean;
  dropProgress: number; // 0..1 animation when falling into pocket
  pocketTargetX: number;
  pocketTargetZ: number;
  englishSpin: number; // residual side-spin (rad/s around Y) for cushion throw & curve
  followDrawSpin: number; // topspin (+) or backspin (-) differential
}

export class BallPhysics {
  static applyTableFrictionAndSpin(record: BallBodyRecord, dt: number): number {
    if (record.pocketed) return 0;

    const lv = record.body.linvel();
    const av = record.body.angvel();

    // Keep ball pinned to slate playing bed (prevents any vertical micro-bounce)
    const pos = record.body.translation();
    if (Math.abs(pos.y - BALL_RADIUS) > 0.0005 || Math.abs(lv.y) > 0.001) {
      record.body.setTranslation({ x: pos.x, y: BALL_RADIUS, z: pos.z }, true);
      record.body.setLinvel({ x: lv.x, y: 0, z: lv.z }, true);
    }

    const speed = Math.hypot(lv.x, lv.z);

    // Follow / Draw spin longitudinal force (cloth sliding friction converts topspin/backspin into acceleration/deceleration)
    if (Math.abs(record.followDrawSpin) > 0.05) {
      const dirLen = speed > 0.01 ? speed : 1;
      const nx = speed > 0.01 ? lv.x / dirLen : 0;
      const nz = speed > 0.01 ? lv.z / dirLen : 0;
      if (speed > 0.01) {
        const accel = record.followDrawSpin * 1.45 * dt;
        const nextVx = lv.x + nx * accel;
        const nextVz = lv.z + nz * accel;
        record.body.setLinvel({ x: nextVx, y: 0, z: nextVz }, true);
      }
      record.followDrawSpin *= Math.exp(-3.8 * dt);
      if (Math.abs(record.followDrawSpin) < 0.05) record.followDrawSpin = 0;
    }

    // Subtle masse/swerve from strong english
    if (Math.abs(record.englishSpin) > 0.1 && speed > 0.15) {
      const perpX = -lv.z / speed;
      const perpZ = lv.x / speed;
      const swerve = record.englishSpin * 0.035 * dt;
      const cur = record.body.linvel();
      record.body.setLinvel({ x: cur.x + perpX * swerve, y: 0, z: cur.z + perpZ * swerve }, true);
      record.englishSpin *= Math.exp(-1.5 * dt);
    }

    // Natural cloth rolling resistance (linear + gentle quadratic drag + crisp low-speed stop)
    const curLv = record.body.linvel();
    const curSpeed = Math.hypot(curLv.x, curLv.z);

    if (curSpeed < 0.022 && Math.abs(record.followDrawSpin) < 0.1) {
      record.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      record.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      record.englishSpin = 0;
      return 0;
    }

    // Rolling deceleration on tournament worsted cloth (~0.42 m/s^2 + viscous drag)
    const decel = 0.44 * dt;
    const damp = Math.exp(-0.34 * dt);
    const nextSpeed = Math.max(0, curSpeed * damp - decel);
    const scale = curSpeed > 0 ? nextSpeed / curSpeed : 0;
    const vx = curLv.x * scale;
    const vz = curLv.z * scale;
    record.body.setLinvel({ x: vx, y: 0, z: vz }, true);

    // Sync pure rolling angular velocity (omega = v / R around perpendicular horizontal axis) + Y english spin
    const rollWx = vz / BALL_RADIUS;
    const rollWz = -vx / BALL_RADIUS;
    const wy = av.y * Math.exp(-1.8 * dt) + record.englishSpin * 0.05;
    record.body.setAngvel({ x: rollWx, y: wy, z: rollWz }, true);

    return nextSpeed;
  }
}
