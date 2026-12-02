import RAPIER from '@dimforge/rapier3d-compat';
import { BallSnapshot } from '../types/game';
import { BallBodyRecord, BallPhysics } from './BallPhysics';
import { CollisionManager, ShotCollisionReport } from './CollisionManager';
import { PocketDetector, PocketedEvent } from './PocketDetector';
import {
  BALL_MASS,
  BALL_RADIUS,
  POCKETS,
  TABLE_HALF_L,
  TABLE_HALF_W,
} from './TableConstants';

const FIXED_DT = 1 / 120;
const MAX_SUBSTEPS_PER_FRAME = 8;

export interface PhysicsCallbacks {
  onBallHit?: (intensity: number) => void;
  onCushionHit?: (intensity: number) => void;
  onPocketed?: (event: PocketedEvent) => void;
}

export class PhysicsWorld {
  private initialized = false;
  private world!: RAPIER.World;
  private eventQueue!: RAPIER.EventQueue;
  private balls = new Map<number, BallBodyRecord>();
  private collisionManager = new CollisionManager();
  private pocketDetector = new PocketDetector();
  private accumulator = 0;
  private callbacks: PhysicsCallbacks = {};
  private shotPocketedQueue: PocketedEvent[] = [];

  async init(): Promise<void> {
    if (this.initialized) return;
    await RAPIER.init();
    this.initialized = true;
    this.createWorld();
  }

  setCallbacks(callbacks: PhysicsCallbacks): void {
    this.callbacks = callbacks;
  }

  private createWorld(): void {
    this.world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    this.eventQueue = new RAPIER.EventQueue(true);
    this.collisionManager.clearRegistrations();
    this.buildTableColliders();
  }

