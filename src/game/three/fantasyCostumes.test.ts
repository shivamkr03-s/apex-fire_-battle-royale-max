import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {CHARACTERS,OUTFIT_BUNDLES} from '../catalog';
import {fantasyCostumeFor} from './fantasyCostumes';
import {sculptOperator} from './operator';
import {animateHumanRig,buildHumanRig} from './characterBuilder';

const ids=['golden_oni','frosted_samurai','indigo_sorcerer','royal_sentinel'] as const;
const expected:Record<typeof ids[number],[number,number]>={golden_oni:[20832,14572],frosted_samurai:[20832,14572],indigo_sorcerer:[24820,11622],royal_sentinel:[28216,13990]};
const hero=CHARACTERS[0];
const names=['hips','torso','neck','head','headWorldAnchor','leftEye','rightEye',...['left','right'].flatMap(s=>['Arm','Forearm','Hand','Grip0','Grip1','Grip2','Grip3','Leg','Shin','Ankle'].map(k=>s+k))];

test('four original fantasy looks retain catalog IDs and exact game pose bones with compact geometry',()=>{
  assert.deepEqual(ids.map(fantasyCostumeFor),['bushido','frost','sorcerer','sentinel']);
  assert.equal(fantasyCostumeFor('field_operator'),null);
  assert.equal(fantasyCostumeFor('coast_ranger'),null);
  const visualSignatures:string[]=[];
  for(const id of ids)for(const [index,high] of [true,false].entries()){
    const outfit=OUTFIT_BUNDLES.find(o=>o.id===id)!;
    assert.ok(outfit);
    const model=sculptOperator(hero,outfit,high);
    for(const name of names)assert.ok(model.getObjectByName(name),id+' missing '+name);
    assert.deepEqual(model.getObjectByName('torso')!.position.toArray(),[0,.08,0]);
    assert.deepEqual(model.getObjectByName('leftArm')!.position.toArray(),[.228,.4,0]);
    assert.deepEqual(model.getObjectByName('rightForearm')!.position.toArray(),[0,-.307,0]);
    assert.deepEqual(model.getObjectByName('leftLeg')!.position.toArray(),[.098,-.033,0]);
    assert.deepEqual(model.getObjectByName('rightAnkle')!.position.toArray(),[0,-.345,0]);
    const meshes:THREE.SkinnedMesh[]=[];
    model.traverse(n=>{if(n instanceof THREE.SkinnedMesh)meshes.push(n);});
    const count=meshes.reduce((s,m)=>s+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0);
    assert.equal(count,expected[id][index]);
    assert.ok(meshes.length<=4);
    const metal=meshes.find(m=>m.name==='hardware')!;
    assert.ok(metal&& (metal.material as THREE.MeshStandardMaterial).metalness>.4);
    assert.equal(Boolean((metal.material as THREE.MeshStandardMaterial).bumpMap),high);
    for(const mesh of meshes){
      const w=mesh.geometry.attributes.skinWeight;
      assert.ok(w.count===mesh.geometry.attributes.position.count);
      for(let vertex=0;vertex<w.count;vertex+=Math.max(1,Math.floor(w.count/20))){
        const sum=w.getX(vertex)+w.getY(vertex)+w.getZ(vertex)+w.getW(vertex);
        assert.ok(Math.abs(sum-1)<1e-5);
      }
    }
    if(high)visualSignatures.push([...metal.geometry.attributes.color.array.slice(0,96)].join(':'));
  }
  assert.equal(new Set(visualSignatures).size,4,'each fantasy has a distinct material palette');
});

test('rebaked Golden Oni studio and field GLBs match the bespoke procedural geometry and retain original six motion clips',()=>{
  for(const [index,q] of ['studio','field'].entries()){
    const b=fs.readFileSync('public/assets/characters/phantom-'+q+'.glb');
    assert.equal(b.readUInt32LE(0),0x46546c67);
    assert.equal(b.readUInt32LE(8),b.length);
    const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
    const triangles=j.meshes.reduce((s:any,m:any)=>s+m.primitives.reduce((t:any,p:any)=>t+j.accessors[p.indices].count/3,0),0);
    assert.equal(triangles,expected.golden_oni[index]);
    assert.equal(j.skins.length,index===0?4:3);
    assert.ok(j.skins.every((skin:any)=>skin.joints.length===j.skins[0].joints.length&&skin.joints.every((node:number,i:number)=>node===j.skins[0].joints[i])));
    for(const name of ['hips','headWorldAnchor','leftArm','rightLeg','leftHand','rightAnkle'])assert.ok(j.nodes.some((n:any)=>n.name===name));
    for(const name of ['idle','stride','sprint','crouch','reload','heal'])assert.ok(j.animations.some((a:any)=>a.name===name));
    assert.ok(b.length<1_300_000);
  }
});

test('existing idle and cosmetic emote pose solver works with all fantasy skins',()=>{
  for(const id of ids){
    const rig=buildHumanRig(hero,OUTFIT_BUNDLES.find(o=>o.id===id)!,null,1,{detailed:false,realistic:false});
    animateHumanRig(rig,{time:1,moveSpeed:0,isAiming:false,isCrouching:false,isJumping:false,isKnocked:false,fireKick:0});
    animateHumanRig(rig,{time:1.1,moveSpeed:0,isAiming:false,isCrouching:false,isJumping:false,isKnocked:false,fireKick:0,emote:'salute',emotePhase:.5,emoteElapsed:1,emoteWeight:.8});
    rig.root.traverse(n=>assert.ok([...n.position.toArray(),...n.quaternion.toArray()].every(Number.isFinite)));
  }
});
