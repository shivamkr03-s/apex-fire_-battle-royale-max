/** Compatibility facade. Static catalogs own their records; consumers can use
 * domain-specific imports without changing any existing IDs or saved data. */
export type * from './catalog/types.ts';
export {CHARACTERS} from './catalog/characters.ts';
export {OUTFIT_BUNDLES} from './catalog/outfits.ts';
export {WEAPONS} from './catalog/weapons.ts';
export {EMOTES,PETS,FRIENDS_SEED} from './catalog/lobby.ts';
export {GAME_MODES,MAPS_INFO} from './catalog/maps.ts';
