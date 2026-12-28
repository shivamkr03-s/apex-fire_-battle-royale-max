export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';
export type ControlScheme = 'auto' | 'pc' | 'touch';
export type GameModeId = 'cs_ranked' | 'cs_casual' | 'br_ranked' | 'br_casual' | 'lone_wolf' | 'training' | 'custom';
export type MapId = 'coastal_village' | 'skydeck_arena' | 'mill_yard' | 'emerald_island' | 'ember_coast' | 'suryagarh';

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

export const CHARACTERS: CharacterHero[] = [
  {
    id: 'phantom',
    name: 'Kael "Phantom"',
    title: 'Shadow Striker',
    role: 'Rusher',
    skillName: 'Crimson Overdrive',
    skillType: 'Active',
    skillDesc: 'Boosts sprint speed by 22% and fire rate by 10% for 6s.',
    cooldownSec: 25,
    skinTone: '#d9a484',
    eyeColor: '#2a1d17',
    hairColor: '#e2e8f0',
    hairStyle: 'bun',
    defaultOutfitId: 'phantom_turtleneck',
  },
  {
    id: 'kira',
    name: 'Riya "Valkyrie"',
    title: 'Desert Hawk',
    role: 'Flanker',
    skillName: 'Gale Step',
    skillType: 'Active',
    skillDesc: 'Rapid tactical dash and instant 25 EP shield regeneration.',
    cooldownSec: 20,
    skinTone: '#e5b89b',
    eyeColor: '#3b2416',
    hairColor: '#f59e0b',
    hairStyle: 'ponytail',
    defaultOutfitId: 'street_racer',
  },
  {
    id: 'ryder',
    name: 'Rex "Oni"',
    title: 'Iron Bushido',
    role: 'Breacher',
    skillName: 'Oni Fury',
    skillType: 'Passive',
    skillDesc: 'Restores 35 HP and +15% reload speed on every knockdown.',
    cooldownSec: 0,
    skinTone: '#c98e6b',
    eyeColor: '#1e1b18',
    hairColor: '#1f2937',
    hairStyle: 'spiky',
    defaultOutfitId: 'golden_oni',
  },
  {
    id: 'sora',
    name: 'Abhi "Frost"',
    title: 'Arcane Tactician',
    role: 'Sniper',
    skillName: 'Zero Focus',
    skillType: 'Passive',
    skillDesc: 'Reduces recoil spread by 28% while aiming down sights.',
    cooldownSec: 0,
    skinTone: '#d4a383',
    eyeColor: '#0ea5e9',
    hairColor: '#cbd5e1',
    hairStyle: 'spiky',
    defaultOutfitId: 'indigo_sorcerer',
  },
  {
    id: 'titan',
    name: 'Vance "Aegis"',
    title: 'Vanguard Commander',
    role: 'Support',
    skillName: 'Bastion Wall',
    skillType: 'Active',
    skillDesc: 'Deploys reinforced Flux Walls with +40% durability.',
    cooldownSec: 18,
    skinTone: '#9e6b4f',
    eyeColor: '#291f1a',
    hairColor: '#0f172a',
    hairStyle: 'slick',
    defaultOutfitId: 'nightmare_crimson',
  },
];

