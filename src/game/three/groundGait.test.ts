import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {groundCadence,groundGait} from '../animation/groundGait';
import {animateHumanRig,buildHumanRig,type RigPoseInput} from './characterBuilder';
import {CHARACTERS,OUTFIT_BUNDLES} from '../catalog';

test('walk and sprint use continuous cadence, alternating rounded knee swing, and bounded visual pelvis shift',()=>{
  assert.equal(groundCadence(0,0),0);
  assert.ok(groundCadence(.55,0)<groundCadence(1.4,0));
  assert.ok(groundCadence(1,.9)<groundCadence(1,0));
  const left=groundGait(0,1.4,0),right=groundGait(Math.PI,1.4,0);
  assert.ok(left.legs[1].knee>left.legs[0].knee);
  assert.ok(right.legs[0].knee>right.legs[1].knee);
  assert.ok(left.legs[1].knee>groundGait(0,.6,0).legs[1].knee);
  for(const speed of [0,.3,.7,1.4])for(const crouch of [0,1])for(let i=0;i<24;i++){
    const phase=i*Math.PI/12,g=groundGait(phase,speed,crouch,.7,-.7);
    assert.ok(Math.abs(g.sway)<=.022&&Math.abs(g.hipRoll)<=.023);
    for(const leg of g.legs)assert.ok(Object.values(leg).every(Number.isFinite));
  }
});

test('actual unarmed visual rig settles smoothly from gait into a stable relaxed stance',()=>{
  const hero=CHARACTERS[0],outfit=OUTFIT_BUNDLES.find(o=>o.id==='field_operator')!;
  const rig=buildHumanRig(hero,outfit,null,1,{realistic:false,detailed:false});
  let time=0;
  const frame=(moveSpeed:number,forward=1,strafe=0)=>{
    time+=1/60; const input:RigPoseInput={time,moveSpeed,forward,strafe,isAiming:false,isCrouching:false,isJumping:false,isKnocked:false,fireKick:0};
    animateHumanRig(rig,input);rig.root.updateMatrixWorld(true);
    const floor=Math.min(...[rig.leftAnkle,rig.rightAnkle].map(ankle=>ankle.localToWorld(new THREE.Vector3(0,-.119,0)).y));
    assert.ok(Number.isFinite(floor)&&Math.abs(floor)<.065,'virtual foot sole reference '+floor);
  };
  let maxSway=0;
  for(let i=0;i<90;i++){frame(1.35);maxSway=Math.max(maxSway,Math.abs(rig.hips.position.x));}
  assert.ok(maxSway>.012);
  for(let i=0;i<30;i++)frame(.7,0,1);
  const stride=rig.stride;frame(0);assert.notEqual(rig.stride,stride,'settling cadence continues during slowdown');
  for(let i=0;i<70;i++)frame(0);
  assert.ok(Math.abs(rig.hips.position.x)<.00001);
  assert.ok(Math.abs(rig.leftArm.rotation.x-.07)<.001);
  assert.ok(Math.abs(rig.rightArm.rotation.x-.07)<.001);
});

import {blendGroundDirection} from '../animation/groundGait';
import {galleryPosture} from '../animation/galleryPosture';
test('cosmetic direction transitions are bounded and do not snap through a reversing stride',()=>{
 let f=1,s=0;
 const first=blendGroundDirection(f,s,-1,0,1/60);
 assert.ok(first.forward>0&&first.forward<1);
 for(let i=0;i<40;i++){const v=blendGroundDirection(f,s,-1,1,1/60);f=v.forward;s=v.strafe;}
 assert.ok(Math.abs(f+Math.SQRT1_2)<.002&&Math.abs(s-Math.SQRT1_2)<.002);
 assert.ok(Math.hypot(f,s)<=1);
 assert.deepEqual(blendGroundDirection(1,0,NaN,Infinity,NaN),{forward:1,strafe:0});
 const p=galleryPosture(0),q=galleryPosture(4);
 assert.ok(p.hipX!==q.hipX&&p.hipRoll!==q.hipRoll);
 for(let t=0;t<20;t+=.1)for(const v of Object.values(galleryPosture(t)))assert.ok(Number.isFinite(v)&&Math.abs(v)<.13);
});
test('posed virtual sole stays on its local reference plane throughout gallery and direction changes',()=>{
 const hero=CHARACTERS[0],outfit=OUTFIT_BUNDLES.find(o=>o.id==='field_operator')!;
 for(const gallery of [false,true]){
  const rig=buildHumanRig(hero,outfit,null,1,{realistic:false,detailed:false,gallery});
  let time=0;
  for(const [speed,forward,strafe] of [[0,0,0],[.65,1,0],[.65,0,1],[.65,-1,0],[1.4,1,0],[0,0,0]]){
   for(let i=0;i<25;i++){
    time+=1/60;
    animateHumanRig(rig,{time,moveSpeed:speed,forward,strafe,isAiming:false,isCrouching:false,isJumping:false,isKnocked:false,fireKick:0});
    rig.root.updateMatrixWorld(true);
    const lowest=Math.min(...[rig.leftAnkle,rig.rightAnkle].map(a=>a.localToWorld(new THREE.Vector3(0,-.119,0)).y));
    assert.ok(Math.abs(lowest)<1e-6,'grounded lower visual sole: '+lowest);
   }
  }
 }
});