  private buildTableColliders(): void {
    // Slate floor plane (thick cuboid just below y=0)
    const bedBody = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.05, 0));
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(TABLE_HALF_L + 0.25, 0.05, TABLE_HALF_W + 0.25)
        .setFriction(0.0)
        .setRestitution(0.2),
      bedBody,
    );

    const cushionRestitution = 0.84;
    const cushionFriction = 0.06;
    const cH = 0.032; // half-height
    const cY = BALL_RADIUS;

    const addCushionBox = (x: number, z: number, hx: number, hz: number, rotY = 0) => {
      const q = new RAPIER.Quaternion(0, Math.sin(rotY / 2), 0, Math.cos(rotY / 2));
      const body = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed().setTranslation(x, cY, z).setRotation(q),
      );
      const col = this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(hx, cH, hz)
          .setRestitution(cushionRestitution)
          .setFriction(cushionFriction)
          .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS),
        body,
      );
      this.collisionManager.registerCushionCollider(col.handle);
    };

    // Cushion thickness
    const railThick = 0.06;
    const cornerGap = 0.072; // corner pocket mouth clearance along rail
    const sideGap = 0.066;   // side pocket mouth clearance

    // Top (-Z) & Bottom (+Z) long cushions split into Left and Right segments around side pocket
    const longSegLen = (TABLE_HALF_L - cornerGap - sideGap) / 2; // half-length of each half-rail
    const longCenterLeft = -sideGap - longSegLen;
    const longCenterRight = sideGap + longSegLen;
    const zTop = -TABLE_HALF_W - railThick;
    const zBot = TABLE_HALF_W + railThick;

    addCushionBox(longCenterLeft, zTop, longSegLen, railThick);
    addCushionBox(longCenterRight, zTop, longSegLen, railThick);
    addCushionBox(longCenterLeft, zBot, longSegLen, railThick);
    addCushionBox(longCenterRight, zBot, longSegLen, railThick);

    // Left (-X) & Right (+X) short cushions
    const shortSegHalf = TABLE_HALF_W - cornerGap;
    const xLeft = -TABLE_HALF_L - railThick;
    const xRight = TABLE_HALF_L + railThick;

    addCushionBox(xLeft, 0, railThick, shortSegHalf);
    addCushionBox(xRight, 0, railThick, shortSegHalf);

    // Angled pocket jaws so cut shots rattle naturally or drop cleanly
    const jawLen = 0.036;
    const jawThick = 0.012;
    const addJaw = (x: number, z: number, angle: number) => {
      addCushionBox(x, z, jawLen, jawThick, angle);
    };

    // Side pocket jaws (top & bottom)
    addJaw(-sideGap - 0.012, -TABLE_HALF_W - 0.025, 0.95);
    addJaw(sideGap + 0.012, -TABLE_HALF_W - 0.025, -0.95);
    addJaw(-sideGap - 0.012, TABLE_HALF_W + 0.025, -0.95);
    addJaw(sideGap + 0.012, TABLE_HALF_W + 0.025, 0.95);

    // Corner pocket jaws (angled ~45 deg out)
    const cx = TABLE_HALF_L;
    const cz = TABLE_HALF_W;
    // Top-Left corner
    addJaw(-cx + cornerGap - 0.01, -cz - 0.022, -0.62);
    addJaw(-cx - 0.022, -cz + cornerGap - 0.01, 0.62);
    // Top-Right corner
    addJaw(cx - cornerGap + 0.01, -cz - 0.022, 0.62);
    addJaw(cx + 0.022, -cz + cornerGap - 0.01, -0.62);
    // Bottom-Left corner
    addJaw(-cx + cornerGap - 0.01, cz + 0.022, 0.62);
    addJaw(-cx - 0.022, cz - cornerGap + 0.01, -0.62);
    // Bottom-Right corner
    addJaw(cx - cornerGap + 0.01, cz + 0.022, -0.62);
    addJaw(cx + 0.022, cz - cornerGap + 0.01, 0.62);

    // Outer safety perimeter behind pocket mouths so no ball ever leaves the table area
    const outerThick = 0.08;
    addCushionBox(0, -TABLE_HALF_W - 0.14 - outerThick, TABLE_HALF_L + 0.25, outerThick);
    addCushionBox(0, TABLE_HALF_W + 0.14 + outerThick, TABLE_HALF_L + 0.25, outerThick);
    addCushionBox(-TABLE_HALF_L - 0.14 - outerThick, 0, outerThick, TABLE_HALF_W + 0.25);
    addCushionBox(TABLE_HALF_L + 0.14 + outerThick, 0, outerThick, TABLE_HALF_W + 0.25);
  }

  spawnBalls(layout: Array<{ id: number; x: number; z: number }>): void {
    // Remove existing ball bodies
    this.balls.forEach((rec) => {
      if (this.world.getRigidBody(rec.body.handle)) {
        this.world.removeRigidBody(rec.body);
      }
    });
    this.balls.clear();
    this.collisionManager.clearRegistrations();
    // Re-register cushions by recreating world cleanly so handles never collide/leak
    this.createWorld();

    for (const item of layout) {
      const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(item.x, BALL_RADIUS, item.z)
        .setCcdEnabled(true)
        .setLinearDamping(0.05)
        .setAngularDamping(0.05)
        .lockTranslations(); // temp? No, unlock, we want free X/Z!
      bodyDesc.enabledTranslations(true, false, true);

      const body = this.world.createRigidBody(bodyDesc);
      const colliderDesc = RAPIER.ColliderDesc.ball(BALL_RADIUS)
        .setMass(BALL_MASS)
        .setRestitution(0.94) // crisp phenolic resin bounce
        .setFriction(0.04)
        .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);

      const collider = this.world.createCollider(colliderDesc, body);
      this.collisionManager.registerBallCollider(collider.handle, item.id);

      this.balls.set(item.id, {
        id: item.id,
        body,
        collider,
        pocketed: false,
        dropProgress: 0,
        pocketTargetX: 0,
        pocketTargetZ: 0,
        englishSpin: 0,
        followDrawSpin: 0,
      });
    }
  }

  resetShotTracking(): void {
    this.collisionManager.resetShotReport();
    this.shotPocketedQueue = [];
  }

  getShotReport(): ShotCollisionReport {
    return this.collisionManager.getShotReport();
  }

  getShotPocketedEvents(): PocketedEvent[] {
    return [...this.shotPocketedQueue];
  }

  applyCueStrike(
    aimAngle: number,
    speed: number,
    spinX: number,
    spinY: number,
  ): void {
    const cue = this.balls.get(0);
    if (!cue || cue.pocketed) return;

    this.resetShotTracking();
    const vx = Math.cos(aimAngle) * speed;
    const vz = Math.sin(aimAngle) * speed;

    // Slight squirt/deflection from heavy side english (authentic physics nuance)
    const squirtAngle = -spinX * 0.018 * (speed / 7.5);
    const cosS = Math.cos(squirtAngle);
    const sinS = Math.sin(squirtAngle);
    const fx = vx * cosS - vz * sinS;
    const fz = vx * sinS + vz * cosS;

    cue.body.setLinvel({ x: fx, y: 0, z: fz }, true);
    cue.englishSpin = spinX * speed * 2.4;
    cue.followDrawSpin = spinY * speed * 1.15;
    cue.body.wakeUp();
  }

  placeCueBall(x: number, z: number): void {
    const cue = this.balls.get(0);
    if (!cue) return;
    cue.pocketed = false;
    cue.dropProgress = 0;
    cue.collider.setSensor(false);
    cue.body.setEnabled(true);
    cue.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    cue.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    cue.englishSpin = 0;
    cue.followDrawSpin = 0;
    cue.body.setTranslation({ x, y: BALL_RADIUS, z }, true);
  }

  isValidCuePlacement(x: number, z: number, behindHeadString = false): boolean {
    const margin = BALL_RADIUS + 0.004;
    if (x < -TABLE_HALF_L + margin || x > TABLE_HALF_L - margin) return false;
    if (z < -TABLE_HALF_W + margin || z > TABLE_HALF_W - margin) return false;
    if (behindHeadString && x > -0.635) return false;

    for (const [id, rec] of this.balls) {
      if (id === 0 || rec.pocketed) continue;
      const p = rec.body.translation();
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < BALL_RADIUS * 2 + 0.004) return false;
    }
    return true;
  }

  step(frameDt: number): { maxSpeed: number; anyMoving: boolean } {
    const clampedDt = Math.min(frameDt, 0.05);
    this.accumulator += clampedDt;
    let steps = 0;
    let maxSpeed = 0;

    while (this.accumulator >= FIXED_DT && steps < MAX_SUBSTEPS_PER_FRAME) {
      this.world.step(this.eventQueue);

      // Process collision events
      this.eventQueue.drainCollisionEvents((h1, h2, started) => {
        if (!started) return;
        const c1 = this.world.getCollider(h1);
        const c2 = this.world.getCollider(h2);
        const b1 = c1?.parent();
        const b2 = c2?.parent();
        const v1 = b1 ? b1.linvel() : { x: 0, y: 0, z: 0 };
        const v2 = b2 ? b2.linvel() : { x: 0, y: 0, z: 0 };
        const relSpeed = Math.hypot(v1.x - v2.x, v1.z - v2.z);

        this.collisionManager.processContact(
          h1,
          h2,
          relSpeed,
          this.callbacks.onBallHit,
          this.callbacks.onCushionHit,
        );
      });

      // Check pockets & apply cloth friction
      for (const rec of this.balls.values()) {
        if (rec.pocketed) {
          if (rec.dropProgress < 1) {
            rec.dropProgress = Math.min(1, rec.dropProgress + FIXED_DT * 3.8);
          }
          continue;
        }
        const pos = rec.body.translation();
        const pocket = this.pocketDetector.detectPocket(pos.x, pos.y, pos.z);
        if (pocket) {
          rec.pocketed = true;
          rec.dropProgress = 0;
          rec.pocketTargetX = pocket.x;
          rec.pocketTargetZ = pocket.z;
          rec.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
          rec.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
          rec.collider.setSensor(true);
          rec.body.setEnabled(false);
          const ev: PocketedEvent = { ballId: rec.id, pocket };
          this.shotPocketedQueue.push(ev);
          this.callbacks.onPocketed?.(ev);
          continue;
        }

        const sp = BallPhysics.applyTableFrictionAndSpin(rec, FIXED_DT);
        if (sp > maxSpeed) maxSpeed = sp;
      }

      this.accumulator -= FIXED_DT;
      steps++;
    }

    // Recompute maxSpeed if no substeps ran
    let anyMoving = false;
    let dropping = false;
    for (const rec of this.balls.values()) {
      if (rec.pocketed) {
        if (rec.dropProgress < 1) dropping = true;
        continue;
      }
      const lv = rec.body.linvel();
      const s = Math.hypot(lv.x, lv.z);
      if (s > maxSpeed) maxSpeed = s;
      if (s > 0.005 || Math.abs(rec.followDrawSpin) > 0.05) anyMoving = true;
    }

    return { maxSpeed, anyMoving: anyMoving || dropping };
  }

  getSnapshots(): BallSnapshot[] {
    const out: BallSnapshot[] = [];
    for (const rec of this.balls.values()) {
      const p = rec.body.translation();
      const v = rec.body.linvel();
      const r = rec.body.rotation();
      const dropY = rec.pocketed
        ? BALL_RADIUS - rec.dropProgress * 0.14
        : BALL_RADIUS;
      const x = rec.pocketed
        ? p.x + (rec.pocketTargetX - p.x) * Math.min(1, rec.dropProgress * 2)
        : p.x;
      const z = rec.pocketed
        ? p.z + (rec.pocketTargetZ - p.z) * Math.min(1, rec.dropProgress * 2)
        : p.z;
      out.push({
        id: rec.id,
        x,
        y: dropY,
        z,
        vx: v.x,
        vy: 0,
        vz: v.z,
        qx: r.x,
        qy: r.y,
        qz: r.z,
        qw: r.w,
        pocketed: rec.pocketed,
      });
    }
    return out;
  }

  applySnapshots(snapshots: BallSnapshot[]): void {
    for (const snap of snapshots) {
      const rec = this.balls.get(snap.id);
      if (!rec) continue;
      rec.pocketed = snap.pocketed;
      if (snap.pocketed) {
        rec.dropProgress = 1;
        rec.body.setEnabled(false);
      } else {
        rec.dropProgress = 0;
        rec.body.setEnabled(true);
        rec.collider.setSensor(false);
        rec.body.setTranslation({ x: snap.x, y: BALL_RADIUS, z: snap.z }, true);
        rec.body.setLinvel({ x: snap.vx, y: 0, z: snap.vz }, true);
        rec.body.setRotation({ x: snap.qx, y: snap.qy, z: snap.qz, w: snap.qw }, true);
      }
    }
  }

  getPocketPositions() {
    return POCKETS;
  }

  getBall(id: number): { x: number; z: number; pocketed: boolean } | null {
    const rec = this.balls.get(id);
    if (!rec) return null;
    const p = rec.body.translation();
    return { x: p.x, z: p.z, pocketed: rec.pocketed };
  }

  getAllActiveBalls(): Array<{ id: number; x: number; z: number }> {
    const res: Array<{ id: number; x: number; z: number }> = [];
    for (const rec of this.balls.values()) {
      if (!rec.pocketed) {
        const p = rec.body.translation();
        res.push({ id: rec.id, x: p.x, z: p.z });
      }
    }
    return res;
  }

  dispose(): void {
    if (this.world) {
      this.world.free();
    }
    if (this.eventQueue) {
      this.eventQueue.free();
    }
    this.balls.clear();
    this.initialized = false;
  }
}
