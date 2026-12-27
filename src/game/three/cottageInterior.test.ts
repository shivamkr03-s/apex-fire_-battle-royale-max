import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {CottageInteriorBatch,buildCottageFixtureBatch} from './cottageInterior';
import {addCoast} from './coast';
import {Space,intercept,groundAt} from '../physics/space';
import type {ObstacleBox} from './worldBuilder';

test('cottage models contain small licensed PBR textures and decodable meshopt geometry',async()=>{
  await MeshoptDecoder.ready;
  let total=0;
  for(const [name,triangles] of [['door',712],['floor',46],['cabinet',144],['bed',462]] as const){
    const b=fs.readFileSync('public/cottage-'+name+'.glb');total+=b.length;
    assert.equal(b.readUInt32LE(8),b.length);
    const n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n).toString()),bin=b.subarray(28+n);
    assert.match(j.asset.copyright,/CC0/);
    assert.ok(j.materials.some((m:any)=>m.normalTexture&&m.pbrMetallicRoughness?.metallicRoughnessTexture));
    assert.equal(j.meshes.reduce((s:number,m:any)=>s+m.primitives.reduce((t:number,p:any)=>t+j.accessors[p.indices].count/3,0),0),triangles);
    if(name==='door')assert.ok(j.nodes.some((o:any)=>o.name==='door'&&o.children.length>=2));
    for(const im of j.images){
      const v=j.bufferViews[im.bufferView];
      assert.equal(im.mimeType,'image/png');
      assert.ok(v.byteOffset+v.byteLength<=bin.length);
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
  assert.ok(total<310_000);
});

test('central furniture and door retain original continuous collision dimensions',()=>{
  const group=new THREE.Group(),obs:ObstacleBox[]=[];
  new CottageInteriorBatch().add(group,obs,10,20,'test',true);
  assert.deepEqual(obs.map(o=>[o.id,o.minX,o.maxX,o.minY??0,o.maxY,o.minZ,o.maxZ]),[
    ['test',6.275,7.725,0,1.12,17.595,18.405],
    ['test-bed',11.65,13.950000000000001,0,.54,21.724999999999998,23.075],
    ['test-door',9.11,10.89,0,2.4,23.93,24.07]
  ]);
  const d=obs[2];assert.ok(d.door&&d.mesh instanceof THREE.Group);assert.equal(d.mesh.position.distanceTo(new THREE.Vector3(10,1.2,24)),0);
  assert.equal(d.mesh.visible,true);
  const noBed:ObstacleBox[]=[];new CottageInteriorBatch().add(new THREE.Group(),noBed,10,20,'test',false);
  assert.equal(noBed.length,2);assert.equal(noBed.some(o=>o.id.endsWith('-bed')),false);
});

test('existing six walk-in cottages still have an open rear passage, working closed doorway and roof stairs',()=>{
  const group=new THREE.Group(),obs:ObstacleBox[]=[];addCoast(group,obs,false,()=>{},true);
  const doors=obs.filter(o=>o.door);assert.equal(doors.length,6);
  const stairs=obs.filter(o=>o.id.endsWith('-step'));assert.equal(stairs.length,96);
  const space=new Space(obs);
  for(const d of doors){
    const x=(d.minX+d.maxX)/2,z=(d.minZ+d.maxZ)/2;
    const outside={x,y:.8,z:z+1},inside={x,y:.8,z:z-3},rear={x,y:.8,z:z-9};
    const near=space.near(x,z-3,10);
    assert.ok(intercept(outside,inside,near,.28)<1);
    assert.equal(intercept(inside,rear,near,.28),1);
    d.opened=true;d.mesh!.visible=false;
    assert.equal(intercept(outside,rear,space.near(x,z-3,10),.28),1);
    assert.ok(!space.near(x,z,2).includes(d));
    d.opened=false;d.mesh!.visible=true;
    assert.ok(space.near(x,z,2).includes(d));
  }
  for(const s of stairs){
    assert.equal(groundAt((s.minX+s.maxX)/2,(s.minZ+s.maxZ)/2,s.maxY,[s],0),s.maxY);
  }
});

test('many static furniture panels use bounded instancing with no per-house mesh duplication',()=>{
  const model=new THREE.Group();
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(2,1,3));mesh.position.set(2,.5,-1);model.add(mesh);
  const fallback=new THREE.Group();
  const placements=[
    {bounds:{id:'a',minX:1,maxX:3,minY:0,maxY:1,minZ:5,maxZ:8},fallback},
    {bounds:{id:'b',minX:10,maxX:13,minY:0,maxY:.5,minZ:-2,maxZ:0},fallback}
  ];
  const group=buildCottageFixtureBatch(model,'bed',placements)!;
  assert.equal(group.children.length,1);
  const batch=group.children[0] as THREE.InstancedMesh;assert.equal(batch.count,2);
  for(let i=0;i<2;i++){
    const m=new THREE.Matrix4();batch.getMatrixAt(i,m);
    mesh.geometry.computeBoundingBox();const b=mesh.geometry.boundingBox!.clone().applyMatrix4(m);
    const o=placements[i].bounds;
    assert.ok(b.min.distanceTo(new THREE.Vector3(o.minX,o.minY,o.minZ))<1e-5);
    assert.ok(b.max.distanceTo(new THREE.Vector3(o.maxX,o.maxY,o.maxZ))<1e-5);
  }
});
