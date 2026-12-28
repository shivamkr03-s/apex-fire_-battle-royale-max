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
