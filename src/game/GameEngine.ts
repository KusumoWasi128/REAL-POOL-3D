import { AIController } from '../ai/AIController';
import { soundEngine } from '../audio/SoundEngine';
import { EquipmentManager } from '../equipment/EquipmentManager';
import { EightBallRules } from '../gameplay/EightBallRules';
import { NineBallRules } from '../gameplay/NineBallRules';
import { ShotController } from '../gameplay/ShotController';
import { SceneManager } from '../graphics/SceneManager';
import { NetworkPacket } from '../multiplayer/NetworkSync';
import { webRTCManager } from '../multiplayer/WebRTCManager';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import {
  BALL_RADIUS,
  createEightBallRack,
  createNineBallRack,
  FOOT_SPOT_X,
  HEAD_STRING_X,
  TABLE_HALF_L,
  TABLE_HALF_W,
} from '../physics/TableConstants';
import { AchievementManager } from '../progression/AchievementManager';
import { DailyChallengeManager } from '../progression/DailyChallenge';
import { XPManager } from '../progression/XPManager';
import { saveManager } from '../storage/SaveManager';
import { TournamentManager } from '../tournament/TournamentManager';
import {
  AIDifficulty,
  BallGroup,
  CameraPreset,
  ChallengeMission,
  GameHUDState,
  GameMode,
  QualityPreset,
  ShotInput,
} from '../types/game';
import { CameraController } from './CameraController';
import { GameLoop } from './GameLoop';
import { InputController } from './InputController';

export interface MatchLaunchConfig {
  mode: GameMode;
  variant: '8ball' | '9ball';
  aiDifficulty?: AIDifficulty;
  opponentName?: string;
  challenge?: ChallengeMission;
  isDailyChallenge?: boolean;
  wifiRole?: 'host' | 'guest';
}

export interface MatchSummary {
  won: boolean;
  title: string;
  subtitle: string;
  xpEarned: number;
  coinsEarned: number;
  gemsEarned: number;
  trophyPointsEarned: number;
  unlockedAchievements: string[];
  leveledUpTo?: number;
  tournamentFinished?: boolean;
  tournamentChampion?: boolean;
}

export class GameEngine {
  private sceneMgr: SceneManager;
  private physics: PhysicsWorld;
  private cameraCtrl: CameraController;
  private inputCtrl: InputController;
  private loop: GameLoop;
  private aiCtrl = new AIController();

  private config: MatchLaunchConfig = { mode: GameMode.PRACTICE, variant: '8ball' };
  private activeMatch = false;
  private paused = false;

  private hud: GameHUDState;
  private onHUDUpdate: (hud: GameHUDState) => void;
  private onMatchComplete: (summary: MatchSummary) => void;

  // Aiming & Strike state
  private aimAngle = 0;
  private targetAimAngle = 0;
  private power = 0.65;
  private spinX = 0;
  private spinY = 0;
  private isBreakShot = true;
  private remainingBallsBeforeShot: number[] = [];
  private isPushOutShot = false;
  private shotSpinApplied = false;
  private timeAttackTimer = 90;
  private timeAttackCombo = 1;
  private netSyncTick = 0;
  private player1Fouls = 0;
  private player1PocketedCount = 0;

  constructor(
    mountEl: HTMLElement,
    onHUDUpdate: (hud: GameHUDState) => void,
    onMatchComplete: (summary: MatchSummary) => void,
  ) {
    this.onHUDUpdate = onHUDUpdate;
    this.onMatchComplete = onMatchComplete;

    const save = saveManager.getState();
    this.sceneMgr = new SceneManager(mountEl, save.settings.quality);
    this.physics = new PhysicsWorld();
    this.cameraCtrl = new CameraController(this.sceneMgr.camera);
    this.hud = this.createEmptyHUD();

    this.inputCtrl = new InputController(
      this.sceneMgr.renderer.domElement,
      this.sceneMgr.camera,
      this.cameraCtrl,
      {
        canInteract: () => this.canLocalPlayerInteract(),
        isBallInHand: () => this.hud.ballInHand && this.canLocalPlayerInteract(),
        getCuePos: () => this.getCueBallPos(),
        getAimAngle: () => this.targetAimAngle,
        setAimAngle: (a) => {
          this.targetAimAngle = a;
          this.broadcastGuestAimIfNeeded();
        },
        onPlaceCueBall: (x, z) => {
          this.tryPlaceCueBall(x, z);
        },
        onQuickPowerChange: (delta) => {
          this.setPower(this.power + delta);
        },
        onShootKey: () => {
          if (this.canLocalPlayerInteract()) {
            this.executeLocalShot();
          }
        },
        onCycleCamera: () => {
          this.cycleCamera();
        },
        onResetCamera: () => {
          this.resetCamera();
        },
      },
    );

    this.loop = new GameLoop(
      this.sceneMgr.renderer,
      this.sceneMgr.isSoftwareGl,
      (dt) => this.tick(dt),
    );
  }

  async init(): Promise<void> {
    await this.physics.init();
    this.physics.setCallbacks({
      onBallHit: (intensity) => soundEngine.playBallCollision(intensity),
      onCushionHit: (intensity) => soundEngine.playCushionHit(intensity),
      onPocketed: () => soundEngine.playPocketDrop(),
    });

    this.spawnTitleShowcaseRack();
    this.applySavedVisualSettings();
    this.loop.start();
  }

