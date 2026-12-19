import type { WeaponDef } from './catalog';

export type LootRarity = 'common' | 'rare' | 'epic' | 'mythic';
export type AttachmentKind = 'scope_2x' | 'scope_4x' | 'ext_mag' | 'foregrip';

export interface AttachmentDef {
  id: AttachmentKind;
  name: string;
  slot: 'scope' | 'mag' | 'grip';
  rarity: LootRarity;
  magBonus: number;
  spreadMult: number;
  adsFov: number;
}

export const ATTACHMENTS: Record<AttachmentKind, AttachmentDef> = {
  scope_2x: {
    id: 'scope_2x',
    name: '2x Tactical Scope',
    slot: 'scope',
    rarity: 'rare',
    magBonus: 0,
    spreadMult: 0.9,
    adsFov: 33,
  },
  scope_4x: {
    id: 'scope_4x',
    name: '4x Precision Scope',
    slot: 'scope',
    rarity: 'epic',
    magBonus: 0,
    spreadMult: 0.82,
    adsFov: 23,
  },
  ext_mag: {
    id: 'ext_mag',
    name: 'Extended Magazine',
    slot: 'mag',
    rarity: 'rare',
    magBonus: 12,
    spreadMult: 1.0,
    adsFov: 40,
  },
  foregrip: {
    id: 'foregrip',
    name: 'Angled Foregrip',
    slot: 'grip',
    rarity: 'epic',
    magBonus: 0,
    spreadMult: 0.72,
    adsFov: 40,
  },
};

export interface EquippedAttachments {
  scope?: AttachmentKind;
  mag?: AttachmentKind;
  grip?: AttachmentKind;
}

export interface BackpackItem {
  id: string;
  kind: 'medkit' | 'bandage' | 'gloo' | 'ammo' | 'attachment' | 'weapon' | 'armor';
  name: string;
  rarity: LootRarity;
  count: number;
  maxStack: number;
  weaponId?: string;
  attachmentKind?: AttachmentKind;
  armorLevel?: number;
}

export interface BackpackState {
  maxSlots: number;
  items: BackpackItem[];
}

export interface SafeZoneState {
  phase: number;
  centerX: number;
  centerZ: number;
  startCenterX: number;
  startCenterZ: number;
  endCenterX: number;
  endCenterZ: number;
  currentRadius: number;
  startRadius: number;
  targetRadius: number;
  shrinkDuration: number;
  shrinkElapsed: number;
  shrinkRate: number; // meters per second
  damagePerSecond: number;
  waitTimer: number;
  shrinking: boolean;
}

export interface PlanePath {
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  altitude: number;
  durationSec: number;
}

export interface ObstacleBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY: number;
  isGlooWall?: boolean;
  hp?: number;
}

export interface RankInfo {
  tier: string;
  points: number;
}

export interface MatchSummaryInput {
  mode: string;
  won: boolean;
  kills: number;
  damage: number;
  headshots: number;
  survivalSec: number;
}

export function calculateWeaponDamage(
  weapon: WeaponDef,
  distanceMeters: number,
  isHeadshot: boolean,
  vestLevel: number,
  helmetLevel: number,
  evoLevel: number = 1,
): number {
  const effectiveEvo = weapon.isEvo ? Math.max(1, Math.min(weapon.maxEvoLevel, evoLevel)) : 1;
  const evoBonus = 1 + (effectiveEvo - 1) * 0.03; // up to +18% at Lv.7

  // Distance falloff beyond 45% of max range, clamped to 52% min damage
  const falloffStart = weapon.range * 0.45;
  let distFactor = 1;
  if (distanceMeters > falloffStart) {
    const t = Math.min(1, (distanceMeters - falloffStart) / Math.max(1, weapon.range - falloffStart));
    distFactor = 1 - t * 0.48;
  }

  let raw = weapon.damage * evoBonus * distFactor;
  if (isHeadshot) {
    raw *= weapon.headshotMult;
  }

  // Armor mitigation reduced by weapon armor penetration
  const armorLevel = isHeadshot ? helmetLevel : vestLevel;
  const baseMitigation = armorLevel === 1 ? 0.18 : armorLevel === 2 ? 0.3 : armorLevel === 3 ? 0.42 : armorLevel >= 4 ? 0.52 : 0;
  const effectiveMitigation = baseMitigation * (1 - weapon.armorPen);
  const finalDmg = Math.max(1, Math.round(raw * (1 - effectiveMitigation)));
  return finalDmg;
}

