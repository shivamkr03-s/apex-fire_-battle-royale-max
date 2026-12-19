import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAPONS } from './catalog';
import {
  addLootToBackpack,
  applyHealingItem,
  applyWeaponAttachmentStats,
  calculateMatchRewards,
  calculateWeaponDamage,
  canPurchaseItem,
  canVaultObstacle,
  consumeBackpackItem,
  createBackpack,
  createInitialSafeZone,
  evaluateRoundOutcome,
  generatePlanePath,
  getPlanePositionAt,
  isInsideSafeZone,
  resolveCircleObstacleCollision,
  stepSafeZone,
  upgradeEvoWeapon,
} from './rules';

test('calculateWeaponDamage scales headshot, armor mitigation, distance falloff, and Evo level', () => {
  const m4 = WEAPONS.find((w) => w.id === 'm4a1_draco')!;
  const bodyCloseLv1 = calculateWeaponDamage(m4, 10, false, 0, 0, 1);
  const headCloseLv1 = calculateWeaponDamage(m4, 10, true, 0, 0, 1);
  const bodyVest3 = calculateWeaponDamage(m4, 10, false, 3, 0, 1);
  const bodyCloseLv7 = calculateWeaponDamage(m4, 10, false, 0, 0, 7);
  const bodyFar = calculateWeaponDamage(m4, m4.range, false, 0, 0, 1);

  assert.equal(bodyCloseLv1, 32);
  assert.ok(headCloseLv1 > bodyCloseLv1 * 2.5);
  assert.ok(bodyVest3 < bodyCloseLv1);
  assert.ok(bodyCloseLv7 > bodyCloseLv1);
  assert.ok(bodyFar < bodyCloseLv1);
});

test('safe zone waits then shrinks toward sub-circle center and advances phase', () => {
  let zone = createInitialSafeZone(100, () => 0.4);
  assert.equal(zone.phase, 1);
  assert.equal(zone.shrinking, false);
  const endDistFromCenter = Math.hypot(zone.endCenterX, zone.endCenterZ);
  assert.ok(endDistFromCenter <= zone.currentRadius - zone.targetRadius + 0.01);

  zone = stepSafeZone(zone, 20, () => 0.4);
  assert.equal(zone.shrinking, true);

  for (let i = 0; i < 40; i++) {
    zone = stepSafeZone(zone, 1, () => 0.4);
  }
  assert.ok(zone.phase >= 2);
  assert.ok(zone.currentRadius < 100);
  assert.equal(isInsideSafeZone(zone.centerX, zone.centerZ, zone), true);
  assert.equal(isInsideSafeZone(500, 500, zone), false);
});

test('backpack stacks items up to maxSlots and healing enforces bandage cap vs medkit full heal', () => {
  let bp = createBackpack(2);
  let res = addLootToBackpack(bp, {
    id: 'bandage',
    kind: 'bandage',
    name: 'Bandage',
    rarity: 'common',
    count: 3,
    maxStack: 5,
  });
  assert.equal(res.added, true);
  bp = res.next;

  // Should stack onto existing bandage slot
  res = addLootToBackpack(bp, {
    id: 'bandage',
    kind: 'bandage',
    name: 'Bandage',
    rarity: 'common',
    count: 2,
    maxStack: 5,
  });
  assert.equal(res.added, true);
  assert.equal(res.next.items.length, 1);
  assert.equal(res.next.items[0].count, 5);
  bp = res.next;

  // Fill 2nd slot
  res = addLootToBackpack(bp, {
    id: 'medkit',
    kind: 'medkit',
    name: 'Medkit',
    rarity: 'rare',
    count: 1,
    maxStack: 3,
  });
  assert.equal(res.added, true);
  bp = res.next;

  // 3rd unique slot rejected when full
  const full = addLootToBackpack(bp, {
    id: 'gloo',
    kind: 'gloo',
    name: 'Gloo Wall',
    rarity: 'epic',
    count: 1,
    maxStack: 5,
  });
  assert.equal(full.added, false);

  const consumed = consumeBackpackItem(bp, 'medkit', 1);
  assert.equal(consumed.consumed, 1);
  assert.equal(consumed.next.items.length, 1);

  const bandHeal = applyHealingItem(140, 200, 'bandage');
  assert.equal(bandHeal.nextHp, 150); // capped at 75% (150)
  const medHeal = applyHealingItem(60, 200, 'medkit');
  assert.equal(medHeal.nextHp, 180);
});