  applySavedVisualSettings(): void {
    const save = saveManager.getState();
    this.sceneMgr.setQuality(save.settings.quality);
    const cueStyle = EquipmentManager.getEquippedCueStyle(save);
    this.sceneMgr.setCueStyle(cueStyle.accentHex, cueStyle.theme);
    this.inputCtrl.setSensitivity(save.settings.sensitivity);
    soundEngine.setVolumes({
      master: save.settings.masterVolume,
      sfx: save.settings.sfxVolume,
      music: save.settings.musicVolume,
      muted: save.settings.muted,
    });
  }

  setQuality(quality: QualityPreset): void {
    this.sceneMgr.setQuality(quality);
  }

  setPaused(p: boolean): void {
    this.paused = p;
  }

  enterTitleShowcase(): void {
    this.activeMatch = false;
    this.aiCtrl.cancel();
    this.sceneMgr.setVenueTheme('lounge');
    this.cameraCtrl.setTitleShowcase(true);
    this.spawnTitleShowcaseRack();
  }

  private spawnTitleShowcaseRack(): void {
    const rack = [
      { id: 0, x: HEAD_STRING_X, z: 0 },
      ...createEightBallRack(),
    ];
    this.physics.spawnBalls(rack);
    this.sceneMgr.syncBalls(this.physics.getSnapshots());
  }

  startMatch(cfg: MatchLaunchConfig): void {
    soundEngine.unlock();
    this.aiCtrl.cancel();
    this.config = cfg;
    this.sceneMgr.setVenueTheme(cfg.mode === GameMode.TOURNAMENT ? 'tournament' : 'lounge');
    this.activeMatch = true;
    this.paused = false;
    this.isBreakShot = cfg.mode !== GameMode.CHALLENGE;
    this.isPushOutShot = false;
    this.shotSpinApplied = false;
    this.player1Fouls = 0;
    this.player1PocketedCount = 0;
    this.timeAttackTimer = 90;
    this.timeAttackCombo = 1;
    this.power = 0.68;
    this.spinX = 0;
    this.spinY = 0;
    this.aimAngle = 0;
    this.targetAimAngle = 0;

    this.cameraCtrl.setTitleShowcase(false);
    this.cameraCtrl.setPreset(CameraPreset.PERSPECTIVE);

    const save = saveManager.getState();
    const p1Name = save.profile.name || 'Player 1';
    const p2Name =
      cfg.opponentName ||
      (cfg.mode === GameMode.VS_AI || cfg.mode === GameMode.TOURNAMENT
        ? `AI (${(cfg.aiDifficulty || AIDifficulty.AMATEUR).toUpperCase()})`
        : cfg.mode === GameMode.LOCAL_MP
        ? 'Player 2'
        : cfg.mode === GameMode.WIFI_MP
        ? 'Wi-Fi Rival'
        : 'Solo');

    let layout: Array<{ id: number; x: number; z: number }>;
    if (cfg.mode === GameMode.CHALLENGE && cfg.challenge) {
      layout = [
        { id: 0, x: cfg.challenge.cueBallStart.x, z: cfg.challenge.cueBallStart.z },
        ...cfg.challenge.rack,
      ];
      // Aim initially toward first target ball
      const firstT = cfg.challenge.rack[0];
      if (firstT) {
        this.aimAngle = Math.atan2(
          firstT.z - cfg.challenge.cueBallStart.z,
          firstT.x - cfg.challenge.cueBallStart.x,
        );
        this.targetAimAngle = this.aimAngle;
      }
    } else if (cfg.variant === '9ball') {
      layout = [{ id: 0, x: HEAD_STRING_X, z: 0 }, ...createNineBallRack()];
    } else {
      layout = [{ id: 0, x: HEAD_STRING_X, z: 0 }, ...createEightBallRack()];
    }

    this.physics.spawnBalls(layout);
    this.sceneMgr.syncBalls(this.physics.getSnapshots());

    const activeIds = layout.filter((b) => b.id !== 0).map((b) => b.id);

    this.hud = {
      mode: cfg.mode,
      variant: cfg.variant,
      activePlayer: 1,
      player1Name: p1Name,
      player2Name: p2Name,
      player1Group: BallGroup.OPEN,
      player2Group: BallGroup.OPEN,
      isBreakShot: this.isBreakShot,
      ballInHand: cfg.mode === GameMode.PRACTICE,
      canPushOut: false,
      pushOutOffered: false,
      lowestTargetBall: cfg.variant === '9ball' ? NineBallRules.getLowestTarget(activeIds) : null,
      pocketedBalls: [],
      phase: 'aiming',
      statusBanner:
        cfg.mode === GameMode.CHALLENGE && cfg.challenge
          ? cfg.challenge.title
          : cfg.mode === GameMode.TIME_ATTACK
          ? 'Time Attack: Sink balls fast!'
          : cfg.mode === GameMode.PRACTICE
          ? 'Practice Mode — Free Placement & Spin'
          : `${p1Name} to Break`,
      foulMessage: null,
      shotsTaken: 0,
      maxShots: cfg.challenge?.maxShots,
      timeRemainingSec: cfg.mode === GameMode.TIME_ATTACK ? 90 : undefined,
      timeAttackScore: cfg.mode === GameMode.TIME_ATTACK ? 0 : undefined,
      comboMultiplier: cfg.mode === GameMode.TIME_ATTACK ? 1 : undefined,
      targetZone: cfg.challenge?.requireTargetZone,
      winner: null,
      winReason: null,
    };

    this.emitHUD();

    // If Wi-Fi Host, send initial rack state to Guest
    if (cfg.mode === GameMode.WIFI_MP && cfg.wifiRole === 'host') {
      webRTCManager.send({
        kind: 'match_start',
        variant: cfg.variant,
        hostName: p1Name,
        guestName: p2Name,
        snapshots: this.physics.getSnapshots(),
        hud: this.hud,
      });
    }
  }

