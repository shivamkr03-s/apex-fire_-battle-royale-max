import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {addCityDistrict} from './cityDistrict';
import {cityLandmarkAsset,landmarkAsset,fitLandmarkBounds} from './landmarkVisual';
import {facadePlacements} from './facadeScenery';
import type {ObstacleBox} from './worldBuilder';

test('city shells use genuinely compact, decoded CC0 PBR geometry',async()=>{
  await MeshoptDecoder.ready;
  for(const [model,triangles] of [['apartment',836],['tenant',976]] as const){
    const b=fs.readFileSync('public/city-'+model+'.glb');
    assert.equal(b.readUInt32LE(8),b.length);
    assert.ok(b.length<350_000);
    const n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n).toString());
    const bin=b.subarray(28+n);
    assert.match(j.asset.copyright,/CC0/);
    assert.equal(j.meshes.reduce((s:number,m:any)=>s+m.primitives.reduce((t:number,p:any)=>t+j.accessors[p.indices].count/3,0),0),triangles);
    assert.ok(!j.extensionsUsed.includes('KHR_texture_basisu'));
    assert.equal(j.images.length,4);
    for(const im of j.images){
      const v=j.bufferViews[im.bufferView];
      assert.equal(im.mimeType,'image/png');
      assert.ok(v.byteOffset+v.byteLength<=bin.length);
      assert.deepEqual([...bin.subarray(v.byteOffset,v.byteOffset+8)],[137,80,78,71,13,10,26,10]);
    }
    for(const v of j.bufferViews){
      const m=v.extensions?.EXT_meshopt_compression;
      if(!m)continue;
      const input=bin.subarray(m.byteOffset,m.byteOffset+m.byteLength),out=new Uint8Array(m.count*m.byteStride);
      assert.equal(input.length,m.byteLength);
      MeshoptDecoder.decodeGltfBuffer(out,m.count,m.byteStride,input,m.mode,m.filter??'NONE');
      assert.ok(out.some(x=>x!==0));
    }
    assert.ok(j.materials[0].normalTexture && j.materials[0].pbrMetallicRoughness.metallicRoughnessTexture && j.materials[0].emissiveTexture);
  }
});
test('two city districts retain all four original solid building AABBs and no duplicate facade overlays',()=>{
  for(const [name,cx,cz] of [['Suryagarh City',-340,-310],['Ashfall City',-348,-310]] as const){
    const world=new THREE.Group(),obstacles:ObstacleBox[]=[];
    const district=addCityDistrict(world,obstacles,name,cx,cz,0xcba274);
    assert.equal(obstacles.length,4);
    assert.equal(world.children.length,1);
    for(let k=0;k<4;k++){
      const x=cx-36+k*22,z=cz+44,o=obstacles[k];
      assert.equal(o.id,name+k);
      assert.deepEqual([o.minX,o.maxX,o.minY,o.maxY,o.minZ,o.maxZ],[x-7,x+7,0,13+k*3,z-5.5,z+5.5]);
      assert.equal(landmarkAsset(o.id),k%2===0?'/city-apartment.glb':'/city-tenant.glb');
      assert.equal(o.mesh?.visible,true);assert.ok(o.mesh?.parent===district);
      assert.ok(!o.door&&!o.destructible);
    }
    assert.ok(district.getObjectByName('city-road'));
    assert.ok(district.getObjectByName('city-north-sidewalk'));
    assert.ok(district.getObjectByName('city-south-sidewalk'));
    assert.equal(facadePlacements(obstacles).length,0);
    assert.equal(cityLandmarkAsset(name+'1b'),null);
  }
});
test('model fitting preserves the obstacle boundary despite offset and unequal source extents',()=>{
  const group=new THREE.Group();
  const shell=new THREE.Mesh(new THREE.BoxGeometry(30,22,17));
  shell.position.set(6,11,-3);group.add(shell);
  const o:ObstacleBox={id:'Suryagarh City0',minX:-383,maxX:-369,minY:0,maxY:13,minZ:-272,maxZ:-261};
  const before=JSON.stringify(o);
  assert.ok(fitLandmarkBounds(group,o));
  group.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(group);
  assert.ok(box.min.distanceTo(new THREE.Vector3(o.minX,o.minY,o.minZ))<1e-6);
  assert.ok(box.max.distanceTo(new THREE.Vector3(o.maxX,o.maxY,o.maxZ))<1e-6);
  assert.equal(JSON.stringify(o),before);
});
