import * as THREE from 'three';
import { CameraPreset } from '../types/game';

const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();

export class CameraController {
  private camera: THREE.PerspectiveCamera;
  private preset: CameraPreset = CameraPreset.PERSPECTIVE;
  private currentTarget = new THREE.Vector3(0, 0, 0);
  private orbitYawOffset = 0;
  private orbitPitchOffset = 0;
  private zoomOffset = 0;
  private showcaseAngle = 0;
  private isTitleShowcase = true;

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
  }

  setTitleShowcase(enabled: boolean): void {
    this.isTitleShowcase = enabled;
  }

  setPreset(preset: CameraPreset): void {
    this.preset = preset;
    this.orbitYawOffset = 0;
    this.orbitPitchOffset = 0;
    this.zoomOffset = 0;
  }

  getPreset(): CameraPreset {
    return this.preset;
  }

  cyclePreset(): CameraPreset {
    const order = [
      CameraPreset.PERSPECTIVE,
      CameraPreset.AIMING,
      CameraPreset.ANGLED,
      CameraPreset.FOLLOW,
    ];
    const idx = order.indexOf(this.preset);
    const next = order[(idx + 1) % order.length];
    this.setPreset(next);
    return next;
  }

  resetCamera(): void {
    this.orbitYawOffset = 0;
    this.orbitPitchOffset = 0;
    this.zoomOffset = 0;
    this.preset = CameraPreset.PERSPECTIVE;
  }

  adjustOrbit(deltaYaw: number, deltaPitch: number): void {
    this.orbitYawOffset += deltaYaw;
    this.orbitPitchOffset = THREE.MathUtils.clamp(this.orbitPitchOffset + deltaPitch, -0.35, 0.55);
  }

  adjustZoom(delta: number): void {
    this.zoomOffset = THREE.MathUtils.clamp(this.zoomOffset + delta, -0.6, 1.2);
  }

  update(opts: {
    dt: number;
    cuePos: { x: number; z: number };
    aimAngle: number;
    ballsMoving: boolean;
  }): void {
    const { dt, cuePos, aimAngle, ballsMoving } = opts;

    if (this.isTitleShowcase) {
      this.showcaseAngle += dt * 0.16;
      const dist = 2.65;
      _desiredPos.set(
        Math.cos(this.showcaseAngle) * dist,
        1.28,
        Math.sin(this.showcaseAngle) * dist * 0.85,
      );
      _desiredTarget.set(0, 0.04, 0);
    } else if (this.preset === CameraPreset.AIMING && !ballsMoving) {
      const dist = 1.02 + this.zoomOffset * 0.35;
      const ang = aimAngle + this.orbitYawOffset;
      _desiredPos.set(
        cuePos.x - Math.cos(ang) * dist,
        0.42 + this.orbitPitchOffset * 0.5,
        cuePos.z - Math.sin(ang) * dist,
      );
      _desiredTarget.set(
        cuePos.x + Math.cos(ang) * 0.55,
        0.04,
        cuePos.z + Math.sin(ang) * 0.55,
      );
    } else if (this.preset === CameraPreset.ANGLED) {
      const baseAng = aimAngle + Math.PI * 0.18 + this.orbitYawOffset;
      const dist = 1.85 + this.zoomOffset * 0.5;
      _desiredPos.set(
        cuePos.x * 0.35 - Math.cos(baseAng) * dist,
        1.05 + this.orbitPitchOffset * 0.6,
        cuePos.z * 0.35 - Math.sin(baseAng) * dist,
      );
      _desiredTarget.set(0, 0.03, 0);
    } else if (this.preset === CameraPreset.FOLLOW && ballsMoving) {
      _desiredPos.set(0, 1.55 + this.zoomOffset * 0.4, 1.95);
      _desiredTarget.set(cuePos.x * 0.4, 0.03, cuePos.z * 0.4);
    } else {
      // Default Perspective 3D Broadcast Camera
      const yaw = Math.PI / 2 + this.orbitYawOffset;
      const dist = 2.45 + this.zoomOffset * 0.6;
      const elev = 1.72 + this.orbitPitchOffset * 0.7;
      _desiredPos.set(Math.cos(yaw) * dist, elev, Math.sin(yaw) * dist);
      _desiredTarget.set(0, 0.02, 0);
    }

    const lambda = 7.5;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _desiredPos.x, lambda, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _desiredPos.y, lambda, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _desiredPos.z, lambda, dt);

    this.currentTarget.x = THREE.MathUtils.damp(this.currentTarget.x, _desiredTarget.x, lambda, dt);
    this.currentTarget.y = THREE.MathUtils.damp(this.currentTarget.y, _desiredTarget.y, lambda, dt);
    this.currentTarget.z = THREE.MathUtils.damp(this.currentTarget.z, _desiredTarget.z, lambda, dt);

    this.camera.lookAt(this.currentTarget);
  }
}