  handleNetworkPacket(pkt: NetworkPacket): void {
    if (this.config.mode !== GameMode.WIFI_MP) return;

    if (this.config.wifiRole === 'guest') {
      if (pkt.kind === 'match_start') {
        this.physics.applySnapshots(pkt.snapshots);
        this.sceneMgr.syncBalls(pkt.snapshots);
        this.hud = pkt.hud;
        this.emitHUD();
      } else if (pkt.kind === 'snapshot') {
        this.physics.applySnapshots(pkt.snapshots);
        this.sceneMgr.syncBalls(pkt.snapshots);
        this.hud = pkt.hud;
        this.emitHUD();
      }
      return;
    }

    // Host authoritative processing for Guest inputs (only when activePlayer === 2 and aiming)
    if (this.config.wifiRole === 'host') {
      if (this.hud.activePlayer !== 2 || this.hud.phase !== 'aiming') return;
      if (pkt.kind === 'cue_aim') {
        this.targetAimAngle = pkt.aimAngle;
        this.aimAngle = pkt.aimAngle;
        this.power = Math.max(0.06, Math.min(1, pkt.power));
        this.spinX = Math.max(-1, Math.min(1, pkt.spinX));
        this.spinY = Math.max(-1, Math.min(1, pkt.spinY));
      } else if (pkt.kind === 'cue_place') {
        if (this.hud.ballInHand) {
          this.tryPlaceCueBall(pkt.x, pkt.z);
        }
      } else if (pkt.kind === 'shot_input') {
        this.targetAimAngle = pkt.input.aimAngle;
        this.aimAngle = pkt.input.aimAngle;
        this.power = Math.max(0.06, Math.min(1, pkt.input.power));
        this.spinX = Math.max(-1, Math.min(1, pkt.input.spinX));
        this.spinY = Math.max(-1, Math.min(1, pkt.input.spinY));
        this.fireShotInternal();
      }
    }
  }

  getAimState(): { aimAngle: number; power: number; spinX: number; spinY: number } {
    return { aimAngle: this.targetAimAngle, power: this.power, spinX: this.spinX, spinY: this.spinY };
  }

  setPower(val: number): void {
    this.power = Math.max(0.06, Math.min(1, val));
    this.broadcastGuestAimIfNeeded();
  }

  setSpin(x: number, y: number): void {
    this.spinX = Math.max(-1, Math.min(1, x));
    this.spinY = Math.max(-1, Math.min(1, y));
    this.broadcastGuestAimIfNeeded();
  }

  setCameraPreset(preset: CameraPreset): void {
    this.cameraCtrl.setPreset(preset);
  }

  cycleCamera(): CameraPreset {
    return this.cameraCtrl.cyclePreset();
  }

  resetCamera(): void {
    this.cameraCtrl.resetCamera();
  }

  declarePushOut(): void {
    if (!this.hud.canPushOut || !this.canLocalPlayerInteract()) return;
    this.isPushOutShot = true;
    this.hud.canPushOut = false;
    this.hud.statusBanner = 'Push Out Active — Shoot anywhere safely.';
    this.emitHUD();
  }

  respondPushOut(acceptToShoot: boolean): void {
    if (!this.hud.pushOutOffered || !this.canLocalPlayerInteract()) return;
    this.hud.pushOutOffered = false;
    if (!acceptToShoot) {
      this.hud.activePlayer = this.hud.activePlayer === 1 ? 2 : 1;
      this.hud.statusBanner = `${this.getActivePlayerName()} must play from the Push Out.`;
      this.emitHUD();
      this.maybeTriggerAI();
    } else {
      this.hud.statusBanner = `${this.getActivePlayerName()} accepted the Push Out.`;
      this.emitHUD();
    }
  }

  resetPracticeRack(): void {
    if (this.config.mode !== GameMode.PRACTICE) return;
    this.startMatch(this.config);
  }

  executeLocalShot(): void {
    if (!this.canLocalPlayerInteract()) return;
    this.aimAngle = this.targetAimAngle;

    if (this.config.mode === GameMode.WIFI_MP && this.config.wifiRole === 'guest') {
      webRTCManager.send({
        kind: 'shot_input',
        input: {
          aimAngle: this.targetAimAngle,
          power: this.power,
          spinX: this.spinX,
          spinY: this.spinY,
        },
      });
      return;
    }

    this.fireShotInternal();
  }

  private broadcastGuestAimIfNeeded(): void {
    if (
      this.config.mode === GameMode.WIFI_MP &&
      this.config.wifiRole === 'guest' &&
      this.canLocalPlayerInteract()
    ) {
      webRTCManager.send({
        kind: 'cue_aim',
        aimAngle: this.targetAimAngle,
        power: this.power,
        spinX: this.spinX,
        spinY: this.spinY,
      });
    }
  }

