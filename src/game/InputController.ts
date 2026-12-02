import * as THREE from 'three';
import { BALL_RADIUS } from '../physics/TableConstants';
import { CameraPreset } from '../types/game';
import { CameraController } from './CameraController';

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _tablePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BALL_RADIUS);
const _hitPt = new THREE.Vector3();
const _cueProj = new THREE.Vector3();

export interface InputCallbacks {
  canInteract: () => boolean;
  isBallInHand: () => boolean;
  getCuePos: () => { x: number; z: number };
  getAimAngle: () => number;
  setAimAngle: (angle: number) => void;
  onPlaceCueBall: (x: number, z: number) => void;
  onQuickPowerChange?: (delta: number) => void;
  onShootKey?: () => void;
  onCycleCamera?: () => void;
  onResetCamera?: () => void;
  onPauseKey?: () => void;
}

export class InputController {
  private dom: HTMLElement;
  private camera: THREE.PerspectiveCamera;
  private cameraCtrl: CameraController;
  private callbacks: InputCallbacks;

  private activePointers = new Map<number, { x: number; y: number }>();
  private draggingMode: 'none' | 'aim' | 'ball' | 'orbit' | 'pinch' = 'none';
  private lastX = 0;
  private lastY = 0;
  private totalDragDist = 0;
  private lastPinchDist = 0;
  private sensitivity = 1.0;
  private fineAimHeld = false;
  private heldKeys = new Set<string>();

  constructor(
    dom: HTMLElement,
    camera: THREE.PerspectiveCamera,
    cameraCtrl: CameraController,
    callbacks: InputCallbacks,
  ) {
    this.dom = dom;
    this.camera = camera;
    this.cameraCtrl = cameraCtrl;
    this.callbacks = callbacks;
    this.bindEvents();
  }

  setSensitivity(sens: number): void {
    this.sensitivity = sens;
  }

