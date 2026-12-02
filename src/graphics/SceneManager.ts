import * as THREE from 'three';
import { AimRayResult } from '../gameplay/ShotController';
import { BALL_RADIUS } from '../physics/TableConstants';
import { BallSnapshot, QualityPreset } from '../types/game';
import { detectSoftwareWebGL, setupStudioLighting, StudioRig } from './Lighting';
import { MaterialLibrary, VenueTheme } from './Materials';
import {
  createBallsGroup,
  createCueStickGroup,
  createPoolTableGroup,
  createRoomEnvironmentGroup,
} from './Models';

// Pre-allocated scratch math helpers (zero GC inside render loop)
const _dir = new THREE.Vector3();
const _targetPos = new THREE.Vector3();

export class SceneManager {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly isSoftwareGl: boolean;

  private mountEl: HTMLElement;
  private mats: MaterialLibrary;
  private lighting: StudioRig;
  private tableGroup: THREE.Group;
  private roomGroup: THREE.Group;
  private currentTheme: VenueTheme = 'lounge';
  private ballMeshes: Map<number, THREE.Mesh>;
  private cueObj: ReturnType<typeof createCueStickGroup>;

  // Aiming visual guides
  private aimLine: THREE.Line;
  private deflLine: THREE.Line;
  private cueDeflLine: THREE.Line;
  private ghostBall: THREE.Mesh;
  private ghostRing: THREE.Mesh;
  private objTipDot: THREE.Mesh;
  private cueTipDot: THREE.Mesh;
  private targetZoneRing: THREE.Mesh;
  private cueBallHighlight: THREE.Mesh;

  private resizeObserver: ResizeObserver;
  private cueStrikeAnim = 0; // > 0 during strike thrust

  constructor(mountEl: HTMLElement, initialQuality: QualityPreset) {
    this.mountEl = mountEl;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyQualityPixelRatio(initialQuality);

    const w = Math.max(1, mountEl.clientWidth);
    const h = Math.max(1, mountEl.clientHeight);
    this.renderer.setSize(w, h);
    mountEl.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.05, 36);
    this.camera.position.set(0, 1.9, 2.2);
    this.camera.lookAt(0, 0, 0);

    this.lighting = setupStudioLighting(this.scene, this.renderer, initialQuality, this.isSoftwareGl);
    this.mats = new MaterialLibrary(this.renderer.capabilities.getMaxAnisotropy());

    this.roomGroup = createRoomEnvironmentGroup(this.mats, this.currentTheme);
    this.scene.add(this.roomGroup);

    this.tableGroup = createPoolTableGroup(this.mats, this.currentTheme);
    this.scene.add(this.tableGroup);

    this.ballMeshes = createBallsGroup(this.mats);
    this.ballMeshes.forEach((m) => this.scene.add(m));

    this.cueObj = createCueStickGroup();
    this.scene.add(this.cueObj.group);