  private tryPlaceCueBall(rawX: number, rawZ: number): void {
    const x = Math.max(-TABLE_HALF_L + BALL_RADIUS + 0.006, Math.min(TABLE_HALF_L - BALL_RADIUS - 0.006, rawX));
    const z = Math.max(-TABLE_HALF_W + BALL_RADIUS + 0.006, Math.min(TABLE_HALF_W - BALL_RADIUS - 0.006, rawZ));

    if (this.config.mode === GameMode.WIFI_MP && this.config.wifiRole === 'guest') {
      webRTCManager.send({ kind: 'cue_place', x, z });
      return;
    }

    if (this.physics.isValidCuePlacement(x, z, this.isBreakShot && this.config.mode !== GameMode.PRACTICE)) {
      this.physics.placeCueBall(x, z);
      this.sceneMgr.syncBalls(this.physics.getSnapshots());
    }
  }

  private fireShotInternal(): void {
    const save = saveManager.getState();
    const stats = EquipmentManager.getEffectivePlayerStats(save);
    const activeBefore = this.physics.getAllActiveBalls().map((b) => b.id).filter((id) => id !== 0);
    this.remainingBallsBeforeShot = activeBefore;
    this.shotSpinApplied = Math.hypot(this.spinX, this.spinY) >= 0.35;

    const strike = ShotController.resolveStrikeParams(
      this.power,
      this.spinX,
      this.spinY,
      this.aimAngle,
      stats,
    );

    this.hud.phase = 'simulating';
    this.hud.ballInHand = false;
    this.hud.foulMessage = null;
    this.hud.shotsTaken += 1;
    this.sceneMgr.triggerCueStrikeAnim();
    soundEngine.playCueHit(this.power);

    this.physics.applyCueStrike(strike.angle, strike.speed, strike.spinX, strike.spinY);
    this.emitHUD();
  }

  private tick(dt: number): void {
    this.cameraCtrl.update({
      dt,
      cuePos: this.getCueBallPos(),
      aimAngle: this.aimAngle,
      ballsMoving: this.hud.phase === 'simulating',
    });

    if (!this.activeMatch) {
      this.sceneMgr.updateCueAndAim({
        visible: false,
        cuePos: { x: 0, z: 0 },
        aimAngle: 0,
        pullback: 0,
        ballInHand: false,
        aimGuide: null,
        dt,
      });
      this.sceneMgr.render();
      return;
    }

    if (!this.paused) {
      this.inputCtrl.processHeldKeys(dt);

      const aimDiff = Math.atan2(
        Math.sin(this.targetAimAngle - this.aimAngle),
        Math.cos(this.targetAimAngle - this.aimAngle),
      );
      if (Math.abs(aimDiff) > 1e-5) {
        this.aimAngle += aimDiff * (1 - Math.exp(-22 * dt));
      } else {
        this.aimAngle = this.targetAimAngle;
      }

      // Time attack countdown
      if (this.config.mode === GameMode.TIME_ATTACK && this.hud.phase !== 'game_over') {
        this.timeAttackTimer = Math.max(0, this.timeAttackTimer - dt);
        this.hud.timeRemainingSec = Math.ceil(this.timeAttackTimer);
        if (this.timeAttackTimer <= 0) {
          this.finishTimeAttack();
        }
      }

      if (this.hud.phase === 'simulating' && this.config.wifiRole !== 'guest') {
        const { maxSpeed, anyMoving } = this.physics.step(dt);
        soundEngine.updateRollingSpeed(maxSpeed);
        const snaps = this.physics.getSnapshots();
        this.sceneMgr.syncBalls(snaps);

        if (this.config.mode === GameMode.WIFI_MP && this.config.wifiRole === 'host') {
          this.netSyncTick++;
          if (this.netSyncTick % 2 === 0) {
            webRTCManager.send({ kind: 'snapshot', snapshots: snaps, hud: this.hud });
          }
        }

        if (!anyMoving) {
          soundEngine.updateRollingSpeed(0);
          this.onShotSettled();
        }
      }
    }

    const cuePos = this.getCueBallPos();
    const showAim =
      this.hud.phase === 'aiming' ||
      this.hud.phase === 'ai_thinking';

    let aimGuide = null;
    if (showAim) {
      const save = saveManager.getState();
      const stats = EquipmentManager.getEffectivePlayerStats(save);
      const guideFactor =
        (0.35 + (stats.aim / 100) * 0.65) * save.settings.aimAssistLength;
      aimGuide = ShotController.computeAimPreview(
        cuePos,
        this.aimAngle,
        this.physics.getAllActiveBalls(),
        guideFactor,
        this.spinX,
        this.spinY,
      );
    }

    this.sceneMgr.updateCueAndAim({
      visible: showAim,
      cuePos,
      aimAngle: this.aimAngle,
      pullback: this.hud.phase === 'aiming' ? this.power : 0.3,
      ballInHand: this.hud.ballInHand && this.hud.phase === 'aiming',
      aimGuide,
      targetZone: this.hud.targetZone,
      dt,
    });

    this.sceneMgr.render();
  }

