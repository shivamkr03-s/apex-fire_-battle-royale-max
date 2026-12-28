import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {disposeTree} from '../animation/skin';
import {Space,intercept,groundAt} from '../physics/space';
import type {ObstacleBox} from './worldBuilder';
import {addHarborDistrict,buildHarborBatch,harborLayout,harborSlots,attachHarborVisual} from './harborDistrict';

const sites=[['Iron Harbor',825,298],['Container Harbor',1088,278]] as const;
test('harbors preserve exact original seven solid boxes and uninterrupted alleys',()=>{
  for(const [name,cx,cz] of sites){
    const old:ObstacleBox[]=[];
    for(let k=-3;k<4;k++){const x=cx+k*7,z=cz+38;old.push({id:name+k,minX:x-2,maxX:x+2,minY:0,maxY:2.8+(k%2===0?2.8:0),minZ:z-4.5,maxZ:z+4.5});}
    assert.deepEqual(harborLayout(name,cx,cz),old);
    const obs:ObstacleBox[]=[];const d=addHarborDistrict(new THREE.Group(),obs,name,cx,cz);
    assert.deepEqual(obs,old);assert.equal(d.userData.harborStackCount,7);assert.equal(d.userData.harborContainerCount,10);
    const near=new Space(obs).near(cx,cz+38,30);
    assert.equal(intercept({x:cx+3.5,y:1.2,z:cz+31},{x:cx+3.5,y:1.2,z:cz+45},near,.28),1);
    assert.ok(intercept({x:cx,y:1.2,z:cz+31},{x:cx,y:1.2,z:cz+45},near,.28)<1);
    assert.equal(groundAt(cx,cz+38,5.6,near,0),5.6);
    assert.equal(groundAt(cx+3.5,cz+38,0,near,0),0);
    const b=new THREE.Box3().setFromObject(d);
    assert.ok(b.min.distanceTo(new THREE.Vector3(cx-23,0,cz+33.5))<1e-4);
    assert.ok(b.max.distanceTo(new THREE.Vector3(cx+23,5.6,cz+42.5))<1e-4);
    const fallback=d.getObjectByName('harbor-corrugated-fallback')!;assert.equal(fallback.children.length,2);
    assert.ok(d.getObjectByName('harbor-paved-quay'));assert.ok(d.getObjectByName('harbor-yard-markings'));
  }
});
test('all stacked visual slots exactly cover old volumes; model batches fit translated source even with yaw flips',()=>{
  const [name,cx,cz]=sites[1],slots=harborSlots(name,cx,cz);
  for(const o of harborLayout(name,cx,cz)){
    const s=slots.filter(s=>s.bounds.id===o.id);assert.equal(s.length,o.maxY/2.8);assert.equal(s[0].bounds.minY,0);assert.equal(s.at(-1)!.bounds.maxY,o.maxY);
    if(s.length>1)assert.equal(s[0].bounds.maxY,s[1].bounds.minY);
  }
  // Source fixture long axis X exercises optional source-axis rotation.
  const source=new THREE.Group(),g=new THREE.BoxGeometry(6.05,2.59,2.44),m=new THREE.Mesh(g);m.position.set(2,1.4,-6);source.add(m);
  const batch=buildHarborBatch(source,slots)!;assert.equal(batch.children.length,1);
  const inst=batch.children[0] as THREE.InstancedMesh;assert.equal(inst.count,10);g.computeBoundingBox();
  for(let i=0;i<inst.count;i++){
    const matrix=new THREE.Matrix4();inst.getMatrixAt(i,matrix);const b=g.boundingBox!.clone().applyMatrix4(matrix),o=slots[i].bounds;
    assert.ok(b.min.distanceTo(new THREE.Vector3(o.minX,o.minY??0,o.minZ))<1e-4);
    assert.ok(b.max.distanceTo(new THREE.Vector3(o.maxX,o.maxY,o.maxZ))<1e-4);
  }
  assert.notDeepEqual(harborSlots(...sites[0]).map(s=>s.color),slots.map(s=>s.color));
});
test('reused CC0 container has real PBR maps, closed-door nodes and decodable compressed geometry',async()=>{
  await MeshoptDecoder.ready;
  const b=fs.readFileSync('public/cargo-container.glb'),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n).toString()),bin=b.subarray(28+n);
  assert.match(j.asset.copyright,/CC0/);assert.ok(j.nodes.some((node:any)=>node.name==='container_20_door_L'));assert.ok(j.nodes.some((node:any)=>node.name==='container_20_door_R'));
  assert.ok(j.materials.some((m:any)=>m.pbrMetallicRoughness?.baseColorTexture&&m.pbrMetallicRoughness?.metallicRoughnessTexture));
  assert.equal(j.meshes.reduce((sum:number,m:any)=>sum+m.primitives.reduce((s:number,p:any)=>s+j.accessors[p.indices].count/3,0),0),664);
  for(const v of j.bufferViews){const m=v.extensions?.EXT_meshopt_compression;if(!m)continue;
    const input=bin.subarray(m.byteOffset,m.byteOffset+m.byteLength),out=new Uint8Array(m.count*m.byteStride);MeshoptDecoder.decodeGltfBuffer(out,m.count,m.byteStride,input,m.mode,m.filter??'NONE');assert.ok(out.some(x=>x!==0));}
  for(const p of ['scripts/portable.mjs','scripts/web-release.mjs'])assert.ok(fs.readFileSync(p,'utf8').includes('cargo-container.glb'));
});

test('late harbor GLB cannot attach to a disposed world; failure retains the actual fallback',async()=>{
 const [name,cx,cz]=sites[0],slots=harborSlots(name,cx,cz);
 const root=new THREE.Group(),d=addHarborDistrict(root,[],name,cx,cz),fallback=d.getObjectByName('harbor-corrugated-fallback') as THREE.Group;
 const template=new THREE.Group();template.add(new THREE.Mesh(new THREE.BoxGeometry(2,3,6),new THREE.MeshStandardMaterial()));
 let complete!:(asset:THREE.Group)=>void;const job=new Promise<THREE.Group>(resolve=>complete=resolve);
 const pending=attachHarborVisual(d,fallback,slots,job);disposeTree(root);complete(template);await pending;
 assert.equal(d.getObjectByName('harbor-licensed-containers'),undefined);assert.equal(fallback.visible,true);
 const active=addHarborDistrict(new THREE.Group(),[],name,cx,cz),fallback2=active.getObjectByName('harbor-corrugated-fallback') as THREE.Group;
 await attachHarborVisual(active,fallback2,slots,Promise.reject(Error('offline')));assert.equal(fallback2.visible,true);
 await attachHarborVisual(active,fallback2,slots,Promise.resolve(template));assert.equal(fallback2.visible,false);assert.ok(active.getObjectByName('harbor-licensed-containers'));
 disposeTree(active);
});
