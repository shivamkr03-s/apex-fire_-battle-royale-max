import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {CHARACTERS,OUTFIT_BUNDLES} from '../catalog';
import {createDefaultProfile,normalizeProfile} from '../profile';
import {buildHumanRig,animateHumanRig} from './characterBuilder';
import {bindFieldOperator,fieldVariantFor} from './fieldOperator';

const read=(file:string)=>{const b=fs.readFileSync(file),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n).toString());assert.equal(b.readUInt32LE(8),b.length);return {b,j,bin:b.subarray(28+n)};};
const asset='public/assets/characters/ember-vanguard.glb';
test('Ember Vanguard is an independently selectable original cosmetic with unchanged profile defaults and real skinned asset',()=>{
 const kit=OUTFIT_BUNDLES.find(x=>x.id==='ember_vanguard')!;
 assert.ok(kit);assert.equal(createDefaultProfile().equippedOutfitId,'field_operator');
 for(const h of CHARACTERS)assert.equal(fieldVariantFor(h.id,kit.id),'vanguard');
 const p=normalizeProfile({...createDefaultProfile(),equippedCharacterId:'kira',equippedOutfitId:kit.id,gold:5555});
 assert.equal(p.equippedCharacterId,'kira');assert.equal(p.equippedOutfitId,kit.id);assert.equal(p.gold,5555);
 const source=read('public/assets/characters/scout-operator.glb'),ember=read(asset),arctic=read('public/assets/characters/arctic-specter.glb');
 assert.equal(source.bin.compare(ember.bin.subarray(0,source.bin.length)),0);
 assert.equal(ember.j.asset.extras.license,'MIT');assert.deepEqual(ember.j.skins,source.j.skins);
 const art=ember.j.asset.extras.apexEmberVanguard;
 assert.ok(art.armorTriangles>arctic.j.asset.extras.apexArcticSpecter.armorTriangles+1000&&art.armorTriangles<14000);
 assert.equal(art.armorGroups,12);assert.ok(ember.b.length<2_400_000);
 let tris=0;for(const node of ember.j.nodes.slice(source.j.nodes.length)){
  assert.ok(node.extras.emberVanguard);const mesh=ember.j.meshes[node.mesh];assert.equal(mesh.primitives.length,1);
  const prim=mesh.primitives[0];tris+=ember.j.accessors[prim.indices].count/3;assert.ok(prim.attributes.NORMAL!==undefined&&prim.attributes.TEXCOORD_0!==undefined);
 }
 assert.equal(tris,art.armorTriangles);assert.equal(ember.j.textures.length-source.j.textures.length,4);
});
test('actual decoded Vanguard armor follows existing virtual pose without replacing the control rig',async()=>{
 const g=globalThis as any,oldSelf=g.self,oldBitmap=g.createImageBitmap;g.self=globalThis;
 g.createImageBitmap=async(blob:Blob)=>{const b=Buffer.from(await blob.arrayBuffer());assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');return {width:256,height:128,close(){}};};
 try{
  const {b}=read(asset),gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(new Uint8Array(b).buffer,'');
  const suit=OUTFIT_BUNDLES.find(o=>o.id==='ember_vanguard')!,rig=buildHumanRig(CHARACTERS[0],suit,null,1,{realistic:false,detailed:false});
  const scene=new THREE.Group();scene.add(rig.root);const model=bindFieldOperator(rig,gltf.scene,'vanguard')!;
  assert.equal(model.userData.variant,'vanguard');const parts:THREE.Mesh[]=[];
  model.traverse(o=>{if(o instanceof THREE.Mesh&&o.userData.emberVanguard)parts.push(o);});
  assert.equal(parts.length,12);for(const p of parts)assert.ok(p.material instanceof THREE.MeshStandardMaterial&&p.material.map&&p.material.normalMap);
  const arm=parts.find(p=>p.userData.attachment==='Bip01 L Forearm')!;
  const before=arm.getWorldQuaternion(new THREE.Quaternion());
  animateHumanRig(rig,{time:.21,moveSpeed:1,isAiming:false,isCrouching:true,isJumping:false,isKnocked:false,fireKick:0});
  rig.root.updateMatrixWorld(true);assert.ok(arm.getWorldQuaternion(new THREE.Quaternion()).angleTo(before)>.001);
  for(const p of parts)assert.ok(p.getWorldPosition(new THREE.Vector3()).toArray().every(Number.isFinite));
 }finally{if(oldSelf===undefined)delete g.self;else g.self=oldSelf;if(oldBitmap===undefined)delete g.createImageBitmap;else g.createImageBitmap=oldBitmap;}
});