  private onShotSettled(): void {
    const report = this.physics.getShotReport();
    const pocketed = this.physics.getShotPocketedEvents();
    const pocketedObjIds = pocketed.filter((e) => e.ballId !== 0).map((e) => e.ballId);
    const cueScratched = pocketed.some((e) => e.ballId === 0);

    if (this.hud.activePlayer === 1) {
      this.player1PocketedCount += pocketedObjIds.length;
    }

    // Track pocketed list for HUD tray
    for (const id of pocketedObjIds) {
      if (!this.hud.pocketedBalls.includes(id)) {
        this.hud.pocketedBalls.push(id);
      }
    }

    // Mode-specific settlement
    if (this.config.mode === GameMode.PRACTICE) {
      if (cueScratched) {
        this.physics.placeCueBall(this.findSafeCueSpot(), 0);
      }
      this.hud.phase = 'aiming';
      this.hud.ballInHand = true;
      this.hud.statusBanner =
        pocketedObjIds.length > 0
          ? `Pocketed ${pocketedObjIds.map((i) => `#${i}`).join(', ')}!`
          : 'Practice Mode — Aim or drag Cue Ball';
      this.sceneMgr.syncBalls(this.physics.getSnapshots());
      this.emitHUD();
      return;
    }

    if (this.config.mode === GameMode.TIME_ATTACK) {
      if (cueScratched) {
        this.physics.placeCueBall(this.findSafeCueSpot(), 0);
        this.timeAttackCombo = 1;
        this.hud.timeAttackScore = Math.max(0, (this.hud.timeAttackScore ?? 0) - 40);
        this.hud.foulMessage = 'Scratch! -40 pts';
      } else if (pocketedObjIds.length > 0) {
        const gained = pocketedObjIds.length * 100 * this.timeAttackCombo;
        this.hud.timeAttackScore = (this.hud.timeAttackScore ?? 0) + gained;
        this.timeAttackCombo = Math.min(5, this.timeAttackCombo + 1);
        this.hud.statusBanner = `+${gained} pts (${this.timeAttackCombo}x Combo)!`;
      } else {
        this.timeAttackCombo = 1;
        this.hud.statusBanner = 'Keep sinking balls!';
      }
      this.hud.comboMultiplier = this.timeAttackCombo;

      // Respawn rack if all object balls cleared
      const activeLeft = this.physics.getAllActiveBalls().filter((b) => b.id !== 0);
      if (activeLeft.length === 0) {
        const cue = this.getCueBallPos();
        this.physics.spawnBalls([{ id: 0, x: cue.x, z: cue.z }, ...createEightBallRack()]);
        this.hud.timeAttackScore = (this.hud.timeAttackScore ?? 0) + 500;
        this.hud.statusBanner = 'Table Cleared! +500 Bonus!';
      }

      this.hud.phase = 'aiming';
      this.sceneMgr.syncBalls(this.physics.getSnapshots());
      this.emitHUD();
      return;
    }

    if (this.config.mode === GameMode.CHALLENGE && this.config.challenge) {
      this.settleChallengeShot(cueScratched, pocketedObjIds, report.cushionCollisions, report.ballCollisions);
      return;
    }

    // 8-Ball or 9-Ball rules (for EIGHT_BALL, NINE_BALL, VS_AI, TOURNAMENT, LOCAL_MP, WIFI_MP)
    if (this.config.variant === '9ball') {
      const res = NineBallRules.evaluateShot({
        activePlayer: this.hud.activePlayer,
        isBreakShot: this.isBreakShot,
        isPushOutShot: this.isPushOutShot,
        remainingBallsBeforeShot: this.remainingBallsBeforeShot,
        pocketedEvents: pocketed,
        collisionReport: report,
      });

      this.isBreakShot = false;
      this.isPushOutShot = false;
      if (res.foul && this.hud.activePlayer === 1) this.player1Fouls++;
      if (res.respotCueBall) {
        this.physics.placeCueBall(this.findSafeCueSpot(), 0);
      }
      if (res.respotNineBall) {
        this.hud.pocketedBalls = this.hud.pocketedBalls.filter((id) => id !== 9);
      }

      const activeAfter = this.physics.getAllActiveBalls().map((b) => b.id).filter((id) => id !== 0);
      this.hud.lowestTargetBall = NineBallRules.getLowestTarget(activeAfter);
      this.hud.activePlayer = res.nextPlayer;
      this.hud.ballInHand = res.ballInHand;
      this.hud.canPushOut = res.canPushOutNext;
      this.hud.pushOutOffered = res.pushOutChoiceForOpponent;
      this.hud.foulMessage = res.foul ? res.foulReason : null;
      this.hud.statusBanner = res.message;
      this.hud.isBreakShot = false;

      if (res.winner) {
        this.hud.phase = 'game_over';
        this.hud.winner = res.winner;
        this.hud.winReason = res.winReason;
        this.sceneMgr.syncBalls(this.physics.getSnapshots());
        this.emitHUD();
        this.broadcastHostSnapshotIfNeeded();
        this.finalizeCompetitiveMatch(res.winner === 1, res.winReason || 'Match Complete');
        return;
      }
    } else {
      const res = EightBallRules.evaluateShot({
        activePlayer: this.hud.activePlayer,
        player1Group: this.hud.player1Group,
        player2Group: this.hud.player2Group,
        isBreakShot: this.isBreakShot,
        remainingBallsBeforeShot: this.remainingBallsBeforeShot,
        pocketedEvents: pocketed,
        collisionReport: report,
      });

      this.isBreakShot = false;
      if (res.foul && this.hud.activePlayer === 1) this.player1Fouls++;
      if (res.respotCueBall) {
        this.physics.placeCueBall(this.findSafeCueSpot(), 0);
      }
      if (res.respotEightBall) {
        this.hud.pocketedBalls = this.hud.pocketedBalls.filter((id) => id !== 8);
      }

      this.hud.activePlayer = res.nextPlayer;
      this.hud.player1Group = res.player1Group;
      this.hud.player2Group = res.player2Group;
      this.hud.ballInHand = res.ballInHand;
      this.hud.foulMessage = res.foul ? res.foulReason : null;
      this.hud.statusBanner = res.message;
      this.hud.isBreakShot = false;

      // Record skill shot stats for player 1
      if (!res.foul && this.hud.activePlayer === 1 && pocketedObjIds.length > 0) {
        saveManager.update((s) => {
          if (this.shotSpinApplied) s.profile.spinShotsMade += pocketedObjIds.length;
          if (report.cushionCollisions >= 1) s.profile.bankShotsMade += 1;
        });
      }

      if (res.winner) {
        this.hud.phase = 'game_over';
        this.hud.winner = res.winner;
        this.hud.winReason = res.winReason;
        this.sceneMgr.syncBalls(this.physics.getSnapshots());
        this.emitHUD();
        this.broadcastHostSnapshotIfNeeded();
        this.finalizeCompetitiveMatch(res.winner === 1, res.winReason || 'Match Complete');
        return;
      }
    }

    this.hud.phase = 'aiming';
    this.sceneMgr.syncBalls(this.physics.getSnapshots());
    this.emitHUD();
    this.broadcastHostSnapshotIfNeeded();
    this.maybeTriggerAI();
  }