export const OUTFIT_BUNDLES: OutfitBundle[] = [
  {
    id: 'golden_oni',
    name: 'Elite Way of the Bushido',
    rarity: 'mythic',
    collectionTag: 'S2 Legacy Vault',
    firstEditionCode: 'NO.00018',
    colors: {
      head: { style: 'oni_gold', primary: '#1e293b', accent: '#facc15' },
      mask: { style: 'oni_jaw', primary: '#0f172a', accent: '#eab308' },
      top: { style: 'kimono', primary: '#0f172a', secondary: '#eab308', accent: '#f8fafc', glow: '#f59e0b' },
      bottom: { style: 'hakama', primary: '#0f172a', accent: '#facc15' },
      shoes: { primary: '#1e293b', accent: '#facc15' },
      auraColor: '#f59e0b',
    },
  },
  {
    id: 'elite_streets',
    name: 'Elite Streets (Hip-Hop)',
    rarity: 'mythic',
    collectionTag: 'S2 Street Icon',
    firstEditionCode: 'NO.00002',
    colors: {
      head: { style: 'cap', primary: '#111827', accent: '#facc15' },
      mask: { style: 'bandana', primary: '#f8fafc', accent: '#1e293b' },
      top: { style: 'hoodie', primary: '#111827', secondary: '#facc15', accent: '#fbbf24', glow: '#f59e0b' },
      bottom: { style: 'joggers', primary: '#111827', accent: '#facc15' },
      shoes: { primary: '#09090b', accent: '#facc15' },
      auraColor: '#eab308',
    },
  },
  {
    id: 'phantom_turtleneck',
    name: 'Phantom Turtleneck',
    rarity: 'epic',
    collectionTag: 'Signature Lobby',
    colors: {
      head: { style: 'hair_only', primary: '#e2e8f0', accent: '#facc15' },
      mask: { style: 'bandana', primary: '#18181b', accent: '#facc15' },
      top: { style: 'turtleneck', primary: '#111827', secondary: '#27272a', accent: '#ef4444', glow: '#f97316' },
      bottom: { style: 'joggers', primary: '#0f172a', accent: '#84cc16' },
      shoes: { primary: '#f8fafc', accent: '#18181b' },
      auraColor: '#f97316',
    },
  },
  {
    id: 'nightmare_crimson',
    name: 'Nightmare Crimson',
    rarity: 'artifact',
    collectionTag: 'First Edition',
    firstEditionCode: 'NO.99999+',
    colors: {
      head: { style: 'hair_only', primary: '#f8fafc', accent: '#ef4444' },
      mask: { style: 'visor', primary: '#09090b', accent: '#ef4444' },
      top: { style: 'suit', primary: '#09090b', secondary: '#991b1b', accent: '#ef4444', glow: '#ef4444' },
      bottom: { style: 'joggers', primary: '#09090b', accent: '#ef4444' },
      shoes: { primary: '#991b1b', accent: '#f8fafc' },
      auraColor: '#ef4444',
    },
  },
  {
    id: 'midnight_watcher',
    name: 'Midnight Watcher',
    rarity: 'artifact',
    collectionTag: 'First Edition',
    firstEditionCode: 'NO.99999+',
    colors: {
      head: { style: 'hair_only', primary: '#e0f2fe', accent: '#38bdf8' },
      mask: { style: 'bandana', primary: '#0c4a6e', accent: '#38bdf8' },
      top: { style: 'suit', primary: '#0f172a', secondary: '#0284c7', accent: '#38bdf8', glow: '#06b6d4' },
      bottom: { style: 'joggers', primary: '#0f172a', accent: '#38bdf8' },
      shoes: { primary: '#0284c7', accent: '#f8fafc' },
      auraColor: '#06b6d4',
    },
  },
  {
    id: 'frosted_samurai',
    name: 'Frosted Samurai',
    rarity: 'mythic',
    collectionTag: 'Incubator Legacy',
    firstEditionCode: 'NO.00364',
    colors: {
      head: { style: 'oni_ice', primary: '#1e1b4b', accent: '#38bdf8' },
      mask: { style: 'oni_jaw', primary: '#0284c7', accent: '#e0f2fe' },
      top: { style: 'armor', primary: '#f8fafc', secondary: '#4c1d95', accent: '#38bdf8', glow: '#8b5cf6' },
      bottom: { style: 'hakama', primary: '#1e1b4b', accent: '#38bdf8' },
      shoes: { primary: '#0f172a', accent: '#38bdf8' },
      auraColor: '#38bdf8',
    },
  },
  {
    id: 'indigo_sorcerer',
    name: 'Indigo Sorcerer',
    rarity: 'mythic',
    collectionTag: 'Collab Vault',
    colors: {
      head: { style: 'hair_only', primary: '#f1f5f9', accent: '#ef4444' },
      mask: { style: 'oni_jaw', primary: '#0f172a', accent: '#dc2626' },
      top: { style: 'suit', primary: '#1e3a8a', secondary: '#172554', accent: '#f8fafc', glow: '#60a5fa' },
      bottom: { style: 'joggers', primary: '#172554', accent: '#3b82f6' },
      shoes: { primary: '#f8fafc', accent: '#1e3a8a' },
      auraColor: '#3b82f6',
    },
  },
  {
    id:'coast_ranger',name:'Suryagarh Ranger (Realistic Rig)',rarity:'epic',collectionTag:'Coastal Guard',
    colors:{
      head:{style:'hair_only',primary:'#201916',accent:'#433427'},
      top:{style:'hoodie',primary:'#466553',secondary:'#95623f',accent:'#d8bd88',glow:'#875735'},
      bottom:{style:'plaid',primary:'#384444',accent:'#b79c71'},
      shoes:{primary:'#422e26',accent:'#806849'},auraColor:'#e8b875'
    }
  },
  {
    id: 'street_racer',
    name: 'Vibe Up Street',
    rarity: 'epic',
    collectionTag: 'Booyah Squad',
    colors: {
      head: { style: 'hair_only', primary: '#fbbf24', accent: '#14b8a6' },
      mask: { style: 'none', primary: '#000000', accent: '#000000' },
      top: { style: 'hoodie', primary: '#0d9488', secondary: '#ea580c', accent: '#f8fafc', glow: '#14b8a6' },
      bottom: { style: 'plaid', primary: '#334155', accent: '#f8fafc' },
      shoes: { primary: '#dc2626', accent: '#f8fafc' },
      auraColor: '#14b8a6',
    },
  },
  {
    id: 'flame_martial',
    name: 'Flame Martial Gi',
    rarity: 'epic',
    collectionTag: 'Arena Brawler',
    colors: {
      head: { style: 'hair_only', primary: '#ef4444', accent: '#f97316' },
      mask: { style: 'oni_jaw', primary: '#f8fafc', accent: '#dc2626' },
      top: { style: 'gi', primary: '#ea580c', secondary: '#facc15', accent: '#7c2d12', glow: '#f97316' },
      bottom: { style: 'hakama', primary: '#f8fafc', accent: '#0f172a' },
      shoes: { primary: '#18181b', accent: '#f97316' },
      auraColor: '#f97316',
    },
  },
  {
    id: 'royal_sentinel',
    name: 'Desert Pharaoh Sentinel',
    rarity: 'artifact',
    collectionTag: 'Desert Ring',
    colors: {
      head: { style: 'crown', primary: '#f59e0b', accent: '#38bdf8' },
      mask: { style: 'visor', primary: '#1e293b', accent: '#facc15' },
      top: { style: 'armor', primary: '#f8fafc', secondary: '#d97706', accent: '#0284c7', glow: '#facc15' },
      bottom: { style: 'cargo', primary: '#1e293b', accent: '#f59e0b' },
      shoes: { primary: '#d97706', accent: '#f8fafc' },
      auraColor: '#facc15',
    },
  },
  {
    id:'field_operator',name:'Field Operator Mk I (Hero-specific Realistic Rig)',rarity:'epic',collectionTag:'V3 Operator Lab',
    colors:{
      head:{style:'cap',primary:'#343c36',accent:'#616858'},
      mask:{style:'none',primary:'#343c36',accent:'#343c36'},
      top:{style:'armor',primary:'#3d4939',secondary:'#596345',accent:'#282e28'},
      bottom:{style:'cargo',primary:'#4b5043',accent:'#292e27'},
      shoes:{primary:'#2c302a',accent:'#1b1c18'},
    }
  },
  {
    id:'arctic_specter',name:'Arctic Specter · Full Armor',rarity:'mythic',collectionTag:'V4 Original Sealed Suit',
    colors:{
      head:{style:'cap',primary:'#617583',accent:'#acbfc6'},
      mask:{style:'visor',primary:'#142630',accent:'#508b92'},
      top:{style:'armor',primary:'#657986',secondary:'#303b44',accent:'#a8b9bf'},
      bottom:{style:'cargo',primary:'#323e49',accent:'#526773'},
      shoes:{primary:'#22292f',accent:'#3e4c55'},auraColor:'#508b92'
    }
  },
];

