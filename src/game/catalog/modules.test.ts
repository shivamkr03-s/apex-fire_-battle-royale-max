import test from 'node:test';
import assert from 'node:assert/strict';
import * as facade from '../catalog';
import * as rules from '../rules';
import {CHARACTERS} from './characters';
import {OUTFIT_BUNDLES} from './outfits';
import {WEAPONS} from './weapons';
import {MAPS_INFO,GAME_MODES} from './maps';
import {EMOTES,PETS,FRIENDS_SEED} from './lobby';
import {createBackpack,addLootToBackpack} from '../rules/inventory';
import {createInitialSafeZone} from '../rules/battleRoyale';
import {evaluateRoundOutcome} from '../rules/rounds';
import {calculateMatchRewards} from '../rules/progression';

test('direct modular catalogs share exactly the same record objects as compatibility imports',()=>{
 for(const [a,b] of [[CHARACTERS,facade.CHARACTERS],[OUTFIT_BUNDLES,facade.OUTFIT_BUNDLES],[WEAPONS,facade.WEAPONS],[MAPS_INFO,facade.MAPS_INFO],[GAME_MODES,facade.GAME_MODES],[EMOTES,facade.EMOTES],[PETS,facade.PETS],[FRIENDS_SEED,facade.FRIENDS_SEED]])assert.equal(a,b);
 for(const entries of [CHARACTERS,OUTFIT_BUNDLES,WEAPONS,GAME_MODES,EMOTES,PETS])assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
 assert.ok(CHARACTERS.every(h=>OUTFIT_BUNDLES.some(o=>o.id===h.defaultOutfitId)));
 assert.ok(GAME_MODES.every(m=>Object.hasOwn(MAPS_INFO,m.defaultMap)));
});
test('inventory, match, zone and progression facades preserve the exact functions',()=>{
 assert.equal(rules.createBackpack,createBackpack);assert.equal(rules.addLootToBackpack,addLootToBackpack);
 assert.equal(rules.createInitialSafeZone,createInitialSafeZone);assert.equal(rules.evaluateRoundOutcome,evaluateRoundOutcome);assert.equal(rules.calculateMatchRewards,calculateMatchRewards);
});