  private getTablePoint(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.dom.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_ndc, this.camera);
    return _raycaster.ray.intersectPlane(_tablePlane, _hitPt);
  }

  private onPointerDown = (e: PointerEvent) => {
    this.dom.setPointerCapture?.(e.pointerId);
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      this.draggingMode = 'pinch';
      return;
    }

    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.totalDragDist = 0;

    if (!this.callbacks.canInteract()) {
      this.draggingMode = 'orbit';
      return;
    }

    // Right-click or two-finger orbits camera
    if (e.button === 2) {
      this.draggingMode = 'orbit';
      return;
    }

    const pt = this.getTablePoint(e.clientX, e.clientY);
    if (pt && this.callbacks.isBallInHand()) {
      const cue = this.callbacks.getCuePos();
      const d = Math.hypot(pt.x - cue.x, pt.z - cue.z);
      if (d < 0.22) {
        this.draggingMode = 'ball';
        return;
      }
    }

    // Enter smooth drag-aim mode without snapping the cue angle abruptly on touch
    this.draggingMode = 'aim';
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.activePointers.has(e.pointerId)) return;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.draggingMode === 'pinch' && this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const delta = (this.lastPinchDist - dist) * 0.005;
      this.cameraCtrl.adjustZoom(delta);
      this.lastPinchDist = dist;
      return;
    }

    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.totalDragDist += Math.hypot(dx, dy);

    if (this.draggingMode === 'orbit') {
      this.cameraCtrl.adjustOrbit(dx * 0.005, dy * 0.004);
      return;
    }

    if (this.draggingMode === 'ball' && this.callbacks.isBallInHand()) {
      const pt = this.getTablePoint(e.clientX, e.clientY);
      if (pt) this.callbacks.onPlaceCueBall(pt.x, pt.z);
      return;
    }

    if (this.draggingMode === 'aim' && this.callbacks.canInteract()) {
      const fineMult = this.fineAimHeld ? 0.22 : 1.0;
      const preset = this.cameraCtrl.getPreset();

      if (preset === CameraPreset.AIMING) {
        // In behind-the-cue aiming camera, horizontal drag gently rotates aim without raycast feedback loops
        const dAngle = THREE.MathUtils.clamp(
          dx * 0.0022 * this.sensitivity * fineMult,
          -0.055,
          0.055,
        );
        this.callbacks.setAimAngle(this.callbacks.getAimAngle() + dAngle);
        return;
      }

      // Tangential angular drag around projected cue ball position:
      // smooth, zero jumps near the cue ball, finer control further from cue ball.
      const rect = this.dom.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const cue = this.callbacks.getCuePos();
      _cueProj.set(cue.x, BALL_RADIUS, cue.z).project(this.camera);
      const cuePxX = rect.left + (_cueProj.x * 0.5 + 0.5) * rect.width;
      const cuePxY = rect.top + (-_cueProj.y * 0.5 + 0.5) * rect.height;

      const rx = e.clientX - cuePxX;
      const ry = e.clientY - cuePxY;
      const dist = Math.hypot(rx, ry);

      const unitTangential = dist > 28 ? (rx * dy - ry * dx) / dist : dx;
      const effRadius = Math.max(220, dist);
      const dAngle = THREE.MathUtils.clamp(
        (unitTangential / effRadius) * 0.72 * this.sensitivity * fineMult,
        -0.05,
        0.05,
      );

      this.callbacks.setAimAngle(this.callbacks.getAimAngle() + dAngle);
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    const wasAim = this.draggingMode === 'aim';
    const isTap = this.totalDragDist < 6;
    this.activePointers.delete(e.pointerId);

    if (
      wasAim &&
      isTap &&
      this.activePointers.size === 0 &&
      !this.fineAimHeld &&
      this.cameraCtrl.getPreset() !== CameraPreset.AIMING &&
      this.callbacks.canInteract()
    ) {
      const pt = this.getTablePoint(e.clientX, e.clientY);
      if (pt) {
        const cue = this.callbacks.getCuePos();
        const dist = Math.hypot(pt.x - cue.x, pt.z - cue.z);
        if (dist > 0.12) {
          this.callbacks.setAimAngle(Math.atan2(pt.z - cue.z, pt.x - cue.x));
        }
      }
    }

    if (this.activePointers.size === 0) {
      this.draggingMode = 'none';
    }
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.cameraCtrl.adjustZoom(e.deltaY * 0.0012);
  };

  private onContextMenu = (e: MouseEvent) => e.preventDefault();

  private onKeyDown = (e: KeyboardEvent) => {
    // Do not intercept typing inside inputs
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.heldKeys.add(e.code);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.fineAimHeld = true;

    if (e.repeat) return;
    if (e.code === 'Space') {
      e.preventDefault();
      this.callbacks.onShootKey?.();
    } else if (e.code === 'KeyC') {
      this.callbacks.onCycleCamera?.();
    } else if (e.code === 'KeyR') {
      this.callbacks.onResetCamera?.();
    } else if (e.code === 'Escape') {
      this.callbacks.onPauseKey?.();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.fineAimHeld = false;
  };

  private onWindowBlur = () => {
    this.heldKeys.clear();
    this.fineAimHeld = false;
    this.activePointers.clear();
    this.draggingMode = 'none';
  };

  processHeldKeys(dt: number): void {
    if (!this.callbacks.canInteract()) return;
    const fine = this.fineAimHeld ? 0.22 : 1.0;
    if (this.heldKeys.has('ArrowLeft') || this.heldKeys.has('KeyA')) {
      this.callbacks.setAimAngle(this.callbacks.getAimAngle() - 0.85 * fine * dt);
    }
    if (this.heldKeys.has('ArrowRight') || this.heldKeys.has('KeyD')) {
      this.callbacks.setAimAngle(this.callbacks.getAimAngle() + 0.85 * fine * dt);
    }
    if (this.heldKeys.has('ArrowUp') || this.heldKeys.has('KeyW')) {
      this.callbacks.onQuickPowerChange?.(0.55 * dt);
    }
    if (this.heldKeys.has('ArrowDown') || this.heldKeys.has('KeyS')) {
      this.callbacks.onQuickPowerChange?.(-0.55 * dt);
    }
  }

  private bindEvents(): void {
    this.dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    this.dom.addEventListener('wheel', this.onWheel, { passive: false });
    this.dom.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
  }

  dispose(): void {
    this.dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.dom.removeEventListener('wheel', this.onWheel);
    this.dom.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
  }
}