export const WEAPONS: WeaponDef[] = [
  {
    id: 'm4a1_draco',
    name: 'M4A1',
    skinName: 'Infernal Draco',
    category: 'rifle',
    rarity: 'artifact',
    isEvo: true,
    maxEvoLevel: 7,
    damage: 32,
    headshotMult: 3.1,
    fireRate: 8.5,
    range: 75,
    accuracy: 84,
    reloadTime: 1.8,
    magSize: 30,
    reserveAmmo: 150,
    spread: 0.024,
    armorPen: 0.25,
    moveSpeedMult: 0.94,
    price: 1600,
    primaryColor: '#b91c1c',
    secondaryColor: '#18181b',
    glowColor: '#f97316',
    silhouette: 'draco',
    unlockNote: 'Special Elimination Notifications & Crimson Dragon Wing VFX',
  },
  {
    id: 'ak47_blue_draco',
    name: 'AK47',
    skinName: 'Blue Flame Draco',
    category: 'rifle',
    rarity: 'artifact',
    isEvo: true,
    maxEvoLevel: 7,
    damage: 38,
    headshotMult: 3.3,
    fireRate: 7.4,
    range: 72,
    accuracy: 76,
    reloadTime: 2.0,
    magSize: 30,
    reserveAmmo: 150,
    spread: 0.032,
    armorPen: 0.32,
    moveSpeedMult: 0.92,
    price: 1700,
    primaryColor: '#0284c7',
    secondaryColor: '#0f172a',
    glowColor: '#38bdf8',
    silhouette: 'draco',
    unlockNote: 'Blue Dragon Flame Aura & Bonus Damage vs Flux Walls',
  },
  {
    id: 'an94_howler',
    name: 'AN94',
    skinName: 'Evil Howler',
    category: 'rifle',
    rarity: 'mythic',
    isEvo: false,
    maxEvoLevel: 1,
    damage: 36,
    headshotMult: 3.2,
    fireRate: 7.8,
    range: 70,
    accuracy: 80,
    reloadTime: 1.9,
    magSize: 32,
    reserveAmmo: 160,
    spread: 0.026,
    armorPen: 0.28,
    moveSpeedMult: 0.93,
    price: 1000,
    primaryColor: '#6d28d9',
    secondaryColor: '#18181b',
    glowColor: '#c084fc',
    silhouette: 'ar',
  },
  {
    id: 'groza_pop',
    name: 'GROZA-X',
    skinName: 'Bang! Popblaster',
    category: 'rifle',
    rarity: 'artifact',
    isEvo: true,
    maxEvoLevel: 7,
    damage: 39,
    headshotMult: 3.3,
    fireRate: 8.8,
    range: 78,
    accuracy: 86,
    reloadTime: 1.75,
    magSize: 34,
    reserveAmmo: 170,
    spread: 0.02,
    armorPen: 0.35,
    moveSpeedMult: 0.95,
    price: 2600,
    primaryColor: '#06b6d4',
    secondaryColor: '#ec4899',
    glowColor: '#facc15',
    silhouette: 'ar',
  },
  {
    id: 'xm8_guardian',
    name: 'XM8',
    skinName: 'Destiny Guardian',
    category: 'rifle',
    rarity: 'artifact',
    isEvo: true,
    maxEvoLevel: 7,
    damage: 35,
    headshotMult: 3.1,
    fireRate: 8.6,
    range: 74,
    accuracy: 88,
    reloadTime: 1.7,
    magSize: 28,
    reserveAmmo: 140,
    spread: 0.018,
    armorPen: 0.26,
    moveSpeedMult: 0.96,
    price: 1600,
    primaryColor: '#f8fafc',
    secondaryColor: '#0284c7',
    glowColor: '#facc15',
    silhouette: 'ar',
  },
  {
    id: 'scar_megalodon',
    name: 'SCAR-II',
    skinName: 'Megalodon Alpha',
    category: 'rifle',
    rarity: 'artifact',
    isEvo: true,
    maxEvoLevel: 7,
    damage: 34,
    headshotMult: 3.0,
    fireRate: 8.2,
    range: 72,
    accuracy: 83,
    reloadTime: 1.85,
    magSize: 30,
    reserveAmmo: 150,
    spread: 0.023,
    armorPen: 0.24,
    moveSpeedMult: 0.94,
    price: 1400,
    primaryColor: '#dc2626',
    secondaryColor: '#27272a',
    glowColor: '#ef4444',
    silhouette: 'draco',
  },
  {
    id: 'm60_dreambreaker',
    name: 'M60-III',
    skinName: 'Dreambreaker',
    category: 'rifle',
    rarity: 'artifact',
    isEvo: true,
    maxEvoLevel: 7,
    damage: 37,
    headshotMult: 2.9,
    fireRate: 9.2,
    range: 68,
    accuracy: 74,
    reloadTime: 2.5,
    magSize: 60,
    reserveAmmo: 240,
    spread: 0.036,
    armorPen: 0.35,
    moveSpeedMult: 0.87,
    price: 1600,
    primaryColor: '#e2e8f0',
    secondaryColor: '#1e293b',
    glowColor: '#38bdf8',
    silhouette: 'ar',
    unlockNote: 'Extra damage when firing at Flux Walls',
  },
  {
    id: 'mp40_chromasonic',
    name: 'MP40',
    skinName: 'Chromasonic',
    category: 'smg',
    rarity: 'artifact',
    isEvo: true,
    maxEvoLevel: 7,
    damage: 24,
    headshotMult: 2.7,
    fireRate: 13.5,
    range: 36,
    accuracy: 72,
    reloadTime: 1.5,
    magSize: 28,
    reserveAmmo: 180,
    spread: 0.04,
    armorPen: 0.15,
    moveSpeedMult: 1.0,
    price: 1800,
    primaryColor: '#7c3aed',
    secondaryColor: '#0f172a',
    glowColor: '#f43f5e',
    silhouette: 'smg',
  },
  {
    id: 'p90_gilded',
    name: 'P90',
    skinName: 'Gilded Corrosion',
    category: 'smg',
    rarity: 'mythic',
    isEvo: false,
    maxEvoLevel: 1,
    damage: 23,
    headshotMult: 2.6,
    fireRate: 12.2,
    range: 42,
    accuracy: 78,
    reloadTime: 1.65,
    magSize: 50,
    reserveAmmo: 200,
    spread: 0.034,
    armorPen: 0.18,
    moveSpeedMult: 0.99,
    price: 1300,
    primaryColor: '#d97706',
    secondaryColor: '#1e293b',
    glowColor: '#fbbf24',
    silhouette: 'smg',
  },
  {
    id: 'm1014_scorpio',
    name: 'M1014',
    skinName: 'Scorpio Shatter',
    category: 'shotgun',
    rarity: 'artifact',
    isEvo: true,
    maxEvoLevel: 7,
    damage: 112,
    headshotMult: 2.1,
    fireRate: 2.1,
    range: 18,
    accuracy: 60,
    reloadTime: 2.1,
    magSize: 7,
    reserveAmmo: 35,
    spread: 0.075,
    armorPen: 0.25,
    moveSpeedMult: 0.96,
    price: 1500,
    primaryColor: '#991b1b',
    secondaryColor: '#09090b',
    glowColor: '#f59e0b',
    silhouette: 'shotgun',
  },
  {
    id: 'm1887_fury',
    name: 'M1887',
    skinName: 'Crimson Double',
    category: 'shotgun',
    rarity: 'mythic',
    isEvo: false,
    maxEvoLevel: 1,
    damage: 135,
    headshotMult: 2.2,
    fireRate: 1.8,
    range: 17,
    accuracy: 64,
    reloadTime: 1.6,
    magSize: 2,
    reserveAmmo: 24,
    spread: 0.065,
    armorPen: 0.42,
    moveSpeedMult: 0.98,
    price: 1800,
    primaryColor: '#dc2626',
    secondaryColor: '#e2e8f0',
    glowColor: '#f97316',
    silhouette: 'shotgun',
  },
  {
    id: 'awm_duke',
    name: 'AWM-Y',
    skinName: 'Duke Swallowtail',
    category: 'sniper',
    rarity: 'mythic',
    isEvo: false,
    maxEvoLevel: 1,
    damage: 155,
    headshotMult: 2.5,
    fireRate: 0.9,
    range: 140,
    accuracy: 98,
    reloadTime: 2.4,
    magSize: 5,
    reserveAmmo: 25,
    spread: 0.004,
    armorPen: 0.65,
    moveSpeedMult: 0.88,
    price: 2200,
    primaryColor: '#b91c1c',
    secondaryColor: '#facc15',
    glowColor: '#f59e0b',
    silhouette: 'sniper',
  },
  {
    id: 'woodpecker_prowler',
    name: 'WOODPECKER',
    skinName: 'Majestic Prowler',
    category: 'marksman',
    rarity: 'epic',
    isEvo: false,
    maxEvoLevel: 1,
    damage: 68,
    headshotMult: 3.1,
    fireRate: 3.2,
    range: 95,
    accuracy: 91,
    reloadTime: 1.9,
    magSize: 12,
    reserveAmmo: 60,
    spread: 0.012,
    armorPen: 0.55,
    moveSpeedMult: 0.93,
    price: 1700,
    primaryColor: '#ca8a04',
    secondaryColor: '#18181b',
    glowColor: '#fde047',
    silhouette: 'sniper',
  },
  {
    id: 'm500_seahorse',
    name: 'M500',
    skinName: 'Seahorse Prime',
    category: 'pistol',
    rarity: 'mythic',
    isEvo: false,
    maxEvoLevel: 1,
    damage: 54,
    headshotMult: 3.6,
    fireRate: 2.8,
    range: 65,
    accuracy: 90,
    reloadTime: 1.4,
    magSize: 6,
    reserveAmmo: 48,
    spread: 0.014,
    armorPen: 0.3,
    moveSpeedMult: 1.03,
    price: 400,
    primaryColor: '#0ea5e9',
    secondaryColor: '#f8fafc',
    glowColor: '#38bdf8',
    silhouette: 'pistol',
    unlockNote: 'Prime Gift Scoped Revolver · 2x Damage & Reload Speed',
  },
  {
    id: 'usp2_tactical',
    name: 'USP-2',
    skinName: 'Dual Strike',
    category: 'pistol',
    rarity: 'rare',
    isEvo: false,
    maxEvoLevel: 1,
    damage: 28,
    headshotMult: 2.8,
    fireRate: 6.5,
    range: 35,
    accuracy: 80,
    reloadTime: 1.2,
    magSize: 18,
    reserveAmmo: 90,
    spread: 0.025,
    armorPen: 0.15,
    moveSpeedMult: 1.04,
    price: 500,
    primaryColor: '#334155',
    secondaryColor: '#0284c7',
    glowColor: '#38bdf8',
    silhouette: 'pistol',
  },
  {
    id: 'scythe_grim',
    name: 'Scythe',
    skinName: 'Obsidian Void',
    category: 'melee',
    rarity: 'mythic',
    isEvo: false,
    maxEvoLevel: 1,
    damage: 95,
    headshotMult: 1.5,
    fireRate: 1.8,
    range: 3.2,
    accuracy: 100,
    reloadTime: 0.1,
    magSize: 1,
    reserveAmmo: 1,
    spread: 0,
    armorPen: 0.5,
    moveSpeedMult: 1.08,
    price: 0,
    primaryColor: '#7e22ce',
    secondaryColor: '#09090b',
    glowColor: '#a855f7',
    silhouette: 'melee',
  },
];

