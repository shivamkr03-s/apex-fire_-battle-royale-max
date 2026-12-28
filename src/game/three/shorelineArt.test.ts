import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createShoreProfile,createShoreBeach} from './shorelineArt';
import {createCoastalWater} from './coastalWater';
test('original wet-sand shoreline has matched irregular ocean edges and keeps play area intact',()=>{
 for(const radius of [134,985,1250]){
  const profile=createShoreProfile(radius),tex=new THREE.Texture(),normal=new THREE.Texture();
  const base=new THREE.MeshStandardMaterial({map:tex,normalMap:normal});
  const beach=createShoreBeach(profile,base),water=createCoastalWater(radius+5,radius+700,tex,-.15,profile);
  const ocean=water.getObjectByName('depth-tinted-ocean') as THREE.Mesh<THREE.BufferGeometry>;
  const {position:p,uv,color,normal:n}=beach.geometry.attributes,op=ocean.geometry.attributes.position;
  const count=profile.segments+1;
  assert.ok(profile.segments<=256);assert.equal(p.count,count*6);
  assert.equal(beach.geometry.index!.count/3,10*profile.segments);
  assert.equal(beach.material.map,tex);assert.equal(beach.material.normalMap,normal);assert.equal(beach.material.vertexColors,true);assert.equal(base.vertexColors,false);
  let min=Infinity,max=-Infinity;
  for(let i=0;i<count;i++){
    const first=Math.hypot(p.getX(i),p.getZ(i)),last=Math.hypot(p.getX(i+count*5),p.getZ(i+count*5)),inner=Math.hypot(op.getX(i),op.getZ(i));
    assert.ok(Math.abs(first-(radius-9))<.001);
    assert.ok(Math.abs(last-inner-2)<.001,'Sand and ocean must visibly overlap by 2 metres');
    min=Math.min(min,last);max=Math.max(max,last);
    assert.ok(color.getX(i+count*5)<color.getX(i));
  }
  assert.ok(max-min>(radius>500?6:1)&&max<radius+(radius>500?25:12));
  for(let i=0;i<p.count;i++){assert.ok(n.getY(i)>.99);assert.ok(Math.abs(uv.getX(i)-p.getX(i)/5)<.00004);}
  const foam=water.getObjectByName('shore-breakers') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>;
  assert.ok(foam.geometry.index!.count/3<=3072&&foam.userData.airHidden);
  assert.ok(ocean.geometry.index!.count/3<=6144);
  ocean.geometry.computeBoundingSphere();assert.ok(Math.abs(ocean.geometry.boundingSphere!.radius-radius-700)<.003);
 }
});
