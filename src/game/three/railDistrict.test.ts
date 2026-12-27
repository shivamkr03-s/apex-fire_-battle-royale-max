import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {Space,intercept,groundAt} from '../physics/space';
import type {ObstacleBox} from './worldBuilder';
import {addRailDistrict,buildRailModuleBatch,railDistrictLayout} from './railDistrict';

test('railway modules include compact verified CC0 PBR geometry and decode correctly',async()=>{
  await MeshoptDecoder.ready;
  let total=0;
  for(const [name,triangles] of [['track',308],['platform',110]] as const){
    const b=fs.readFileSync('public/rail-'+name+'.glb');total+=b.length;
    assert.equal(b.readUInt32LE(8),b.length);
    const n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n).toString()),bin=b.subarray(28+n);
    assert.match(j.asset.copyright,/CC0/);
    assert.ok(j.materials.some((m:any)=>m.normalTexture&&m.pbrMetallicRoughness?.metallicRoughnessTexture));
    assert.equal(j.meshes.reduce((s:number,m:any)=>s+m.primitives.reduce((t:number,p:any)=>t+j.accessors[p.indices].count/3,0),0),triangles);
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
  }
  assert.ok(total<210_000);
});
test('rail station preserves its exact 11 solid collision boxes and open boarding routes',()=>{
  for(const [name,cx,cz] of [['Eastern Railway Junction',865,-123],['Underground Metro Depot',-190,-535]] as const){
    const old:ObstacleBox[]=[];
    const wall=(x:number,y:number,z:number,w:number,h:number,d:number)=>old.push({id:name,minX:x-w/2,maxX:x+w/2,minY:y,maxY:y+h,minZ:z-d/2,maxZ:z+d/2});
    wall(cx,0,cz+37,61,.43,7);
    for(let j=-4;j<=4;j++)wall(cx+j*7,0,cz+36,.28,4,.28);
    wall(cx,4,cz+36,63,.29,8);
    const layout=railDistrictLayout(name,cx,cz);
    assert.deepEqual(layout.parts.map(p=>p.bounds),old);
    const group=new THREE.Group(),obs:ObstacleBox[]=[];
    const district=addRailDistrict(group,obs,name,cx,cz);
    assert.deepEqual(obs,old);assert.equal(obs.length,11);
    assert.equal(district.userData.railTrackModuleCount,12);
    assert.equal(district.userData.railPlatformModuleCount,10);
    const space=new Space(obs),near=space.near(cx,cz+37,40);
    assert.equal(intercept({x:cx+3.5,y:1.1,z:cz+32},{x:cx+3.5,y:1.1,z:cz+45},near,.28),1);
    assert.ok(intercept({x:cx,y:1.1,z:cz+34},{x:cx,y:1.1,z:cz+38},near,.28)<1);
    assert.equal(groundAt(cx+3.5,cz+37,.43,near,0),.43);
    assert.equal(groundAt(cx+3.5,cz+44,0,near,0),0);
    const canopy=district.getObjectByName('rail-corrugated-canopy')!;
    assert.equal(canopy.children.length,1);
    const steel=canopy.children[0] as THREE.InstancedMesh;
    assert.ok(steel.count>100&&steel.count<200);
    assert.ok(district.getObjectByName('rail-track-fallback')?.visible);
    assert.ok(district.getObjectByName('rail-platform-fallback')?.visible);
    for(const [targets,lo,hi] of [[layout.trackModules,cx-58,cx+58],[layout.platformModules,cx-30.5,cx+30.5]] as const){
      assert.ok(Math.abs(targets[0].minX-lo)<1e-6&&Math.abs(targets.at(-1)!.maxX-hi)<1e-6);
      for(let i=1;i<targets.length;i++)assert.ok(Math.abs(targets[i-1].maxX-targets[i].minX)<1e-6);
    }
  }
});
test('licensed rail module batching fits each piece and shares a bounded draw count',()=>{
  const model=new THREE.Group();
  const geom=new THREE.BoxGeometry(4.73,.64,10);
  const mesh=new THREE.Mesh(geom);mesh.position.set(4,.32,-5);model.add(mesh);
  const {trackModules}=railDistrictLayout('test',25,80);
  const batch=buildRailModuleBatch(model,'track',trackModules)!;
  assert.equal(batch.children.length,1);
  const instances=batch.children[0] as THREE.InstancedMesh;
  assert.equal(instances.count,12);
  for(let i=0;i<instances.count;i++){
    const matrix=new THREE.Matrix4();instances.getMatrixAt(i,matrix);
    geom.computeBoundingBox();
    const b=geom.boundingBox!.clone().applyMatrix4(matrix),o=trackModules[i];
    assert.ok(b.min.distanceTo(new THREE.Vector3(o.minX,o.minY,o.minZ))<1e-4);
    assert.ok(b.max.distanceTo(new THREE.Vector3(o.maxX,o.maxY,o.maxZ))<1e-4);
  }
});