export const EMOTES: EmoteDef[] = [
  { id: 'arrival_inferno', name: 'Arrival Inferno', rarity: 'artifact', durationSec: 3.5, auraColor: '#f97316', animType: 'arrival' },
  { id: 'lightning_strike', name: 'Sky Thunder', rarity: 'mythic', durationSec: 3.0, auraColor: '#38bdf8', animType: 'lightning' },
  { id: 'guitar_jam', name: 'Acoustic Vibe', rarity: 'epic', durationSec: 4.0, auraColor: '#facc15', animType: 'guitar' },
  { id: 'booyah_flex', name: 'Booyah Champion', rarity: 'mythic', durationSec: 3.2, auraColor: '#eab308', animType: 'flex' },
  { id: 'heart_toss', name: 'Squad Heart', rarity: 'epic', durationSec: 2.8, auraColor: '#f43f5e', animType: 'heart' },
  { id: 'shadow_spin', name: 'Draco Summon', rarity: 'artifact', durationSec: 3.4, auraColor: '#22c55e', animType: 'spin' },
  { id: 'victory_salute', name: 'Prime 8 Crown', rarity: 'artifact', durationSec: 3.0, auraColor: '#f59e0b', animType: 'salute' },
];

export const PETS: PetDef[] = [
  { id: 'kitsune_cub', name: 'Mochi Kitsune', species: 'kitsune', primaryColor: '#f8fafc', accentColor: '#ef4444' },
  { id: 'cyber_pup', name: 'Volt Shiba', species: 'cyber_pup', primaryColor: '#f59e0b', accentColor: '#38bdf8' },
  { id: 'desert_falcon', name: 'Horus Falcon', species: 'falcon', primaryColor: '#d97706', accentColor: '#facc15' },
];

