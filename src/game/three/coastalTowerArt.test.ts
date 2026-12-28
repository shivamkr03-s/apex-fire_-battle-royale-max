import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildCoastalTowerArt} from './coastalTowerArt';
import type {ProceduralTexturePack} from './materials';
import {buildCombatWorld,type ObstacleBox} from './worldBuilder';

test('original tower artwork is three bounded material batches with opaque glazing and existing photo PBR',()=>{
 const map=new THREE.Texture(),normalMap=new THREE.Texture(),roughnessMap=new THREE.Texture();
 const tex={cobble:map,photo:{concrete:{map,normalMap,roughnessMap}}} as ProceduralTexturePack;
 const obstacle:ObstacleBox={id:'mil_tower',minX:-2.5,maxX:2.5,minZ:-36.5,maxZ:-31.5,minY:0,maxY:11.5};
 const original={...obstacle};
 const art=buildCoastalTowerArt(obstacle,tex);
 assert.equal(art.children.length,3);assert.deepEqual(obstacle,original);
 assert.ok(art.userData.parts>=100&&art.userData.parts<320);
 art.updateMatrixWorld(true);
 const box=new THREE.Box3().setFromObject(art);
 assert.ok(box.min.x>=obstacle.minX-.13&&box.max.x<=obstacle.maxX+.13);
 assert.ok(box.min.z>=obstacle.minZ-.13&&box.max.z<=obstacle.maxZ+.13);
 assert.ok(box.min.y>=0&&box.max.y<=11.5);
 const stone=(art.children[0] as THREE.InstancedMesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>).material;
 assert.equal(stone.map,map);assert.equal(stone.normalMap,normalMap);assert.equal(stone.roughnessMap,roughnessMap);
 for(const part of art.children as THREE.InstancedMesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>[]){
   assert.ok(part.count>0&&part.instanceColor);assert.equal(part.material.transparent,false);
   for(let i=0;i<part.count;i++){const matrix=new THREE.Matrix4();part.getMatrixAt(i,matrix);assert.ok(matrix.elements.every(Number.isFinite));}
 }
});

test('all island worlds keep the original single solid tower and add only one decorative artwork group',()=>{
 const map=new THREE.Texture();
 const tex={cobble:map,wood:map,grass:map,tarmac:map,sandstone:map,bumpNoise:map,contactShadow:map,water:map} as ProceduralTexturePack;
 for(const id of ['emerald_island','ember_coast','suryagarh'] as const){
  const world=buildCombatWorld(id,tex),tower=world.obstacles.find(o=>o.id==='mil_tower');
  assert.ok(tower);assert.equal(world.obstacles.filter(o=>o.id==='mil_tower').length,1);
  assert.deepEqual([tower.minX,tower.maxX,tower.minZ,tower.maxZ,tower.minY,tower.maxY],[-2.5,2.5,-36.5,-31.5,0,11.5]);
  assert.equal(tower.mesh?.userData.coastalSignalArt,true);
  const art=world.group.getObjectByName('coastal-signal-tower-art');assert.equal(art?.children.length,3);
  assert.equal(world.obstacles.some(o=>o.mesh===art),false);
 }
});