  private settleChallengeShot(
    cueScratched: boolean,
    pocketedObjIds: number[],
    cushions: number,
    ballHits: number,
  ): void {
    const ch = this.config.challenge!;
    if (cueScratched) {
      this.hud.phase = 'game_over';
      this.hud.winner = 2;
      this.hud.winReason = 'Scratch! Cue ball pocketed.';
      this.emitHUD();
      soundEngine.playDefeat();
      this.onMatchComplete({
        won: false,
        title: 'Challenge Failed',
        subtitle: 'Cue ball scratched into a pocket.',
        xpEarned: 15,
        coinsEarned: 0,
        gemsEarned: 0,
        trophyPointsEarned: 0,
        unlockedAchievements: [],
      });
      return;
    }

    const activeObjs = this.physics.getAllActiveBalls().map((b) => b.id).filter((id) => id !== 0);
    const allTargetsCleared = ch.targetBalls.every((id) => !activeObjs.includes(id));

    if (allTargetsCleared) {
      if (ch.requireBank && cushions < 1) {
        this.hud.statusBanner = 'Target sunk, but bank cushion was required!';
      } else if (ch.requireCombo && ballHits < 2) {
        this.hud.statusBanner = 'Combo contact required!';
      } else if (ch.requireTargetZone) {
        const cue = this.getCueBallPos();
        const dist = Math.hypot(cue.x - ch.requireTargetZone.x, cue.z - ch.requireTargetZone.z);
        if (dist > ch.requireTargetZone.radius) {
          this.hud.phase = 'game_over';
          this.hud.winner = 2;
          this.emitHUD();
          soundEngine.playDefeat();
          this.onMatchComplete({
            won: false,
            title: 'Zone Missed',
            subtitle: 'Cue ball stopped outside the green target zone.',
            xpEarned: 20,
            coinsEarned: 0,
            gemsEarned: 0,
            trophyPointsEarned: 0,
            unlockedAchievements: [],
          });
          return;
        }
      }

      // Victory!
      this.hud.phase = 'game_over';
      this.hud.winner = 1;
      this.emitHUD();
      soundEngine.playVictory();

      let summary: MatchSummary = {
        won: true,
        title: this.config.isDailyChallenge ? 'Daily Challenge Complete!' : 'Challenge Cleared!',
        subtitle: ch.title,
        xpEarned: ch.rewardXp,
        coinsEarned: ch.rewardCoins,
        gemsEarned: ch.rewardGems,
        trophyPointsEarned: 0,
        unlockedAchievements: [],
      };

      saveManager.update((s) => {
        s.profile.ballsPocketed += this.player1PocketedCount;
        if (ch.type === 'bank_shot') s.profile.bankShotsMade += 1;
        if (ch.type === 'long_shot') s.profile.longShotsMade += 1;
        if (ch.type === 'combo_shot') s.profile.comboShotsMade += 1;

        if (this.config.isDailyChallenge) {
          const dailyRes = DailyChallengeManager.markCompletedAndClaim(s, this.hud.shotsTaken);
          summary.coinsEarned = dailyRes.coins;
          summary.gemsEarned = dailyRes.gems;
          summary.xpEarned = dailyRes.xp;
          if (!dailyRes.rewarded && dailyRes.reason) {
            summary.subtitle = dailyRes.reason;
          }
        } else {
          const prev = s.completedChallenges[ch.id];
          if (!prev) {
            s.profile.coins += ch.rewardCoins;
            s.profile.gems += ch.rewardGems;
            s.profile.upgradeMaterials += ch.rewardMaterials;
            const lv = XPManager.grantXP(s.profile, ch.rewardXp);
            if (lv.leveledUp) summary.leveledUpTo = lv.newLevel;
          } else {
            // Replay gives small coin bonus
            const replayCoins = Math.round(ch.rewardCoins * 0.2);
            s.profile.coins += replayCoins;
            summary.coinsEarned = replayCoins;
            summary.gemsEarned = 0;
            summary.xpEarned = 25;
            XPManager.grantXP(s.profile, 25);
          }
          s.completedChallenges[ch.id] = {
            stars: this.hud.shotsTaken <= Math.max(1, Math.floor(ch.maxShots / 2)) ? 3 : 2,
            bestShots: prev ? Math.min(prev.bestShots, this.hud.shotsTaken) : this.hud.shotsTaken,
            completedAt: Date.now(),
          };
        }
        summary.unlockedAchievements = AchievementManager.syncProgress(s);
      }, true);

      this.onMatchComplete(summary);
      return;
    }

    if (this.hud.shotsTaken >= ch.maxShots) {
      this.hud.phase = 'game_over';
      this.hud.winner = 2;
      this.emitHUD();
      soundEngine.playDefeat();
      this.onMatchComplete({
        won: false,
        title: 'Out of Shots',
        subtitle: `Used all ${ch.maxShots} allowed shots.`,
        xpEarned: 15,
        coinsEarned: 0,
        gemsEarned: 0,
        trophyPointsEarned: 0,
        unlockedAchievements: [],
      });
      return;
    }

    this.hud.phase = 'aiming';
    this.hud.statusBanner = `${pocketedObjIds.length > 0 ? 'Good shot! ' : ''}Shots left: ${ch.maxShots - this.hud.shotsTaken}`;
    this.sceneMgr.syncBalls(this.physics.getSnapshots());
    this.emitHUD();
  }

