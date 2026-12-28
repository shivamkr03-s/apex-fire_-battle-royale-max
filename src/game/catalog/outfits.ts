import type {OutfitBundle} from './types';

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
    id:'ember_vanguard',name:'Ember Vanguard · Full Armor',rarity:'artifact',collectionTag:'V4 Original Ember Collection',
    colors:{
      head:{style:'cap',primary:'#61231d',accent:'#d17b35'},
      mask:{style:'visor',primary:'#211510',accent:'#d36a24'},
      top:{style:'armor',primary:'#722d22',secondary:'#282629',accent:'#bf925e'},
      bottom:{style:'cargo',primary:'#2d3036',accent:'#66534a'},
      shoes:{primary:'#292320',accent:'#ae733d'},auraColor:'#d96d24'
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