test('weapon attachments modify magSize, spread, and ADS FOV', () => {
  const m4 = WEAPONS.find((w) => w.id === 'm4a1_draco')!;
  const base = applyWeaponAttachmentStats(m4, {});
  const kitted = applyWeaponAttachmentStats(m4, {
    scope: 'scope_4x',
    mag: 'ext_mag',
    grip: 'foregrip',
  });
  assert.ok(kitted.magSize > base.magSize);
  assert.ok(kitted.spread < base.spread);
  assert.ok(kitted.adsFov < base.adsFov);
});

test('plane flight path crosses island and canVaultObstacle detects low walls', () => {
  const path = generatePlanePath(120, () => 0.25);
  const start = getPlanePositionAt(path, 0);
  const end = getPlanePositionAt(path, 1);
  assert.ok(Math.hypot(end.x - start.x, end.z - start.z) > 200);
  assert.equal(start.y, 68);

  const obs = [
    { id: 'low_wall', minX: -2, maxX: 2, minZ: 0.6, maxZ: 1.4, maxY: 1.3 },
    { id: 'tall_wall', minX: -2, maxX: 2, minZ: 3.0, maxZ: 5.0, maxY: 4.5 },
  ];
  const vOk = canVaultObstacle(0, 0, 0, obs, true);
  assert.equal(vOk.canVault, true);
  assert.ok(vOk.targetZ > 1.4);

  const vNo = canVaultObstacle(0, 2.5, 0, obs, true);
  assert.equal(vNo.canVault, false);
});

test('evaluateRoundOutcome awards round win, match BOOYAH at 4 wins, and CS cash', () => {
  const mid = evaluateRoundOutcome(2, 2, 1, 1, 4);
  assert.equal(mid.roundEnded, false);

  const winRound = evaluateRoundOutcome(3, 0, 3, 2, 4);
  assert.equal(winRound.roundEnded, true);
  assert.equal(winRound.roundWinner, 'A');
  assert.equal(winRound.nextScoreA, 4);
  assert.equal(winRound.matchWinner, 'A');
  assert.ok(winRound.cashRewardA > winRound.cashRewardB);
});

test('canPurchaseItem and upgradeEvoWeapon enforce currency and caps', () => {
  assert.equal(canPurchaseItem(1000, 1000, 0, 1).allowed, true);
  assert.equal(canPurchaseItem(900, 1000, 0, 1).allowed, false);
  assert.equal(canPurchaseItem(2000, 300, 3, 3).allowed, false);

  const up = upgradeEvoWeapon(1, 7, 1000);
  assert.equal(up.success, true);
  assert.equal(up.nextLevel, 2);
  assert.equal(up.nextDiamonds, 650);

  const maxed = upgradeEvoWeapon(7, 7, 99999);
  assert.equal(maxed.success, false);
});

test('resolveCircleObstacleCollision pushes actor cleanly out of obstacles and arena boundary', () => {
  const obs = [{ id: 'box1', minX: 0, maxX: 4, minZ: 0, maxZ: 4, maxY: 3 }];
  const pushed = resolveCircleObstacleCollision(0.2, 2, 0.5, obs, 40, 0);
  assert.ok(pushed.x <= 0 - 0.5 + 0.001);

  const clamped = resolveCircleObstacleCollision(100, 0, 0.5, [], 40, 0);
  assert.ok(Math.hypot(clamped.x, clamped.z) <= 39.51);
});

test('calculateMatchRewards computes XP, Gold, and Heroic/Grandmaster rank progression', () => {
  const res = calculateMatchRewards(
    { mode: 'cs_ranked', won: true, kills: 8, damage: 3200, headshots: 5, survivalSec: 260 },
    3180,
  );
  assert.ok(res.xpGained > 500);
  assert.ok(res.goldGained > 700);
  assert.equal(res.newRankTier, 'Heroic');
});
