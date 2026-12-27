import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildCompanionPet} from './characterBuilder';
import {PETS} from '../catalog';
test('fox companion includes licensed real skin and idle clip with small triangle budget',()=>{const b=fs.readFileSync('public/companion-fox.glb');assert.equal(b.readUInt32LE(8),b.length);const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());assert.match(j.asset.copyright,/CC0/);assert.ok(j.skins.length===1);assert.ok(j.animations.some((a:any)=>a.name==='idle'));assert.equal(j.meshes.reduce((s:any,m:any)=>s+m.primitives.reduce((t:any,p:any)=>t+j.accessors[p.indices].count/3,0),0),4500);assert.ok(buildCompanionPet(PETS[0]).children.length);});

import {utilityCompanionIdle,createFalconPerch} from './companionVisual';
const readPet=(name:string)=>{
  const b=fs.readFileSync('public/'+name+'.glb');
  assert.equal(b.readUInt32LE(0),0x46546c67);assert.equal(b.readUInt32LE(8),b.length);
  return {bytes:b.length,j:JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString())};
};
const triangleCount=(j:any)=>j.meshes.reduce((s:any,m:any)=>s+m.primitives.reduce((t:any,p:any)=>t+j.accessors[p.indices].count/3,0),0);
test('Volt Shiba has a compact CC0 articulated utility companion and a continuous cosmetic head idle',()=>{
  const {bytes,j}=readPet('companion-robot');
  assert.equal(j.asset.extras.license,'CC0 1.0');
  assert.equal(triangleCount(j),2976);
  assert.ok(bytes<300_000);
  assert.ok(!j.extensionsUsed.includes('KHR_materials_transmission'));
  assert.ok(j.images.every((i:any)=>i.mimeType==='image/png'&&!i.uri));
  for(const node of ['head',...['FL','FR','RL','RR'].flatMap(s=>['hip_'+s,'thigh_'+s,'shin_'+s])])
    assert.ok(j.nodes.some((n:any)=>n.name===node));
  const clip=utilityCompanionIdle(),track=clip.tracks[0];
  assert.equal(clip.duration,6);assert.equal(track.name,'head.quaternion');
  assert.deepEqual([...track.values.slice(0,4)],[...track.values.slice(-4)]);
  for(let i=0;i<track.values.length;i+=4)assert.ok(Math.abs(Math.hypot(...track.values.slice(i,i+4))-1)<1e-5);
  const original=PETS.find(p=>p.id==='cyber_pup')!;
  assert.equal(original.name,'Volt Shiba');assert.ok(buildCompanionPet(original).children.length);
});
test('Horus Falcon has a small licensed real skin with connected head-idle clip and retained perch fallback',()=>{
  const {bytes,j}=readPet('companion-falcon');
  assert.equal(j.asset.extras.license,'CC0 1.0 Universal');
  assert.equal(triangleCount(j),4559);assert.ok(bytes<500_000);
  assert.equal(j.skins.length,1);assert.equal(j.skins[0].joints.length,2);
  const head=j.nodes.findIndex((n:any)=>n.name==='FalconHead');
  assert.ok(head>=0);const idle=j.animations.find((a:any)=>a.name==='PerchedIdle');
  assert.ok(idle.channels.some((c:any)=>c.target.node===head&&c.target.path==='rotation'));
  const duration=Math.max(...idle.samplers.map((s:any)=>j.accessors[s.input].max[0]))-Math.min(...idle.samplers.map((s:any)=>j.accessors[s.input].min[0]));
  assert.equal(duration,5);
  assert.ok(j.images.every((i:any)=>!i.uri));
  const original=PETS.find(p=>p.id==='desert_falcon')!;
  assert.equal(original.name,'Horus Falcon');
  const fallback=buildCompanionPet(original);
  assert.ok(fallback.getObjectByName('falcon-perch'));
  assert.equal(fallback.userData.petVisual,'procedural-fallback');
  assert.equal(createFalconPerch().children.length,3);
});