export function applyWeaponAttachmentStats(
  weapon: WeaponDef,
  attachments: EquippedAttachments | undefined,
): { magSize: number; spread: number; adsFov: number } {
  let magSize = weapon.magSize;
  let spread = weapon.spread;
  let adsFov = weapon.category === 'sniper' ? 24 : weapon.category === 'marksman' ? 30 : 40;

  if (!attachments) return { magSize, spread, adsFov };
  if (attachments.mag) {
    const def = ATTACHMENTS[attachments.mag];
    if (def) magSize += def.magBonus;
  }
  if (attachments.grip) {
    const def = ATTACHMENTS[attachments.grip];
    if (def) spread *= def.spreadMult;
  }
  if (attachments.scope) {
    const def = ATTACHMENTS[attachments.scope];
    if (def) {
      spread *= def.spreadMult;
      adsFov = Math.min(adsFov, def.adsFov);
    }
  }
  return { magSize, spread, adsFov };
}

export function createBackpack(maxSlots: number = 10): BackpackState {
  return { maxSlots, items: [] };
}

export function addLootToBackpack(
  bp: BackpackState,
  incoming: BackpackItem,
): { next: BackpackState; added: boolean; reason?: string } {
  const items = bp.items.map((it) => ({ ...it }));
  let remaining = incoming.count;

  // Stack into matching existing slots first
  for (const existing of items) {
    if (
      existing.kind === incoming.kind &&
      existing.weaponId === incoming.weaponId &&
      existing.attachmentKind === incoming.attachmentKind &&
      existing.armorLevel === incoming.armorLevel &&
      existing.count < existing.maxStack
    ) {
      const space = existing.maxStack - existing.count;
      const take = Math.min(space, remaining);
      existing.count += take;
      remaining -= take;
      if (remaining <= 0) {
        return { next: { ...bp, items }, added: true };
      }
    }
  }

  // A pickup is atomic. A full pack must leave the whole stack on the ground.
  if (incoming.maxStack <= 0 || incoming.count <= 0 || remaining > (bp.maxSlots-items.length)*incoming.maxStack) {
    return { next:bp, added:false, reason:'Backpack full' };
  }
  let suffix = 0;
  while (remaining > 0) {
    let id = incoming.id;
    while (items.some(item => item.id === id)) id = incoming.id + '_' + ++suffix;
    const count = Math.min(remaining, incoming.maxStack);
    items.push({ ...incoming, id, count });
    remaining -= count;
  }
  return {next:{...bp, items},added:true};
}

export function consumeBackpackItem(
  bp: BackpackState,
  itemId: string,
  amount: number = 1,
): { next: BackpackState; consumed: number } {
  const items: BackpackItem[] = [];
  let consumed = 0;
  for (const it of bp.items) {
    if (it.id === itemId && consumed < amount) {
      const take = Math.min(it.count, amount - consumed);
      consumed += take;
      const left = it.count - take;
      if (left > 0) items.push({ ...it, count: left });
    } else {
      items.push({ ...it });
    }
  }
  return { next: { ...bp, items }, consumed };
}

export function applyHealingItem(
  hp: number,
  maxHp: number,
  kind: 'bandage' | 'medkit',
): { nextHp: number; healed: number } {
  if (hp <= 0 || hp >= maxHp) return { nextHp: hp, healed: 0 };
  if (kind === 'bandage') {
    const cap = Math.round(maxHp * 0.75); // Bandages heal up to 75% HP (150 of 200)
    if (hp >= cap) return { nextHp: hp, healed: 0 };
    const nextHp = Math.min(cap, hp + 22);
    return { nextHp, healed: nextHp - hp };
  }
  const nextHp = Math.min(maxHp, hp + 120);
  return { nextHp, healed: nextHp - hp };
}

