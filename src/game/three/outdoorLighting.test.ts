import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import * as THREE from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {addSky} from './landscape';
import {SKY_CAPTURE_U,SKY_CAPTURE_V,SKY_YAW,SUN_DIRECTION,SUN_OFFSET,createOutdoorLights,setupOutdoorEnvironment,outdoorWeather,updateOutdoorWeather,proceduralOutdoorEnvironment} from './outdoorLighting';
import type {MapId} from '../catalog';
const maps:MapId[]=['emerald_island','ember_coast','suryagarh','coastal_village','mill_yard','skydeck_arena','meridian_court'];
const sky=(s:THREE.Scene)=>(s.getObjectByName('outdoor-sky') as THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>).material.uniforms;
test('actual compressed CC0 HDR is finite high-dynamic-range and its sun matches direct light / sky coordinates',()=>{
 const b=fs.readFileSync('public/outdoor-sky.hdr');assert.equal(b.length,529457);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),'7fbcb159ce96f424bf6bef29c1a1b96dff69ab7b9fe80f0c900e5622e2dae7b7');
 const p=new HDRLoader().setDataType(THREE.FloatType).parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 assert.equal(p.width,512);assert.equal(p.height,256);
 const data=p.data!;assert.ok(data);let max=0;for(let i=0;i<data.length;i++){assert.ok(Number.isFinite(data[i]));max=Math.max(max,data[i]);}assert.ok(max>10&&max<17);
 const u=(Math.atan2(SUN_DIRECTION.z,SUN_DIRECTION.x)+SKY_YAW)/(Math.PI*2)+.5,v=Math.asin(SUN_DIRECTION.y)/Math.PI+.5;
 assert.ok(Math.abs(u-SKY_CAPTURE_U)<1e-8&&Math.abs(v-SKY_CAPTURE_V)<1e-8);
 const i=(44*512+307)*4;assert.ok(Math.max(data[i],data[i+1],data[i+2])>12);
 assert.ok(Math.abs(SUN_OFFSET.length()-96)<1e-8);
});
test('every map gets map-specific outdoor fallback, same direct sun, fog and no photo request for low/software',async()=>{
 for(const map of maps){
  const scene=new THREE.Scene();addSky(scene,map);let requested=0;
  const {sun,hemi}=createOutdoorLights(scene,map);
  assert.equal(hemi.intensity,['emerald_island','ember_coast','suryagarh','coastal_village'].includes(map)?.78:.95);
  const env=setupOutdoorEnvironment(scene,map,'low',false,async()=>{requested++;return new THREE.DataTexture();});
  assert.equal(await env.ready,false);assert.equal(requested,0);
  assert.equal(scene.environment?.mapping,THREE.EquirectangularReflectionMapping);
  assert.equal(scene.environment?.colorSpace,THREE.LinearSRGBColorSpace);
  assert.equal(sky(scene).photoReady.value,0);assert.equal(sky(scene).sunDirection.value,SUN_DIRECTION);
  assert.ok(sun.position.distanceTo(SUN_OFFSET)<1e-9);assert.ok(scene.fog instanceof THREE.FogExp2);
  const before=scene.environment;env.dispose();assert.equal(scene.environment,null);assert.equal(sky(scene).photoSky.value,null);
  const soft=setupOutdoorEnvironment(scene,map,'ultra',true,async()=>{requested++;return new THREE.DataTexture();});assert.equal(await soft.ready,false);assert.equal(requested,0);assert.notEqual(scene.environment,before);soft.dispose();
 }
});
test('photographic environment attaches only while active, disposes exactly once and weather is bounded',async()=>{
 const a=new THREE.Scene();addSky(a,'suryagarh');const {sun}=createOutdoorLights(a,'suryagarh');
 const texture=proceduralOutdoorEnvironment('suryagarh');let disposed=0;texture.addEventListener('dispose',()=>disposed++);
 const env=setupOutdoorEnvironment(a,'suryagarh','high',false,async()=>texture);
 assert.equal(await env.ready,true);assert.equal(sky(a).photoReady.value,1);assert.equal(a.environment,texture);
 for(const t of [0,10,50,150,500,NaN]){
  const v=outdoorWeather('suryagarh',t);updateOutdoorWeather(a,sun,'suryagarh',t);
  assert.ok(v.fog>=.00105&&v.fog<=.0025);assert.ok(v.sun>=1.8&&v.sun<=3);
  assert.equal(sky(a).photoGain.value,v.photo);assert.equal(sun.intensity,v.sun);
 }
 env.dispose();env.dispose();assert.equal(disposed,1);
 const scene=new THREE.Scene();addSky(scene,'emerald_island');let resolve!:(t:THREE.DataTexture)=>void;
 const late=proceduralOutdoorEnvironment('emerald_island');let gone=0;late.addEventListener('dispose',()=>gone++);
 const pending=setupOutdoorEnvironment(scene,'emerald_island','high',false,()=>new Promise(r=>resolve=r));
 pending.dispose();resolve(late);assert.equal(await pending.ready,false);assert.equal(gone,1);assert.equal(scene.environment,null);
 const fail=setupOutdoorEnvironment(scene,'emerald_island','high',false,()=>Promise.reject(new Error('offline')));assert.equal(await fail.ready,false);assert.equal(sky(scene).photoReady.value,0);assert.ok(scene.environment);fail.dispose();
});
