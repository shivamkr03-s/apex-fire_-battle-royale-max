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

const base='public/assets/characters/scout-operator.glb',specter='public/assets/characters/arctic-specter.glb';
const read=(file:string)=>{const b=fs.readFileSync(file),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n).toString());assert.equal(b.readUInt32LE(8),b.length);return {b,j,bin:b.subarray(28+n)};};
const norm=(s:string)=>s.replace(/[^a-z0-9]/gi,'').toLowerCase();

test('Arctic Specter remains a real cosmetic choice without changing the existing profile defaults',()=>{
 const suit=OUTFIT_BUNDLES.find(x=>x.id==='arctic_specter');assert.ok(suit);assert.equal(createDefaultProfile().equippedOutfitId,'field_operator');
 for(const hero of CHARACTERS)assert.equal(fieldVariantFor(hero.id,suit.id),'specter');
 const p=normalizeProfile({...createDefaultProfile(),equippedCharacterId:'kira',equippedOutfitId:suit.id,level:17,gold:5555});
 assert.equal(p.equippedCharacterId,'kira');assert.equal(p.equippedOutfitId,suit.id);assert.equal(p.level,17);assert.equal(p.gold,5555);
});

test('new armor is original layered geometry fitted to twelve actual joints on an intact licensed body',()=>{
 const a=read(base),b=read(specter);assert.equal(a.bin.compare(b.bin.subarray(0,a.bin.length)),0);
 assert.equal(b.j.asset.extras.license,'MIT');assert.equal(b.j.asset.extras.licenseText,a.j.asset.extras.licenseText);
 for(const key of ['skins','animations','scenes'])assert.deepEqual(b.j[key],a.j[key]);
 for(const key of ['accessors','meshes','bufferViews','textures','images'])assert.deepEqual(b.j[key].slice(0,a.j[key].length),a.j[key]);
 const kit=b.j.asset.extras.apexArcticSpecter;assert.ok(kit.armorTriangles>5000&&kit.armorTriangles<14000);assert.equal(kit.armorGroups,12);assert.ok(b.b.length<2_400_000);
 const nodes=b.j.nodes.slice(a.j.nodes.length);assert.equal(nodes.length,12);
 let addedTriangles=0;
 for(const node of nodes){
  assert.ok(node.extras.arcticSpecter);const parent=b.j.nodes.find((n:any)=>n.name===node.extras.attachment);
  assert.ok(parent&&parent.children.includes(b.j.nodes.indexOf(node)));
  const mesh=b.j.meshes[node.mesh];assert.equal(mesh.primitives.length,1);const p=mesh.primitives[0];assert.ok(p.attributes.NORMAL!==undefined&&p.attributes.UV===undefined&&p.attributes.TEXCOORD_0!==undefined);addedTriangles+=b.j.accessors[p.indices].count/3;
 }
 assert.equal(addedTriangles,kit.armorTriangles);
 const m=b.j.materials.at(-1),p=m.pbrMetallicRoughness;
 assert.ok(p.baseColorTexture&&p.metallicRoughnessTexture&&m.normalTexture&&m.emissiveTexture);
 assert.equal(p.metallicRoughnessTexture.index,m.occlusionTexture.index);
 assert.equal(b.j.textures.length-a.j.textures.length,4);assert.equal(b.j.materials.length-a.j.materials.length,1);
});

// Only bitmap creation is emulated. GLTFLoader still parses the exact
// release GLB geometry, material references, meshopt bytes and actual skin.
test('actual game binding shows armor on motion-following limbs with independently cloned rigs',async()=>{
 const g=globalThis as any,oldSelf=g.self,oldBitmap=g.createImageBitmap;g.self=globalThis;
 g.createImageBitmap=async(blob:Blob)=>{const b=Buffer.from(await blob.arrayBuffer());assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');return {width:256,height:128,close(){}};};
 try{
  const {b}=read(specter),gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(new Uint8Array(b).buffer,'');
  const suit=OUTFIT_BUNDLES.find(o=>o.id==='arctic_specter')!,hero=CHARACTERS[0];
  const a=buildHumanRig(hero,suit,null,1,{realistic:false,detailed:false}),bRig=buildHumanRig(hero,suit,null,1,{realistic:false,detailed:false});
  const scene=new THREE.Group();scene.add(a.root,bRig.root);const first=bindFieldOperator(a,gltf.scene,'specter'),second=bindFieldOperator(bRig,gltf.scene,'specter');assert.ok(first&&second);
  function panels(root:THREE.Group){const map=new Map<string,THREE.Mesh>();root.traverse(o=>{if(o instanceof THREE.Mesh&&o.userData.arcticSpecter){assert.ok(o.castShadow&&o.receiveShadow);assert.equal(norm(o.parent!.name),norm(o.userData.attachment));assert.ok(o.material instanceof THREE.MeshStandardMaterial&&o.material.map&&o.material.roughnessMap&&o.material.normalMap);map.set(o.userData.attachment,o);}});return map;}
  const pa=panels(first),pb=panels(second);assert.equal(pa.size,12);assert.equal(pb.size,12);
  const left=pa.get('Bip01 L Forearm')!,other=pb.get('Bip01 L Forearm')!;assert.notEqual(left,other);
  const before=left.getWorldQuaternion(new THREE.Quaternion()),otherBefore=other.getWorldQuaternion(new THREE.Quaternion());
  animateHumanRig(a,{time:.22,moveSpeed:1,isAiming:false,isCrouching:true,isJumping:false,isKnocked:false,fireKick:0});
  a.root.updateMatrixWorld(true);bRig.root.updateMatrixWorld(true);
  assert.ok(left.getWorldQuaternion(new THREE.Quaternion()).angleTo(before)>.001);
  assert.deepEqual(other.getWorldQuaternion(new THREE.Quaternion()).toArray(),otherBefore.toArray());
  for(const o of pa.values())assert.ok(o.getWorldPosition(new THREE.Vector3()).toArray().every(Number.isFinite));
 }finally{if(oldSelf===undefined)delete g.self;else g.self=oldSelf;if(oldBitmap===undefined)delete g.createImageBitmap;else g.createImageBitmap=oldBitmap;}
});
