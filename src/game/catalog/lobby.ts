import type {EmoteDef,PetDef,FriendEntry} from './types';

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
