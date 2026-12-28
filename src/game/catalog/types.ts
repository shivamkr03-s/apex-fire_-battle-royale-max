export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';
export type ControlScheme = 'auto' | 'pc' | 'touch';
export type GameModeId = 'cs_ranked' | 'cs_casual' | 'br_ranked' | 'br_casual' | 'lone_wolf' | 'training' | 'custom';
export type MapId = 'coastal_village' | 'skydeck_arena' | 'mill_yard' | 'meridian_court' | 'emerald_island' | 'ember_coast' | 'suryagarh';

export type WeaponCategory = 'rifle' | 'marksman' | 'smg' | 'shotgun' | 'sniper' | 'pistol' | 'melee';
export type RarityTier = 'artifact' | 'mythic' | 'epic' | 'rare';

export interface CharacterHero {
  id: string;
  name: string;
  title: string;
  role: 'Rusher' | 'Sniper' | 'Support' | 'Flanker' | 'Medic' | 'Breacher';
  skillName: string;
  skillType: 'Active' | 'Passive';
  skillDesc: string;
  cooldownSec: number;
  skinTone: string;
  eyeColor: string;
  hairColor: string;
  hairStyle: 'bun' | 'spiky' | 'ponytail' | 'slick' | 'bob';
  defaultOutfitId: string;
}

export interface OutfitPieceColors {
  head?: { style: 'cap' | 'oni_gold' | 'oni_ice' | 'hair_only' | 'beret' | 'crown'; primary: string; accent: string };
  mask?: { style: 'bandana' | 'oni_jaw' | 'visor' | 'none'; primary: string; accent: string };
  top: { style: 'kimono' | 'hoodie' | 'turtleneck' | 'suit' | 'armor' | 'gi'; primary: string; secondary: string; accent: string; glow?: string };
  bottom: { style: 'cargo' | 'joggers' | 'plaid' | 'hakama'; primary: string; accent: string };
  shoes: { primary: string; accent: string };
  auraColor?: string;
}

export interface OutfitBundle {
  id: string;
  name: string;
  rarity: RarityTier;
  collectionTag: string;
  firstEditionCode?: string;
  colors: OutfitPieceColors;
}

export interface WeaponDef {
  id: string;
  name: string;
  skinName: string;
  category: WeaponCategory;
  rarity: RarityTier;
  isEvo: boolean;
  maxEvoLevel: number;
  damage: number;
  headshotMult: number;
  fireRate: number; // rounds per second
  range: number; // meters
  accuracy: number; // 0-100
  reloadTime: number; // seconds
  magSize: number;
  reserveAmmo: number;
  spread: number; // radians
  armorPen: number; // 0-1
  moveSpeedMult: number;
  price: number; // CS buy store price
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  silhouette: 'ar' | 'draco' | 'smg' | 'shotgun' | 'sniper' | 'pistol' | 'melee';
  unlockNote?: string;
}

export interface EmoteDef {
  id: string;
  name: string;
  rarity: RarityTier;
  durationSec: number;
  auraColor: string;
  animType: 'arrival' | 'lightning' | 'guitar' | 'flex' | 'heart' | 'spin' | 'salute';
}

export interface PetDef {
  id: string;
  name: string;
  species: 'kitsune' | 'cyber_pup' | 'falcon';
  primaryColor: string;
  accentColor: string;
}

export interface FriendEntry {
  uid: string;
  name: string;
  guild: string;
  level: number;
  rank: string;
  status: 'online' | 'in_match' | 'in_lobby';
  outfitId: string;
  characterId: string;
  weaponId: string;
}