  private finishTimeAttack(): void {
    if (this.hud.phase === 'game_over') return;
    this.hud.phase = 'game_over';
    this.activeMatch = false;
    const score = this.hud.timeAttackScore ?? 0;
    const coins = Math.max(40, Math.round(score / 12));
    const xp = Math.max(30, Math.round(score / 15));

    let isNewRecord = false;
    let unlockedAchievements: string[] = [];
    let leveledUpTo: number | undefined;

    saveManager.update((s) => {
      if (score > s.profile.timeAttackHighScore) {
        s.profile.timeAttackHighScore = score;
        isNewRecord = true;
      }
      s.profile.coins += coins;
      s.profile.ballsPocketed += this.player1PocketedCount;
      s.profile.matchesPlayed += 1;
      const lv = XPManager.grantXP(s.profile, xp);
      if (lv.leveledUp) leveledUpTo = lv.newLevel;
      s.matchHistory.unshift({
        id: `m_${Date.now()}`,
        mode: GameMode.TIME_ATTACK,
        variant: 'time_attack',
        opponentName: 'Clock (90s)',
        won: score >= 300,
        scoreSummary: `${score} pts`,
        ballsPocketed: this.player1PocketedCount,
        fouls: this.player1Fouls,
        xpEarned: xp,
        coinsEarned: coins,
        timestamp: Date.now(),
      });
      if (s.matchHistory.length > 60) s.matchHistory.length = 60;
      unlockedAchievements = AchievementManager.syncProgress(s);
    }, true);

    soundEngine.playVictory();
    this.emitHUD();
    this.onMatchComplete({
      won: true,
      title: isNewRecord ? 'New Time Attack Record!' : 'Time Up!',
      subtitle: `Final Score: ${score} pts`,
      xpEarned: xp,
      coinsEarned: coins,
      gemsEarned: isNewRecord ? 3 : 0,
      trophyPointsEarned: 0,
      unlockedAchievements,
      leveledUpTo,
    });
  }

  private finalizeCompetitiveMatch(player1Won: boolean, reason: string): void {
    this.activeMatch = false;
    if (player1Won) soundEngine.playVictory();
    else soundEngine.playDefeat();

    const isAI = this.config.mode === GameMode.VS_AI || this.config.mode === GameMode.TOURNAMENT;
    const diffMult =
      this.config.aiDifficulty === AIDifficulty.MASTER
        ? 2.2
        : this.config.aiDifficulty === AIDifficulty.EXPERT
        ? 1.8
        : this.config.aiDifficulty === AIDifficulty.PROFESSIONAL
        ? 1.45
        : this.config.aiDifficulty === AIDifficulty.AMATEUR
        ? 1.2
        : 1.0;

    let coins = Math.round((player1Won ? 160 : 40) * (isAI ? diffMult : 1.0));
    let xp = Math.round((player1Won ? 110 : 35) * (isAI ? diffMult : 1.0));
    let gems = 0;
    let trophyPoints = 0;
    let unlockedAchievements: string[] = [];
    let leveledUpTo: number | undefined;
    let tournamentFinished = false;
    let tournamentChampion = false;

    saveManager.update((s) => {
      s.profile.matchesPlayed += 1;
      s.profile.ballsPocketed += this.player1PocketedCount;

      if (player1Won) {
        s.profile.wins += 1;
        s.profile.currentStreak += 1;
        if (s.profile.currentStreak > s.profile.bestStreak) {
          s.profile.bestStreak = s.profile.currentStreak;
        }
      } else {
        s.profile.losses += 1;
        s.profile.currentStreak = 0;
      }

      s.profile.coins += coins;
      const lv = XPManager.grantXP(s.profile, xp);
      if (lv.leveledUp) leveledUpTo = lv.newLevel;

      if (this.config.mode === GameMode.TOURNAMENT) {
        const tRes = TournamentManager.recordPlayerMatchResult(s, player1Won);
        tournamentFinished = tRes.tournamentFinished;
        tournamentChampion = tRes.champion;
        coins += tRes.rewards.coins;
        gems += tRes.rewards.gems;
        trophyPoints += tRes.rewards.trophyPoints;
        xp += tRes.rewards.xp;
      }

      s.matchHistory.unshift({
        id: `m_${Date.now()}`,
        mode: this.config.mode,
        variant: this.config.variant,
        opponentName: this.hud.player2Name,
        won: player1Won,
        scoreSummary: reason,
        ballsPocketed: this.player1PocketedCount,
        fouls: this.player1Fouls,
        xpEarned: xp,
        coinsEarned: coins,
      timestamp: Date.now(),
      });
      if (s.matchHistory.length > 60) s.matchHistory.length = 60;

      unlockedAchievements = AchievementManager.syncProgress(s);
    }, true);

    this.onMatchComplete({
      won: player1Won,
      title: player1Won ? 'Victory!' : 'Defeat',
      subtitle: reason,
      xpEarned: xp,
      coinsEarned: coins,
      gemsEarned: gems,
      trophyPointsEarned: trophyPoints,
      unlockedAchievements,
      leveledUpTo,
      tournamentFinished,
      tournamentChampion,
    });
  }

