import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildCombatWorld} from './worldBuilder';
import {buildMeridianCourt,meridianCourtBlocks,MERIDIAN_RADIUS} from './meridianCourt';
import {CombatEngine,type CombatHudSnapshot} from './CombatEngine';
import {readLobbyRoute,persistLobbyRoute} from '../lobby/route';
import {disposeTree} from '../animation/skin';
import type {PhotoSurface,ProceduralTexturePack} from './materials';

const tex=(name:string)=>{const t=new THREE.CanvasTexture({} as HTMLCanvasElement);t.name=name;return t;};
function pack(){
 const maps={sandstone:tex('sandstone'),cobble:tex('cobble'),wood:tex('wood'),grass:tex('grass'),
  tarmac:tex('tarmac'),contactShadow:tex('contact'),bumpNoise:tex('bump'),water:tex('water')};
 const coastalPhoto=Object.fromEntries(['whitePlaster','bluePlaster','palmBark'].map(k=>[k,{map:tex(k+'-photo'),normalMap:tex(k+'-normal'),roughnessMap:tex(k+'-roughness')}])) as NonNullable<ProceduralTexturePack['coastalPhoto']>;
 const foliage=tex('licensed-foliage');
 const photo=Object.fromEntries(['sandstone','tarmac','grass','cobble','concrete'].map(k=>{
  const surface:PhotoSurface={map:tex(k+'-photo'),normalMap:tex(k+'-normal'),roughnessMap:tex(k+'-roughness')};
  return [k,surface];
 })) as NonNullable<ProceduralTexturePack['photo']>;
 return {...maps,photo,coastalPhoto,foliage,dispose:()=>{Object.values(maps).forEach(m=>m.dispose());Object.values(photo).forEach(p=>Object.values(p).forEach(t=>t.dispose()));Object.values(coastalPhoto).forEach(p=>Object.values(p).forEach(t=>t.dispose()));foliage.dispose();}} satisfies ProceduralTexturePack;
}
function nearly(a:number,b:number){assert.ok(Math.abs(a-b)<.001,`${a} ≠ ${b}`);}

test('Meridian is a distinct real world with textured surfaces, bounded art and matching solid geometry',()=>{
 const material=pack(),world=buildCombatWorld('meridian_court',material);
 try{
  assert.equal(world.group.name,'meridian-fight-court');
  assert.equal(world.group.userData.originalMeridianCourt,true);
  assert.equal(world.group.userData.enamelPlaqueCount,4);
  assert.equal(world.obstacles.length,meridianCourtBlocks.length);
  assert.equal(world.arenaRadius,MERIDIAN_RADIUS);
  assert.equal(world.groundHeightAt(6,17),0);
  assert.deepEqual(world.lootSpots,[]);assert.deepEqual(world.vehicles,[]);
  assert.equal(world.spawnPointsA.length,4);assert.equal(world.spawnPointsB.length,4);
  assert.notEqual(world.group.getObjectByName('meridian-original-city-horizon'),undefined);
  const details=world.group.getObjectByName('meridian-facade-pbr-and-detail');
  assert.equal(details?.children.length,7);
  assert.ok(world.group.getObjectByName('meridian-iron-drainage') instanceof THREE.InstancedMesh);
  const asphalt=world.group.getObjectByName('meridian-weathered-asphalt') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
  assert.equal(asphalt.material.map,material.photo.tarmac.map);
  assert.equal(asphalt.material.normalMap,material.photo.tarmac.normalMap);
  for(const o of world.obstacles){
   const box=new THREE.Box3().setFromObject(o.mesh!);
   nearly(box.min.x,o.minX);nearly(box.max.x,o.maxX);
   nearly(box.min.z,o.minZ);nearly(box.max.z,o.maxZ);
   nearly(box.min.y,o.minY!);nearly(box.max.y,o.maxY);
  }
  let triangles=0,batches=0;
  world.group.traverse(n=>{
   if(n instanceof THREE.Mesh){
    batches++;
    assert.ok(Array.from(n.geometry.attributes.position.array).every(Number.isFinite),n.name);
    const mult=n instanceof THREE.InstancedMesh?n.count:1;
    triangles+=(n.geometry.index?.count??n.geometry.attributes.position.count)/3*mult;
   }
  });
  assert.ok(batches<=78,`render batches ${batches}`);
  assert.ok(triangles<=70000,`geometry triangles ${triangles}`);
  console.log(`Meridian geometry: ${world.obstacles.length} solids, ${batches} meshes, ${triangles} instanced triangles.`);
 }finally{disposeTree(world.group);material.dispose();}
});

