import type {MapId,GameModeId} from './types';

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
  meridian_court: {
    name:'Meridian Fight Court', region:'Meridian Exhibition District',
    description:'Original urban arena · weathered paver forecourt, paneled exhibition halls and a city skyline. Local CS and Lone Wolf.',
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