function pickSubCircleCenter(
  cx: number,
  cz: number,
  currentRadius: number,
  nextRadius: number,
  rng: () => number,
): { x: number; z: number } {
  const maxOffset = Math.max(0, (currentRadius - nextRadius) * 0.78);
  const angle = rng() * Math.PI * 2;
  const dist = rng() * maxOffset;
  return {
    x: cx + Math.cos(angle) * dist,
    z: cz + Math.sin(angle) * dist,
  };
}

export function createInitialSafeZone(initialRadius: number, rng: () => number = Math.random): SafeZoneState {
  const targetRadius = Math.max(10, initialRadius * 0.65);
  const nextCenter = pickSubCircleCenter(0, 0, initialRadius, targetRadius, rng);
  const shrinkDuration = initialRadius>500 ? 66 : 28;
  return {
    phase: 1,
    centerX: 0,
    centerZ: 0,
    startCenterX: 0,
    startCenterZ: 0,
    endCenterX: nextCenter.x,
    endCenterZ: nextCenter.z,
    currentRadius: initialRadius,
    startRadius: initialRadius,
    targetRadius,
    shrinkDuration,
    shrinkElapsed: 0,
    shrinkRate: (initialRadius - targetRadius) / shrinkDuration,
    damagePerSecond: 2,
    waitTimer: initialRadius>500 ? 42 : 16,
    shrinking: false,
  };
}

export function stepSafeZone(
  zone: SafeZoneState,
  dt: number,
  rng: () => number = Math.random,
): SafeZoneState {
  const next = { ...zone };
  if (!next.shrinking) {
    next.waitTimer -= dt;
    if (next.waitTimer <= 0) {
      next.shrinking = true;
      next.waitTimer = 0;
      next.shrinkElapsed = 0;
    }
    return next;
  }

  next.shrinkElapsed = Math.min(next.shrinkDuration, next.shrinkElapsed + dt);
  const alpha = next.shrinkDuration > 0 ? Math.min(1, next.shrinkElapsed / next.shrinkDuration) : 1;
  next.currentRadius = next.startRadius + (next.targetRadius - next.startRadius) * alpha;
  next.centerX = next.startCenterX + (next.endCenterX - next.startCenterX) * alpha;
  next.centerZ = next.startCenterZ + (next.endCenterZ - next.startCenterZ) * alpha;

  if (alpha >= 1) {
    next.shrinking = false;
    next.phase = Math.min(6, next.phase + 1);
    next.startRadius = next.targetRadius;
    next.currentRadius = next.targetRadius;
    next.startCenterX = next.endCenterX;
    next.startCenterZ = next.endCenterZ;
    next.centerX = next.endCenterX;
    next.centerZ = next.endCenterZ;

    const nextTarget = next.phase === 6 ? 0 : Math.max(6, next.startRadius * 0.56);
    const sub = pickSubCircleCenter(next.startCenterX, next.startCenterZ, next.startRadius, nextTarget, rng);
    next.targetRadius = nextTarget;
    next.endCenterX = sub.x;
    next.endCenterZ = sub.z;
    next.shrinkDuration = Math.max(12, 26 - next.phase * 2,(next.startRadius-nextTarget)/5.2);
    next.shrinkElapsed = 0;
    next.shrinkRate = (next.startRadius - next.targetRadius) / next.shrinkDuration;
    next.damagePerSecond = [2, 5, 10, 16, 24, 34][Math.min(5, next.phase - 1)];
    next.waitTimer = Math.max(7, 15 - next.phase * 1.5);
  }
  return next;
}

export function isInsideSafeZone(x: number, z: number, zone: SafeZoneState): boolean {
  const dx = x - zone.centerX;
  const dz = z - zone.centerZ;
  return dx * dx + dz * dz <= zone.currentRadius * zone.currentRadius;
}