test('Meridian uses photographed plaster and roof surfaces, recessed arches and modeled within-footprint foliage',()=>{
 const material=pack(),world=buildMeridianCourt(material);
 try{
  const white=world.group.getObjectByName('meridian-hall-1-1')!,blue=world.group.getObjectByName('meridian-hall-1--1')!;
  const w=white.getObjectByName('meridian-recessed-photographic-wall') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
  const b=blue.getObjectByName('meridian-recessed-photographic-wall') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
  assert.equal(w.material.map,material.coastalPhoto.whitePlaster.map);
  assert.equal(w.material.normalMap,material.coastalPhoto.whitePlaster.normalMap);
  assert.equal(b.material.map,material.coastalPhoto.bluePlaster.map);
  const roof=white.getObjectByName('meridian-photographic-roof-deck') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
  assert.equal(roof.material.map,material.photo.tarmac.map);
  const arch=world.group.getObjectByName('meridian-modeled-arched-window-relief') as THREE.InstancedMesh;
  const pane=world.group.getObjectByName('meridian-arched-opaque-glazing') as THREE.InstancedMesh;
  assert.ok(arch.geometry instanceof THREE.ExtrudeGeometry);
  assert.equal((arch.geometry.parameters.shapes as THREE.Shape).holes.length,1);
  assert.ok(pane.count>=96);
  assert.equal(arch.count,pane.count);
  const vegetation=world.group.getObjectByName('meridian-modeled-botanical-planters')!;
  assert.equal(vegetation.userData.bladeCount,360);
  const blades=vegetation.getObjectByName('meridian-curved-3d-leaves') as THREE.Mesh;
  const leafy=vegetation.getObjectByName('meridian-licensed-photographic-leaf-mass') as THREE.InstancedMesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
  assert.equal(leafy.material.map,material.foliage);assert.equal(leafy.material.alphaTest,.43);
  const bb=new THREE.Box3().setFromObject(blades);
  assert.ok(bb.min.y>.35&&bb.max.y<=.921&&bb.max.y-bb.min.y>.36,'real modeled vertical leaf profile');
  const planters=meridianCourtBlocks.filter(b=>b.style==='planter');
  const p=blades.geometry.attributes.position;
  for(let i=0;i<p.count;i++)assert.ok(planters.some(b=>Math.abs(p.getX(i)-b.x)<=b.width/2&&Math.abs(p.getZ(i)-b.z)<=b.depth/2));
  assert.ok(world.group.getObjectByName('meridian-standing-seam-roof-relief') instanceof THREE.InstancedMesh);
  const foundation=world.group.getObjectByName('meridian-distant-city-foundation')!;
  const box=new THREE.Box3().setFromObject(foundation);
  assert.ok(box.max.y<0);
  assert.ok(box.max.x>MERIDIAN_RADIUS*2);
  assert.ok(!world.obstacles.some(o=>o.id==='meridian-distant-city-foundation'));
 }finally{disposeTree(world.group);material.dispose();}
});

test('all eight new arena start positions occupy one connected walkable region with exact obstacle footprints',()=>{
 const material=pack(),world=buildMeridianCourt(material);
 try{
  const walk=(x:number,z:number)=>Math.hypot(x,z)<world.arenaRadius-.9&&!world.obstacles.some(o=>x>=o.minX-.6&&x<=o.maxX+.6&&z>=o.minZ-.6&&z<=o.maxZ+.6);
  const spawns=[...world.spawnPointsA,...world.spawnPointsB];
  assert.ok(spawns.every(s=>walk(s.x,s.z)));
  const pending:Array<[number,number]>=[[-6,29]];
  const seen=new Set<string>();
  while(pending.length){
   const [x,z]=pending.pop()!;const key=x+','+z;
   if(seen.has(key)||!walk(x,z))continue;
   seen.add(key);
   for(const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1]])pending.push([x+dx,z+dz]);
  }
  assert.ok(spawns.every(s=>seen.has(s.x+','+s.z)),'every starting position can reach the same navigable component');
  assert.ok(seen.size>2400,'large connected playable floor');
 }finally{disposeTree(world.group);material.dispose();}
});

test('existing local match engine launches Meridian in 4v4 and in 1v1 using existing phases',()=>{
 for(const mode of ['cs_casual','cs_ranked','lone_wolf'] as const){
  let hud!:CombatHudSnapshot;
  const engine=new CombatEngine(null,{mode,mapId:'meridian_court',playerName:'Test',characterId:'phantom',
   outfitId:'golden_oni',primaryWeaponId:'m4a1_draco',evoLevel:1,graphicsPreset:'low',sensitivity:1,sfxVolume:0,onHudUpdate:v=>hud=v,onMatchFinished:()=>{}});
  try{
   assert.equal(engine['world'].group.name,'meridian-fight-court');
   assert.equal(hud.mode,mode);
   assert.equal(engine['combatants'].length,mode==='lone_wolf'?2:8);
   if(mode!=='lone_wolf'){assert.equal(hud.phase,'buy');engine.skipBuyPhase();}
   engine.advanceSimulation(1);assert.equal(hud.phase,'active');
   assert.equal(engine['player'].dropState,'landed');
   assert.ok(engine['player'].position.length()<MERIDIAN_RADIUS);
  }finally{engine.dispose();}
 }
});

test('new local route round-trips while old saved route IDs are preserved',()=>{
 let saved='cs_ranked/coastal_village';
 const storage={getItem:()=>saved,setItem:(_key:string,value:string)=>{saved=value}};
 assert.deepEqual(readLobbyRoute(storage),{mode:'cs_ranked',map:'coastal_village'});
 persistLobbyRoute({mode:'cs_casual',map:'meridian_court'},storage);
 assert.equal(saved,'cs_casual/meridian_court');
 assert.deepEqual(readLobbyRoute(storage),{mode:'cs_casual',map:'meridian_court'});
});
