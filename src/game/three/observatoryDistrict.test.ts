import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {Space,intercept} from '../physics/space';
import type {ObstacleBox} from './worldBuilder';
import {addObservatoryDistrict,fitObservatoryDish,observatoryObstacle} from './observatoryDistrict';

test('real CC0 rooftop dish has compact PBR geometry and valid compressed payload',async()=>{
  await MeshoptDecoder.ready;
  const b=fs.readFileSync('public/observatory-dish.glb');
  assert.ok(b.length<45_000);assert.equal(b.readUInt32LE(8),b.length);
  const n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n).toString()),bin=b.subarray(28+n);
  assert.match(j.asset.copyright,/CC0/);
  assert.equal(j.meshes.reduce((s:number,m:any)=>s+m.primitives.reduce((t:number,p:any)=>t+j.accessors[p.indices].count/3,0),0),748);
  assert.ok(j.materials[0].normalTexture&&j.materials[0].pbrMetallicRoughness.metallicRoughnessTexture);
  assert.equal(j.images.length,3);
  for(const im of j.images){
    const v=j.bufferViews[im.bufferView];
    assert.equal(im.mimeType,'image/png');assert.ok(v.byteOffset+v.byteLength<=bin.length);
    assert.deepEqual([...bin.subarray(v.byteOffset,v.byteOffset+8)],[137,80,78,71,13,10,26,10]);
  }
  for(const v of j.bufferViews){
    const m=v.extensions?.EXT_meshopt_compression;if(!m)continue;
    const input=bin.subarray(m.byteOffset,m.byteOffset+m.byteLength),out=new Uint8Array(m.count*m.byteStride);
    assert.equal(input.length,m.byteLength);
    MeshoptDecoder.decodeGltfBuffer(out,m.count,m.byteStride,input,m.mode,m.filter??'NONE');
    assert.ok(out.some(x=>x!==0));
  }
});
test('science landmark retains the old solid shaft; decorative dish cannot obstruct ground routes',()=>{
  const group=new THREE.Group(),obs:ObstacleBox[]=[],x=285,z=-970,name='Mountain Observatory';
  const district=addObservatoryDistrict(group,obs,name,x,z);
  assert.deepEqual(obs,[{id:name,minX:x-3,maxX:x+3,minY:0,maxY:13,minZ:z-3,maxZ:z+3}]);
  assert.deepEqual(obs,[observatoryObstacle(name,x,z)]);
  const shaft=district.getObjectByName('observatory-shaft')!,fallback=district.getObjectByName('observatory-dish-fallback')!;
  assert.ok(shaft&&fallback.visible);
  group.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(shaft);
  assert.ok(bounds.min.distanceTo(new THREE.Vector3(x-3,0,z-3))<.001);
  assert.ok(bounds.max.distanceTo(new THREE.Vector3(x+3,13,z+3))<.001);
  const dish=new THREE.Box3().setFromObject(fallback),size=dish.getSize(new THREE.Vector3());
  assert.ok(Math.abs(dish.min.y-13)<.001&&dish.max.y<=19.001);
  assert.ok(size.x<=5.801&&size.z<=5.801);
  const metal=shaft.getObjectByName('observatory-metal-details')!;
  assert.equal(metal.children.length,1);
  assert.ok((metal.children[0] as THREE.InstancedMesh).count<120);
  const space=new Space(obs),near=space.near(x,z,12);
  assert.equal(intercept({x:x+3.7,y:1.6,z:z-5},{x:x+3.7,y:1.6,z:z+5},near,.28),1);
  assert.ok(intercept({x,y:1.6,z:z-5},{x,y:1.6,z:z+5},near,.28)<1);
});
test('uniform dish fitting stays above tower and inside roof across visual headings',()=>{
  const source=new THREE.Group();
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(1.88,2.37,2));mesh.position.set(3,4,-2);source.add(mesh);
  for(const yaw of [0,.74,Math.PI/2,3.12]){
    const dish=fitObservatoryDish(source,40,100,yaw)!;dish.updateMatrixWorld(true);
    const b=new THREE.Box3().setFromObject(dish),size=b.getSize(new THREE.Vector3()),center=b.getCenter(new THREE.Vector3());
    assert.ok(Math.abs(b.min.y-13)<1e-6&&b.max.y<=19.00001);
    assert.ok(size.x<=5.80001&&size.z<=5.80001);
    assert.ok(Math.abs(center.x-40)<1e-6&&Math.abs(center.z-100)<1e-6);
    assert.equal(dish.scale.x,dish.scale.y);assert.equal(dish.scale.x,dish.scale.z);
  }
});