export function generatePlanePath(islandRadius: number, rng: () => number = Math.random): PlanePath {
  const angle = rng() * Math.PI * 2;
  const offsetPerp = (rng() - 0.5) * islandRadius * 0.42;
  const dirX = Math.cos(angle);
  const dirZ = Math.sin(angle);
  const perpX = -dirZ;
  const perpZ = dirX;
  const span = islandRadius * 1.15;

  return {
    startX: -dirX * span + perpX * offsetPerp,
    startZ: -dirZ * span + perpZ * offsetPerp,
    endX: dirX * span + perpX * offsetPerp,
    endZ: dirZ * span + perpZ * offsetPerp,
    altitude: islandRadius>500 ? 205 : 68,
    durationSec: islandRadius>500 ? 36 : 22,
  };
}

export function getPlanePositionAt(path: PlanePath, progress: number): { x: number; y: number; z: number; yaw: number } {
  const t = Math.max(0, Math.min(1, progress));
  const x = path.startX + (path.endX - path.startX) * t;
  const z = path.startZ + (path.endZ - path.startZ) * t;
  const yaw = Math.atan2(path.endX - path.startX, path.endZ - path.startZ);
  return { x, y: path.altitude, z, yaw };
}

export function canVaultObstacle(
  x: number,
  z: number,
  yaw: number,
  obstacles: ObstacleBox[],
  isGrounded: boolean,
): { canVault: boolean; targetX: number; targetY: number; targetZ: number } {
  if (!isGrounded) return { canVault: false, targetX: x, targetY: 0, targetZ: z };
  const probeDist = 1.05;
  const px = x + Math.sin(yaw) * probeDist;
  const pz = z + Math.cos(yaw) * probeDist;

  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    if (ob.hp !== undefined && ob.hp <= 0) continue;
    if (ob.maxY < 0.45 || ob.maxY > 1.85) continue;
    if (px >= ob.minX - 0.35 && px <= ob.maxX + 0.35 && pz >= ob.minZ - 0.35 && pz <= ob.maxZ + 0.35) {
      // Hop smoothly across thin walls/cover or onto crate top
      const thicknessX = ob.maxX - ob.minX;
      const thicknessZ = ob.maxZ - ob.minZ;
      const hopOver = Math.min(thicknessX, thicknessZ) <= 1.6;
      const clearDist = hopOver ? Math.min(thicknessX, thicknessZ) + 1.15 : 1.15;
      return {
        canVault: true,
        targetX: x + Math.sin(yaw) * clearDist,
        targetY: hopOver ? 0 : ob.maxY,
        targetZ: z + Math.cos(yaw) * clearDist,
      };
    }
  }
  return { canVault: false, targetX: x, targetY: 0, targetZ: z };
}

export function evaluateRoundOutcome(
  teamAAlive: number,
  teamBAlive: number,
  roundScoreA: number,
  roundScoreB: number,
  targetWins: number = 4,
): {
  roundEnded: boolean;
  roundWinner: 'A' | 'B' | null;
  nextScoreA: number;
  nextScoreB: number;
  matchWinner: 'A' | 'B' | null;
  cashRewardA: number;
  cashRewardB: number;
} {
  if (teamAAlive > 0 && teamBAlive > 0) {
    return {
      roundEnded: false,
      roundWinner: null,
      nextScoreA: roundScoreA,
      nextScoreB: roundScoreB,
      matchWinner: null,
      cashRewardA: 0,
      cashRewardB: 0,
    };
  }

  const roundWinner: 'A' | 'B' = teamBAlive <= 0 ? 'A' : 'B';
  const nextScoreA = roundWinner === 'A' ? roundScoreA + 1 : roundScoreA;
  const nextScoreB = roundWinner === 'B' ? roundScoreB + 1 : roundScoreB;
  const matchWinner: 'A' | 'B' | null =
    nextScoreA >= targetWins ? 'A' : nextScoreB >= targetWins ? 'B' : null;

  const roundNum = nextScoreA + nextScoreB;
  const winCash = Math.min(9999, 1800 + roundNum * 450);
  const loseCash = Math.min(9999, 1300 + roundNum * 350);

  return {
    roundEnded: true,
    roundWinner,
    nextScoreA,
    nextScoreB,
    matchWinner,
    cashRewardA: roundWinner === 'A' ? winCash : loseCash,
    cashRewardB: roundWinner === 'B' ? winCash : loseCash,
  };
}