export const FRIENDS_SEED: FriendEntry[] = [
  { uid: '151300401', name: 'RiyA | FF !!', guild: 'NITIN | ARMY', level: 79, rank: 'Heroic', status: 'online', outfitId: 'street_racer', characterId: 'kira', weaponId: 'ak47_blue_draco' },
  { uid: '151300882', name: 'Rex | KINGDOM', guild: 'AS_KINGDOM', level: 66, rank: 'Diamond IV', status: 'online', outfitId: 'flame_martial', characterId: 'ryder', weaponId: 'mp40_chromasonic' },
  { uid: '138999125', name: 'ABHIII', guild: 'SOLO_KNIGHTS', level: 45, rank: 'Platinum III', status: 'online', outfitId: 'indigo_sorcerer', characterId: 'sora', weaponId: 'm60_dreambreaker' },
  { uid: '151300219', name: 'KARAN | FF', guild: 'NITIN | ARMY', level: 74, rank: 'Heroic', status: 'in_lobby', outfitId: 'midnight_watcher', characterId: 'titan', weaponId: 'scar_megalodon' },
  { uid: '151300914', name: 'SPEEDY | FF', guild: 'NITIN | ARMY', level: 71, rank: 'Diamond II', status: 'in_match', outfitId: 'nightmare_crimson', characterId: 'phantom', weaponId: 'groza_pop' },
  { uid: '151300550', name: 'GyanHunter', guild: 'DESERT_ELITE', level: 68, rank: 'Diamond I', status: 'online', outfitId: 'elite_streets', characterId: 'ryder', weaponId: 'm1014_scorpio' },
];

