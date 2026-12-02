import assert from 'node:assert/strict';
import { EightBallRules } from '../src/gameplay/EightBallRules';
import { NineBallRules } from '../src/gameplay/NineBallRules';
import { PhysicsWorld } from '../src/physics/PhysicsWorld';
import { createEightBallRack, HEAD_STRING_X } from '../src/physics/TableConstants';
import { EquipmentManager } from '../src/equipment/EquipmentManager';
import { getEquipmentById } from '../src/equipment/EquipmentCatalog';
import { AchievementManager } from '../src/progression/AchievementManager';
import { DailyChallengeManager } from '../src/progression/DailyChallenge';
import { XPManager } from '../src/progression/XPManager';
import { BackupManager } from '../src/storage/BackupManager';
import { createDefaultSaveData, MigrationManager } from '../src/storage/MigrationManager';
import { TournamentManager } from '../src/tournament/TournamentManager';
import { ManualSignaling } from '../src/multiplayer/ManualSignaling';
import { validateIncomingPacket } from '../src/multiplayer/NetworkSync';
import { BallGroup } from '../src/types/game';

async function runTests() {
  console.log('1. Testing Rapier 3D PhysicsWorld...');
  const physics = new PhysicsWorld();
  await physics.init();
  physics.spawnBalls([{ id: 0, x: HEAD_STRING_X, z: 0 }, ...createEightBallRack()]);
  physics.applyCueStrike(0, 6.5, 0, 0.2);
  let moving = true;
  let steps = 0;
  while (moving && steps < 1200) {
    const res = physics.step(1 / 60);
    moving = res.anyMoving;
    steps++;
  }
  const report = physics.getShotReport();
  assert.ok(report.ballCollisions > 0, 'Break shot must collide with rack');
  assert.equal(moving, false, 'Balls must naturally settle to rest');
  physics.dispose();
  console.log('   OK (break collisions:', report.ballCollisions, ', settled in', steps, 'frames)');

  console.log('2. Testing 8-Ball & 9-Ball Rules...');
  const ebRes = EightBallRules.evaluateShot({
    activePlayer: 1,
    player1Group: BallGroup.OPEN,
    player2Group: BallGroup.OPEN,
    isBreakShot: false,
    remainingBallsBeforeShot: [1, 2, 8, 9, 10],
    pocketedEvents: [{ ballId: 2, pocket: { id: 0, name: 'TL', x: -1.28, z: -0.64, radius: 0.064, isCorner: true } }],
    collisionReport: {
      firstCueHitBallId: 2,
      cushionHitAfterContact: true,
      cueBallHitCushion: false,
      ballCollisions: 1,
      cushionCollisions: 1,
      maxImpactIntensity: 0.7,
    },
  });
  assert.equal(ebRes.foul, false);
  assert.equal(ebRes.player1Group, BallGroup.SOLIDS);
  assert.equal(ebRes.nextPlayer, 1);

  const nbFoul = NineBallRules.evaluateShot({
    activePlayer: 1,
    isBreakShot: false,
    isPushOutShot: false,
    remainingBallsBeforeShot: [2, 3, 9],
    pocketedEvents: [],
    collisionReport: {
      firstCueHitBallId: 3, // Wrong! Lowest is 2
      cushionHitAfterContact: true,
      cueBallHitCushion: false,
      ballCollisions: 1,
      cushionCollisions: 1,
      maxImpactIntensity: 0.5,
    },
  });
  assert.equal(nbFoul.foul, true);
  assert.equal(nbFoul.ballInHand, true);
  console.log('   OK');

  console.log('3. Testing Progression, Equipment Upgrades, Achievements & Daily...');
  const save = createDefaultSaveData();
  const baseStats = EquipmentManager.getEffectivePlayerStats(save);
  const upRes = EquipmentManager.upgradeItem(save, 'cue_wooden');
  assert.equal(upRes.ok, true);
  const afterStats = EquipmentManager.getEffectivePlayerStats(save);
  assert.ok(afterStats.aim > baseStats.aim, 'Upgrade must increase effective Aim stat');
  assert.equal(save.upgradeHistory.length, 1);

  const maple = getEquipmentById('cue_maple')!;
  save.profile.coins += 2000;
  assert.equal(EquipmentManager.purchaseItem(save, maple), true);

  XPManager.grantXP(save.profile, 5000);
  assert.ok(save.profile.level >= 10);

  save.profile.matchesPlayed = 1;
  save.profile.wins = 1;
  AchievementManager.syncProgress(save);
  assert.equal(AchievementManager.claimReward(save, 'ach_first_victory'), true);
  assert.equal(AchievementManager.claimReward(save, 'ach_first_victory'), false, 'Cannot double claim achievement');

  const d1 = DailyChallengeManager.markCompletedAndClaim(save, 1);
  assert.equal(d1.rewarded, true);
  const d2 = DailyChallengeManager.markCompletedAndClaim(save, 1);
  assert.equal(d2.rewarded, false, 'Cannot double claim Daily Challenge');
  console.log('   OK');

  console.log('4. Testing Tournament, Save Backup/Recovery & Signaling...');
  save.activeTournament = TournamentManager.createTournament('Tester', '8ball');
  for (let r = 0; r < 4; r++) {
    TournamentManager.recordPlayerMatchResult(save, true);
  }
  assert.equal(save.activeTournament.champion, true);
  assert.equal(save.profile.tournamentWins, 1);

  const exported = BackupManager.exportToJSON(save);
  const imported = BackupManager.validateAndImport(exported);
  assert.equal(imported.ok, true);
  const recovered = MigrationManager.migrateOrRecover({ profile: { coins: 'bad' } });
  assert.equal(recovered.profile.coins, 0);

  const sig = ManualSignaling.encode({ v: 1, type: 'offer', sdp: 'v=0...', hostName: 'Host', variant: '8ball' });
  const dec = ManualSignaling.decode(sig);
  assert.equal(dec.ok, true);
  assert.equal(validateIncomingPacket(JSON.stringify({ kind: 'shot_input', input: { aimAngle: 0, power: 5, spinX: 0, spinY: 0 } })), null, 'Out-of-bounds guest power must be rejected');
  console.log('   OK');

  console.log('ALL VERIFICATION CHECKS PASSED!');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