    // Primary aim line
    const aimGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, BALL_RADIUS, 0),
      new THREE.Vector3(1, BALL_RADIUS, 0),
    ]);
    this.aimLine = new THREE.Line(
      aimGeo,
      new THREE.LineBasicMaterial({ color: 0xfaf6e8, transparent: true, opacity: 0.85 }),
    );
    this.aimLine.visible = false;
    this.scene.add(this.aimLine);

    // Object ball post-impact line (gold)
    const deflGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, BALL_RADIUS, 0),
      new THREE.Vector3(0.4, BALL_RADIUS, 0),
    ]);
    this.deflLine = new THREE.Line(
      deflGeo,
      new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.94 }),
    );
    this.deflLine.visible = false;
    this.scene.add(this.deflLine);

    // Cue ball deflection / cushion rebound prediction line (cyan dashed)
    const cueDeflGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, BALL_RADIUS, 0),
      new THREE.Vector3(0.4, BALL_RADIUS, 0),
    ]);
    this.cueDeflLine = new THREE.Line(
      cueDeflGeo,
      new THREE.LineDashedMaterial({
        color: 0x38bdf8,
        dashSize: 0.042,
        gapSize: 0.024,
        transparent: true,
        opacity: 0.94,
      }),
    );
    this.cueDeflLine.visible = false;
    this.scene.add(this.cueDeflLine);

    // Ghost ball indicator
    this.ghostBall = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_RADIUS * 0.98, 20, 16),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.24,
        wireframe: false,
        depthWrite: false,
      }),
    );
    this.ghostBall.visible = false;
    this.scene.add(this.ghostBall);

    // Crisp cloth ring around ghost ball impact center
    this.ghostRing = new THREE.Mesh(
      new THREE.RingGeometry(BALL_RADIUS * 0.85, BALL_RADIUS * 1.06, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    this.ghostRing.rotation.x = -Math.PI / 2;
    this.ghostRing.position.y = 0.0022;
    this.ghostRing.visible = false;
    this.scene.add(this.ghostRing);

    // Endpoint markers for object ball (gold) & cue ball rebound (cyan)
    this.objTipDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.014, 16),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false }),
    );
    this.objTipDot.rotation.x = -Math.PI / 2;
    this.objTipDot.position.y = 0.003;
    this.objTipDot.visible = false;
    this.scene.add(this.objTipDot);

    this.cueTipDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.013, 16),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false }),
    );
    this.cueTipDot.rotation.x = -Math.PI / 2;
    this.cueTipDot.position.y = 0.003;
    this.cueTipDot.visible = false;
    this.scene.add(this.cueTipDot);

    // Cue ball-in-hand highlight ring
    this.cueBallHighlight = new THREE.Mesh(
      new THREE.RingGeometry(BALL_RADIUS * 1.15, BALL_RADIUS * 1.65, 28),
      new THREE.MeshBasicMaterial({
        color: 0xf4c41c,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    this.cueBallHighlight.rotation.x = -Math.PI / 2;
    this.cueBallHighlight.position.y = 0.003;
    this.cueBallHighlight.visible = false;
    this.scene.add(this.cueBallHighlight);

    // Challenge Target Zone ring
    this.targetZoneRing = new THREE.Mesh(
      new THREE.RingGeometry(0.11, 0.135, 32),
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    this.targetZoneRing.rotation.x = -Math.PI / 2;
    this.targetZoneRing.position.y = 0.0025;
    this.targetZoneRing.visible = false;
    this.scene.add(this.targetZoneRing);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(mountEl);
  }

  setVenueTheme(theme: VenueTheme): void {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;

    // Dispose old venue geometry, materials, and textures cleanly to prevent memory leaks
    const disposeGroupResources = (grp: THREE.Group) => {
      grp.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            if (!m) return;
            const std = m as THREE.MeshStandardMaterial;
            std.map?.dispose();
            m.dispose();
          });
        }
      });
    };
    this.scene.remove(this.roomGroup);
    this.scene.remove(this.tableGroup);
    disposeGroupResources(this.roomGroup);
    disposeGroupResources(this.tableGroup);
    this.mats.disposeVenueMaterials();

    this.lighting.applyTheme(theme);
    this.roomGroup = createRoomEnvironmentGroup(this.mats, theme);
    this.scene.add(this.roomGroup);
    this.tableGroup = createPoolTableGroup(this.mats, theme);
    this.scene.add(this.tableGroup);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private applyQualityPixelRatio(quality: QualityPreset): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      return;
    }
    const maxDpr = quality === QualityPreset.HIGH ? 2 : quality === QualityPreset.MEDIUM ? 1.5 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  }

  setQuality(quality: QualityPreset): void {
    this.applyQualityPixelRatio(quality);
    this.lighting.applyQuality(quality, this.isSoftwareGl);
    this.handleResize();
  }

  setCueStyle(accentHex: string, theme: string): void {
    this.cueObj.applyTheme(accentHex, theme);
  }

  handleResize(): void {
    const w = Math.max(1, this.mountEl.clientWidth);
    const h = Math.max(1, this.mountEl.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  syncBalls(snapshots: BallSnapshot[]): void {
    const presentIds = new Set<number>();
    for (const s of snapshots) {
      presentIds.add(s.id);
      const mesh = this.ballMeshes.get(s.id);
      if (!mesh) continue;
      mesh.visible = !(s.pocketed && s.y < -0.09);
      mesh.position.set(s.x, s.y, s.z);
      mesh.quaternion.set(s.qx, s.qy, s.qz, s.qw);
    }
    for (const [id, mesh] of this.ballMeshes) {
      if (!presentIds.has(id)) {
        mesh.visible = false;
      }
    }
  }

  updateCueAndAim(opts: {
    visible: boolean;
    cuePos: { x: number; z: number };
    aimAngle: number;
    pullback: number; // 0..1
    ballInHand: boolean;
    aimGuide: AimRayResult | null;
    targetZone?: { x: number; z: number; radius: number } | null;
    dt: number;
  }): void {
    const cueMesh = this.cueObj.group;

    if (this.cueStrikeAnim > 0) {
      this.cueStrikeAnim = Math.max(0, this.cueStrikeAnim - opts.dt * 7.5);
    }

    if (!opts.visible) {
      cueMesh.visible = false;
      this.aimLine.visible = false;
      this.deflLine.visible = false;
      this.cueDeflLine.visible = false;
      this.ghostBall.visible = false;
      this.ghostRing.visible = false;
      this.objTipDot.visible = false;
      this.cueTipDot.visible = false;
    } else {
      cueMesh.visible = true;
      const offset = 0.045 + opts.pullback * 0.34 - Math.sin(this.cueStrikeAnim * Math.PI) * 0.04;
      _dir.set(Math.cos(opts.aimAngle), 0, Math.sin(opts.aimAngle));
      _targetPos.set(
        opts.cuePos.x - _dir.x * offset,
        BALL_RADIUS + 0.015,
        opts.cuePos.z - _dir.z * offset,
      );
      cueMesh.position.copy(_targetPos);
      // Slight natural 3.5 degree cue elevation above rail
      cueMesh.rotation.set(0, -opts.aimAngle, -0.06);

      if (opts.aimGuide) {
        this.aimLine.visible = true;
        const posAttr = this.aimLine.geometry.getAttribute('position') as THREE.BufferAttribute;
        posAttr.setXYZ(0, opts.cuePos.x, BALL_RADIUS, opts.cuePos.z);
        posAttr.setXYZ(1, opts.aimGuide.endX, BALL_RADIUS, opts.aimGuide.endZ);
        posAttr.needsUpdate = true;

        this.ghostBall.visible = true;
        this.ghostBall.position.set(opts.aimGuide.endX, BALL_RADIUS, opts.aimGuide.endZ);
        this.ghostRing.visible = true;
        this.ghostRing.position.set(opts.aimGuide.endX, 0.0022, opts.aimGuide.endZ);
        (this.ghostRing.material as THREE.MeshBasicMaterial).color.setHex(
          opts.aimGuide.hitKind === 'cushion' ? 0x38bdf8 : 0xffffff,
        );

        if (opts.aimGuide.hitBall) {
          this.deflLine.visible = true;
          const dAttr = this.deflLine.geometry.getAttribute('position') as THREE.BufferAttribute;
          dAttr.setXYZ(0, opts.aimGuide.hitBall.x, BALL_RADIUS, opts.aimGuide.hitBall.z);
          dAttr.setXYZ(1, opts.aimGuide.hitBall.targetX, BALL_RADIUS, opts.aimGuide.hitBall.targetZ);
          dAttr.needsUpdate = true;

          this.objTipDot.visible = true;
          this.objTipDot.position.set(
            opts.aimGuide.hitBall.targetX,
            0.003,
            opts.aimGuide.hitBall.targetZ,
          );
        } else {
          this.deflLine.visible = false;
          this.objTipDot.visible = false;
        }

        if (opts.aimGuide.cueBounce) {
          this.cueDeflLine.visible = true;
          const cAttr = this.cueDeflLine.geometry.getAttribute('position') as THREE.BufferAttribute;
          cAttr.setXYZ(0, opts.aimGuide.cueBounce.startX, BALL_RADIUS, opts.aimGuide.cueBounce.startZ);
          cAttr.setXYZ(1, opts.aimGuide.cueBounce.endX, BALL_RADIUS, opts.aimGuide.cueBounce.endZ);
          cAttr.needsUpdate = true;
          this.cueDeflLine.computeLineDistances();

          this.cueTipDot.visible = true;
          this.cueTipDot.position.set(
            opts.aimGuide.cueBounce.endX,
            0.003,
            opts.aimGuide.cueBounce.endZ,
          );
        } else {
          this.cueDeflLine.visible = false;
          this.cueTipDot.visible = false;
        }
      } else {
        this.aimLine.visible = false;
        this.deflLine.visible = false;
        this.cueDeflLine.visible = false;
        this.ghostBall.visible = false;
        this.ghostRing.visible = false;
        this.objTipDot.visible = false;
        this.cueTipDot.visible = false;
      }
    }

    this.cueBallHighlight.visible = opts.ballInHand;
    if (opts.ballInHand) {
      this.cueBallHighlight.position.set(opts.cuePos.x, 0.003, opts.cuePos.z);
    }

    if (opts.targetZone) {
      this.targetZoneRing.visible = true;
      const scale = opts.targetZone.radius / 0.12;
      this.targetZoneRing.scale.set(scale, scale, 1);
      this.targetZoneRing.position.set(opts.targetZone.x, 0.0025, opts.targetZone.z);
    } else {
      this.targetZoneRing.visible = false;
    }
  }

  triggerCueStrikeAnim(): void {
    this.cueStrikeAnim = 1;
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.resizeObserver.disconnect();
    this.lighting.dispose();
    this.mats.disposeAll();
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).geometry?.dispose();
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.mountEl) {
      this.mountEl.removeChild(this.renderer.domElement);
    }
  }
}
