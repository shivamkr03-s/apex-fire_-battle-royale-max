import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildLootVisual,updateLootDetail,lootDetailPolicy} from './lootVisual';
import {buildCombatWorld,type LootSpot,type BuiltWorld} from './worldBuilder';
import {CombatEngine,type Combatant,type CombatHudSnapshot} from './CombatEngine';

const kinds=['medkit','bandage','armor','gloo','ammo','attachment','weapon','supply_drop'] as const;
const tris=(o:THREE.Mesh)=>o.geometry.index!.count/3;
test('eight original props have bounded, shared geometry and identical two visible rendering meshes',()=>{
 const shape=new Set<string>();
 for(const kind of kinds){
  const a=buildLootVisual(kind,'rare'),b=buildLootVisual(kind,'mythic');
  const low=a.getObjectByName('loot-budget') as THREE.Mesh,high=a.getObjectByName('loot-detail') as THREE.Mesh;
  assert.equal(tris(low),12);assert.ok(low.visible&&!high.visible);
  assert.equal(low.geometry,(b.getObjectByName('loot-budget') as THREE.Mesh).geometry);
  assert.equal(high.geometry,(b.getObjectByName('loot-detail') as THREE.Mesh).geometry);
  assert.ok(tris(high)>12&&tris(high)<1600,kind+': '+tris(high));
  assert.ok([...(high.geometry.getAttribute('position').array)].every(Number.isFinite));
  const box=new THREE.Box3().setFromObject(high);
  assert.ok(box.min.y>=0&&box.max.y<=(kind==='supply_drop'?1.51:.5));
  assert.ok(box.max.x-box.min.x<=(kind==='supply_drop'?1.51:.8));
  shape.add(high.geometry.getAttribute('position').array.toString());
  assert.equal(a.children.filter(c=>c.visible).length,2);
  assert.ok(a.getObjectByName(kind==='supply_drop'?'loot-beacon':'loot-rarity'));
 }
 assert.equal(shape.size,kinds.length);
});
test('all real maps retain the original loot identities and strictly cap near detail; collected items never reappear',()=>{
 const t=new THREE.CanvasTexture({} as HTMLCanvasElement);
 const tex={sandstone:t,cobble:t,wood:t,grass:t,tarmac:t,contactShadow:t,bumpNoise:t,water:t,dispose:()=>{}};
 for(const map of ['emerald_island','ember_coast','suryagarh'] as const){
  const w=buildCombatWorld(map,tex),ids=w.lootSpots.map(l=>l.id);
  const pos=w.lootSpots[0].position.clone();
  const count=updateLootDetail(w.lootSpots,pos,'ultra',false,false);
  assert.ok(count>0&&count<=24);
  for(const l of w.lootSpots){const detail=l.mesh.getObjectByName('loot-detail')!;const low=l.mesh.getObjectByName('loot-budget')!;assert.equal(Number(detail.visible)+Number(low.visible),1);}
  assert.equal(updateLootDetail(w.lootSpots,pos,'ultra',true,false),0);
  assert.deepEqual(ids,w.lootSpots.map(l=>l.id));
 }
 const staged:LootSpot[]=Array.from({length:40},(_,i)=>({id:String(i),position:new THREE.Vector3(i/20,0,0),kind:'medkit',rarity:'rare',label:'Medkit',collected:i===0,mesh:buildLootVisual('medkit','rare')}));
 staged[0].mesh.visible=false;
 for(const p of ['low','medium','high','ultra'] as const){
  assert.equal(updateLootDetail(staged,new THREE.Vector3(),p,false,false),lootDetailPolicy(p,false,false).budget);
  assert.equal(staged[0].mesh.visible,false);assert.equal(staged[0].mesh.getObjectByName('loot-detail')!.visible,false);
 }
});
test('actual training pickup still collects nearby original medical supply, hides both LODs at the root',()=>{
 let hud!:CombatHudSnapshot;
 const engine=new CombatEngine(null,{mode:'training',mapId:'emerald_island',playerName:'Test',characterId:'phantom',outfitId:'field_operator',primaryWeaponId:'m4a1_draco',evoLevel:1,graphicsPreset:'low',sensitivity:1,sfxVolume:0,onHudUpdate:s=>hud=s,onMatchFinished:()=>{}});
 const state=engine as unknown as {player:Combatant;world:BuiltWorld};
 try{
  const spot=state.world.lootSpots.find(l=>l.kind==='medkit'&&state.world.vehicles.every(v=>v.position.distanceTo(l.position)>5));
  assert.ok(spot);state.player.position.copy(spot.position);
  updateLootDetail(state.world.lootSpots,state.player.position,'high',false,false);
  assert.equal(spot.mesh.getObjectByName('loot-detail')?.visible,true);
  engine.triggerInteract();engine.advanceSimulation(1);
  assert.equal(spot.collected,true);assert.equal(spot.mesh.visible,false);
  updateLootDetail(state.world.lootSpots,state.player.position,'high',false,false);
  assert.equal(spot.mesh.visible,false);assert.equal(spot.mesh.getObjectByName('loot-detail')?.visible,false);assert.ok(hud);
 }finally{engine.dispose();}
});
