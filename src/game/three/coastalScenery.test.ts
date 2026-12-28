import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCoastalWater,animateCoastalWater} from './coastalWater';
import {buildIslandRoadNetwork,islandRoadSegments} from './roadNetwork';
import {coastSites,sunSites,elevation} from './coast';
import {buildCombatWorld} from './worldBuilder';
import type {ProceduralTexturePack} from './materials';
import {getLandChart} from '../mapCartography';

test('original depth-tinted ocean has the same bounds, upward normals, world UVs and lightweight breakers',()=>{
 const tex=new THREE.Texture();const group=createCoastalWater(139,834,tex);
 assert.equal(group.children.length,2);
 const ocean=group.getObjectByName('depth-tinted-ocean') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
 const pos=ocean.geometry.attributes.position,uv=ocean.geometry.attributes.uv,colors=ocean.geometry.attributes.color,norm=ocean.geometry.attributes.normal;
 let min=Infinity,max=0;
 for(let i=0;i<pos.count;i++){
  const r=Math.hypot(pos.getX(i),pos.getZ(i));min=Math.min(min,r);max=Math.max(max,r);
  assert.ok(Math.abs(uv.getX(i)-pos.getX(i)/18)<.00001);
  assert.ok(norm.getY(i)>.99);
 }
 assert.ok(Math.abs(min-139)<.001&&Math.abs(max-834)<.001);
 assert.ok(ocean.geometry.index!.count/3<4000);
 assert.notDeepEqual([colors.getX(0),colors.getY(0),colors.getZ(0)],[colors.getX(pos.count-1),colors.getY(pos.count-1),colors.getZ(pos.count-1)]);
 assert.equal(ocean.material.bumpMap,tex);assert.equal(ocean.material.vertexColors,true);
 const foam=group.getObjectByName('shore-breakers') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>;
 assert.ok(foam.userData.airHidden);assert.equal(foam.geometry.attributes.color.itemSize,4);
 assert.equal(foam.material.transparent,true);assert.equal(foam.material.depthWrite,false);
 assert.ok(foam.geometry.index!.count/3<1600);
 const old=foam.scale.x;animateCoastalWater(group,2);assert.notEqual(foam.scale.x,old);
 assert.ok(Math.abs(foam.scale.x-1)*139<.5);assert.ok(foam.material.opacity>.4&&foam.material.opacity<.9);
});
test('roads retain previous map footprints, use world-space PBR and bounded flat paint batches',()=>{
 for(const [id,extended,sun,sites,count,extent] of [
  ['emerald_island',false,false,coastSites,2,114],
  ['ember_coast',true,false,coastSites,15,940],
  ['suryagarh',true,true,sunSites,27,1200],
 ] as const){
  const seg=islandRoadSegments(extended,sun,sites);
  assert.equal(seg.length,count);assert.deepEqual(seg.slice(0,2),[{axis:'x',start:-extent,end:extent,fixed:0,width:10},{axis:'z',start:-extent,end:extent,fixed:0,width:10}]);
  const map=new THREE.Texture(),normalMap=new THREE.Texture(),roughnessMap=new THREE.Texture();
  const material=new THREE.MeshStandardMaterial({map,normalMap,roughnessMap});
  const road=buildIslandRoadNetwork(seg,material);
  assert.equal(road.children.length,2);assert.equal(road.userData.surfaceTriangles,count*2);
  const asphalt=road.getObjectByName('road-photo-asphalt') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
  assert.equal(asphalt.material.map,map);assert.equal(asphalt.material.normalMap,normalMap);assert.equal(asphalt.material.roughnessMap,roughnessMap);
  assert.equal(material.vertexColors,false);
  assert.ok(road.userData.paintTriangles>0&&road.userData.paintTriangles<7500);
  const p=asphalt.geometry.attributes.position,uv=asphalt.geometry.attributes.uv,n=asphalt.geometry.attributes.normal;
  for(let i=0;i<p.count;i++){
   assert.ok(Math.abs(uv.getX(i)-p.getX(i)/5)<.00002);
   assert.ok(n.getY(i)>.99);
   assert.ok(p.getY(i)>0&&p.getY(i)<.05);
  }
  if(extended)for(const s of seg){const mid=(s.start+s.end)/2;assert.ok(elevation(s.axis==='x'?mid:s.fixed,s.axis==='x'?s.fixed:mid,sun)<.001);}
  assert.equal((getLandChart(id).roads.match(/M/g)||[]).length,count);
 }
});
test('real four coastal worlds integrate water, all BR roads and keep gameplay surfaces unchanged',()=>{
 const map=new THREE.CanvasTexture({} as HTMLCanvasElement);
 const tex:ProceduralTexturePack={sandstone:map,cobble:map,wood:map,grass:map,tarmac:map,contactShadow:map,bumpNoise:map,water:map,dispose:()=>map.dispose()};
 for(const [id,inner,outer] of [['emerald_island',139,834],['ember_coast',990,1685],['suryagarh',1255,1950],['coastal_village',60,Math.hypot(200,200)]] as const){
  const world=buildCombatWorld(id,tex);
  const water=world.group.getObjectByName('coastal-water')!;
  assert.ok(water);assert.equal(water.userData.shoreRadius,inner);
  assert.equal(world.animatedParts.find(x=>x.kind==='water')?.obj,water);
  const roads=world.group.getObjectByName('island-pbr-road-network');
  assert.equal(Boolean(roads),id!=='coastal_village');
  assert.ok(!world.obstacles.some(x=>x.id==='road-photo-asphalt'||x.id==='shore-breakers'));
  assert.equal(world.groundHeightAt(0,0),0);
  const beach=world.group.getObjectByName('coastal-wet-sand-shoreline');
  assert.equal(!!beach,id!=='coastal_village');
  if(beach){assert.ok((beach as THREE.Mesh).geometry.hasAttribute('color'));assert.ok(beach.userData.shoreSegments>=128);}

  const ocean=water.getObjectByName('depth-tinted-ocean') as THREE.Mesh;ocean.geometry.computeBoundingSphere();assert.ok(Math.abs(ocean.geometry.boundingSphere!.radius-outer)<.002);
 }
});