export function canPurchaseItem(
  cash: number,
  price: number,
  ownedCount: number = 0,
  maxCount: number = 1,
): { allowed: boolean; reason?: string } {
  if (ownedCount >= maxCount) {
    return { allowed: false, reason: 'Maximum stack reached' };
  }
  if (cash < price) {
    return { allowed: false, reason: 'Insufficient CS Cash' };
  }
  return { allowed: true };
}

export function getEvoUpgradeCost(currentLevel: number): number {
  if (currentLevel >= 7) return 0;
  return currentLevel * 350;
}

export function upgradeEvoWeapon(
  currentLevel: number,
  maxLevel: number,
  diamonds: number,
): { success: boolean; nextLevel: number; nextDiamonds: number; cost: number; reason?: string } {
  if (currentLevel >= maxLevel) {
    return { success: false, nextLevel: currentLevel, nextDiamonds: diamonds, cost: 0, reason: 'Already MAX Level' };
  }
  const cost = getEvoUpgradeCost(currentLevel);
  if (diamonds < cost) {
    return { success: false, nextLevel: currentLevel, nextDiamonds: diamonds, cost, reason: 'Insufficient Diamonds' };
  }
  return {
    success: true,
    nextLevel: currentLevel + 1,
    nextDiamonds: diamonds - cost,
    cost,
  };
}

export function getRankTierName(points: number): string {
  if (points >= 4800) return 'Grandmaster';
  if (points >= 3200) return 'Heroic';
  if (points >= 2100) return 'Diamond IV';
  if (points >= 1500) return 'Platinum II';
  return 'Gold III';
}

export function calculateMatchRewards(input: MatchSummaryInput, currentRankPoints: number): {
  xpGained: number;
  goldGained: number;
  rankDelta: number;
  newRankPoints: number;
  newRankTier: string;
} {
  const xpGained = Math.round(120 + input.kills * 45 + input.damage * 0.08 + (input.won ? 180 : 50));
  const goldGained = Math.round(150 + input.kills * 60 + input.headshots * 30 + (input.won ? 250 : 60));
  const rankDelta = input.won
    ? Math.min(48, 22 + input.kills * 3 + Math.floor(input.damage / 500))
    : Math.max(-22, -16 + input.kills * 3);
  const newRankPoints = Math.max(0, currentRankPoints + rankDelta);
  return {
    xpGained,
    goldGained,
    rankDelta,
    newRankPoints,
    newRankTier: getRankTierName(newRankPoints),
  };
}

export function resolveCircleObstacleCollision(
  x: number,
  z: number,
  radius: number,
  obstacles: ObstacleBox[],
  arenaRadius: number,
  actorY: number = 0,
): { x: number; z: number } {
  let nx = x;
  let nz = z;

  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    if ((ob.hp !== undefined && ob.hp <= 0) || actorY >= ob.maxY - 0.15 || (ob.minY ?? 0) >= actorY + 1.76) continue;

    const closestX = Math.max(ob.minX, Math.min(nx, ob.maxX));
    const closestZ = Math.max(ob.minZ, Math.min(nz, ob.maxZ));
    const dx = nx - closestX;
    const dz = nz - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      if (distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        nx += (dx / dist) * push;
        nz += (dz / dist) * push;
      } else {
        // Inside box: push out via nearest edge
        const leftPen = Math.abs(nx - ob.minX);
        const rightPen = Math.abs(ob.maxX - nx);
        const topPen = Math.abs(nz - ob.minZ);
        const botPen = Math.abs(ob.maxZ - nz);
        const m = Math.min(leftPen, rightPen, topPen, botPen);
        if (m === leftPen) nx = ob.minX - radius;
        else if (m === rightPen) nx = ob.maxX + radius;
        else if (m === topPen) nz = ob.minZ - radius;
        else nz = ob.maxZ + radius;
      }
    }
  }

  // Keep inside arena bounds
  const rSq = nx * nx + nz * nz;
  const maxR = Math.max(4, arenaRadius - radius);
  if (rSq > maxR * maxR) {
    const r = Math.sqrt(rSq);
    nx = (nx / r) * maxR;
    nz = (nz / r) * maxR;
  }

  return { x: nx, z: nz };
}