export const GAME_MODES: Array<{
  id: GameModeId;
  name: string;
  subtitle: string;
  badge: string;
  defaultMap: MapId;
  maxPlayers: number;
  accent: string;
}> = [
  { id: 'cs_ranked', name: 'CS-RANKED', subtitle: '4v4 Tactical Squad · Best of 7', badge: 'S36', defaultMap: 'coastal_village', maxPlayers: 8, accent: '#f59e0b' },
  { id: 'br_ranked', name: 'Battle Royale', subtitle: '50-Player Plane Drop · Loot & Safe Zone', badge: '50P', defaultMap: 'suryagarh', maxPlayers: 50, accent: '#ef4444' },
  { id: 'br_casual', name: 'Coast Casual', subtitle: 'Unranked · 50 combatants', badge: 'BR', defaultMap: 'ember_coast', maxPlayers: 50, accent: '#38bdf8' },
  { id: 'cs_casual', name: 'CLASH SQUAD', subtitle: '4v4 Quick Arena · Random Maps', badge: '4V4', defaultMap: 'skydeck_arena', maxPlayers: 8, accent: '#38bdf8' },
  { id: 'lone_wolf', name: 'LONE WOLF', subtitle: '1v1 Iron Cage Duel · High Stakes', badge: '1V1', defaultMap: 'mill_yard', maxPlayers: 2, accent: '#a855f7' },
  { id: 'training', name: 'TRAINING GROUND', subtitle: 'Free Range · Targets & Vehicles', badge: 'FREE', defaultMap: 'emerald_island', maxPlayers: 10, accent: '#22c55e' },
  { id: 'custom', name: 'CUSTOM ROOM', subtitle: '1v1 / 4v4 · Custom Rules & Ammo', badge: 'ROOM', defaultMap: 'coastal_village', maxPlayers: 8, accent: '#ec4899' },
];

export const MAPS_INFO: Record<MapId, { name: string; region: string; description: string }> = {
  coastal_village: {
    name: 'Saltwind Village',
    region: 'Southern Keys',
    description: 'Stilt dock houses, ocean pier, wooden crates, and flanking rooftops.',
  },
  skydeck_arena: {
    name: 'Solara Skydeck',
    region: 'Solara District',
    description: 'Tiered futuristic plaza with elevated central tree atrium and holographic cover.',
  },
  mill_yard: {
    name: 'Mill & Factory Yard',
    region: 'Industrial Sector',
    description: 'Ochre warehouses, shipping containers, overhead gantry, and tight CQB lanes.',
  },
  suryagarh: {name:'Suryagarh Island',region:'Indian Ocean',description:'2.5 km · 25 districts, royal fort, railway, farms and coastal roads.'},
  ember_coast: {
    name: 'Ember Coast', region:'Eastern archipelago',
    description:'2 km island · 15 districts, forests, rooftop routes and supply depots.',
  },
  emerald_island: {
    name: 'Emerald Atoll',
    region: 'Tropical Archipelago',
    description: 'Full Battle Royale island with military compound, village, forest, vehicles, and safe zone.',
  },
};
