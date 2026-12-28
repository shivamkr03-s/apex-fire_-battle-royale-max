import test from 'node:test';
import assert from 'node:assert/strict';
import {readLobbyRoute,persistLobbyRoute,LOBBY_ROUTE_KEY} from './route';
import {loadPresets,persistPresets,LOADOUT_STORAGE_KEY} from './loadoutPresets';
import {createDefaultProfile,normalizeProfile,PROFILE_STORAGE_KEY} from '../profile';
import {CHARACTERS} from '../catalog/characters';
import {OUTFIT_BUNDLES} from '../catalog/outfits';
import {WEAPONS} from '../catalog/weapons';
import {PETS} from '../catalog/lobby';

const storage=()=>{const map=new Map<string,string>();return {map,getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);}};};
test('lobby route storage preserves old IDs and key; malformed routes fall back safely',()=>{
 const mem=storage();assert.equal(LOBBY_ROUTE_KEY,'apex.route');
 assert.deepEqual(readLobbyRoute(mem),{mode:'br_ranked',map:'suryagarh'});
 persistLobbyRoute({mode:'training',map:'emerald_island'},mem);
 assert.equal(mem.map.get('apex.route'),'training/emerald_island');
 assert.deepEqual(readLobbyRoute(mem),{mode:'training',map:'emerald_island'});
 mem.setItem('apex.route','custom/emerald_island');assert.deepEqual(readLobbyRoute(mem),{mode:'br_ranked',map:'suryagarh'});
});
test('existing three-slot inventory loadout format and profile key survive split, including original new armor record',()=>{
 const mem=storage(),kit={characterId:CHARACTERS[0].id,outfitId:OUTFIT_BUNDLES.find(o=>o.id==='ember_vanguard')!.id,weaponId:WEAPONS[0].id,petId:PETS[0].id};
 assert.equal(LOADOUT_STORAGE_KEY,'apex.presets');assert.equal(PROFILE_STORAGE_KEY,'apex_fire_offline_v2');
 assert.ok(persistPresets({'2':kit},mem));assert.deepEqual(loadPresets(mem),{'2':kit});
 mem.setItem(LOADOUT_STORAGE_KEY,JSON.stringify({'1':{...kit,outfitId:'not-valid'},'2':kit,'4':kit}));
 assert.deepEqual(loadPresets(mem),{'2':kit});
 const p=normalizeProfile({...createDefaultProfile(),equippedOutfitId:kit.outfitId,gold:4321});
 assert.equal(p.equippedOutfitId,kit.outfitId);assert.equal(p.gold,4321);
 assert.equal(persistPresets({'2':kit},{setItem:()=>{throw Error('quota')}}),false);
});