  private maybeTriggerAI(): void {
    const isAIMode =
      this.config.mode === GameMode.VS_AI || this.config.mode === GameMode.TOURNAMENT;
    if (!isAIMode || this.hud.activePlayer !== 2 || this.hud.phase === 'game_over') {
      return;
    }

    if (this.hud.pushOutOffered) {
      // AI accepts or declines Push Out cleanly
      window.setTimeout(() => this.respondPushOut(Math.random() > 0.4), 600);
      return;
    }

    this.hud.phase = 'ai_thinking';
    this.hud.statusBanner = `${this.hud.player2Name} is analyzing the table...`;
    this.emitHUD();

    this.aiCtrl.planAndExecute(
      {
        difficulty: this.config.aiDifficulty || AIDifficulty.AMATEUR,
        variant: this.config.variant,
        aiGroup: this.hud.player2Group,
        isBreakShot: this.isBreakShot,
        ballInHand: this.hud.ballInHand,
        balls: this.physics.getAllActiveBalls(),
      },
      (shot) => {
        if (shot.cueBallPlacement && this.hud.ballInHand) {
          this.physics.placeCueBall(shot.cueBallPlacement.x, shot.cueBallPlacement.z);
          this.sceneMgr.syncBalls(this.physics.getSnapshots());
        }
        this.targetAimAngle = shot.aimAngle;
        this.power = shot.power;
        this.spinX = shot.spinX;
        this.spinY = shot.spinY;
      },
      (shot) => {
        this.targetAimAngle = shot.aimAngle;
        this.aimAngle = shot.aimAngle;
        this.power = shot.power;
        this.spinX = shot.spinX;
        this.spinY = shot.spinY;
        this.fireShotInternal();
      },
    );
  }

  private broadcastHostSnapshotIfNeeded(): void {
    if (this.config.mode === GameMode.WIFI_MP && this.config.wifiRole === 'host') {
      webRTCManager.send({
        kind: 'snapshot',
        snapshots: this.physics.getSnapshots(),
        hud: this.hud,
      });
    }
  }

  private canLocalPlayerInteract(): boolean {
    if (!this.activeMatch || this.paused || this.hud.phase !== 'aiming') return false;
    if (this.config.mode === GameMode.VS_AI || this.config.mode === GameMode.TOURNAMENT) {
      return this.hud.activePlayer === 1;
    }
    if (this.config.mode === GameMode.WIFI_MP) {
      return this.config.wifiRole === 'guest'
        ? this.hud.activePlayer === 2
        : this.hud.activePlayer === 1;
    }
    return true;
  }

  private getCueBallPos(): { x: number; z: number } {
    const cue = this.physics.getBall(0);
    if (!cue || cue.pocketed) return { x: HEAD_STRING_X, z: 0 };
    return { x: cue.x, z: cue.z };
  }

  private findSafeCueSpot(): number {
    for (let x = HEAD_STRING_X; x >= -TABLE_HALF_L + BALL_RADIUS * 3; x -= 0.08) {
      if (this.physics.isValidCuePlacement(x, 0, false)) return x;
    }
    for (let x = 0; x < FOOT_SPOT_X; x += 0.08) {
      if (this.physics.isValidCuePlacement(x, 0, false)) return x;
    }
    return HEAD_STRING_X;
  }

  private getActivePlayerName(): string {
    return this.hud.activePlayer === 1 ? this.hud.player1Name : this.hud.player2Name;
  }

  private emitHUD(): void {
    this.onHUDUpdate({ ...this.hud, pocketedBalls: [...this.hud.pocketedBalls] });
  }

  private createEmptyHUD(): GameHUDState {
    return {
      mode: GameMode.PRACTICE,
      variant: '8ball',
      activePlayer: 1,
      player1Name: 'Player 1',
      player2Name: 'Player 2',
      player1Group: BallGroup.OPEN,
      player2Group: BallGroup.OPEN,
      isBreakShot: true,
      ballInHand: false,
      canPushOut: false,
      pushOutOffered: false,
      lowestTargetBall: null,
      pocketedBalls: [],
      phase: 'aiming',
      statusBanner: '',
      foulMessage: null,
      shotsTaken: 0,
      winner: null,
      winReason: null,
    };
  }

  dispose(): void {
    this.aiCtrl.cancel();
    this.loop.stop();
    this.inputCtrl.dispose();
    this.sceneMgr.dispose();
    this.physics.dispose();
  }
}
