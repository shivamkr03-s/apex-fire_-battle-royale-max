import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildCoastalStreetFurniture,coastalStreetLayout} from './coastalStreetFurniture';
import {streetscapeLayout} from './tropicalStreetscape';
import {buildCombatWorld} from './worldBuilder';
import type {ProceduralTexturePack} from './materials';

test('street lamps, signs and drains use already-safe verges or paving and deterministic spacing',()=>{
 const layout=streetscapeLayout([],[]),places=coastalStreetLayout(layout);
 assert.deepEqual(places,coastalStreetLayout(layout));
 assert.ok(places.lamps.length>=14&&places.lamps.length<=24);
 assert.equal(places.signs.length,4);
 assert.ok(places.drains.length>=16&&places.drains.length<=26);
 for(const p of [...places.lamps,...places.signs]){
  assert.ok(layout.beds.some(b=>p.x>b.x0+.15&&p.x<b.x1-.15&&p.z>b.z0+.15&&p.z<b.z1-.15));
  assert.ok(Math.abs(p.x)>10&&Math.abs(p.z)>8);
 }
 for(const p of places.drains){
  assert.ok(layout.walks.some(b=>p.x>b.x0+.2&&p.x<b.x1-.2&&p.z>b.z0+.32&&p.z<b.z1-.32));
  assert.ok(Math.abs(p.x)>6.5&&Math.abs(p.z)>8);
 }
});
test('original 3D street kit is five bounded native meshes, no dynamic lights or shadow passes',()=>{
 const places=coastalStreetLayout(streetscapeLayout([],[])),g=buildCoastalStreetFurniture(places);
 assert.equal(g.children.length,5);assert.equal(g.userData.airHidden,true);
 let triangles=0;
 for(const m of g.children as THREE.InstancedMesh[]){
  assert.ok(m.isInstancedMesh);assert.equal(m.castShadow,false);
  const box=m.boundingBox!; assert.ok(box.min.y>=.02);
  assert.ok(box.max.y<4.5);
  triangles+=(m.geometry.index!.count/3)*m.count;
 }
 assert.ok(triangles<30000&&triangles>5000);
});
test('actual island map contains a bounded visual kit with all existing obstacles, routes and loot unmodified',()=>{
 const tex=new THREE.CanvasTexture({} as HTMLCanvasElement);
 const pack:ProceduralTexturePack={sandstone:tex,cobble:tex,wood:tex,grass:tex,tarmac:tex,contactShadow:tex,bumpNoise:tex,water:tex,dispose:()=>tex.dispose()};
 const world=buildCombatWorld('emerald_island',pack),g=world.group.getObjectByName('coastal-street-furniture')!;
 const layout=streetscapeLayout(world.obstacles,[...world.lootSpots.map(s=>s.position),...world.vehicles.map(v=>v.position)]);
 const places=coastalStreetLayout(layout);
 assert.equal(g.userData.lampCount,places.lamps.length);
 assert.equal(g.userData.signCount,places.signs.length);
 assert.ok(places.lamps.length>7&&places.drains.length>7);
 assert.ok(!world.obstacles.some(o=>o.id.includes('street-furniture')));
 for(const p of [...places.lamps,...places.signs]){
  assert.ok(!world.obstacles.some(o=>p.x>o.minX&&p.x<o.maxX&&p.z>o.minZ&&p.z<o.maxZ));
  assert.ok(!world.lootSpots.some(o=>Math.hypot(p.x-o.position.x,p.z-o.position.z)<1));
 }
});
