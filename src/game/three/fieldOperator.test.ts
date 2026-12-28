import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { OUTFIT_BUNDLES } from '../catalog';

test('licensed Field Operator GLB contains a real skinned mesh and texture metadata',()=>{
  const file=fs.readFileSync('public/assets/characters/field-operator.glb');
  assert.equal(file.readUInt32LE(0),0x46546c67);
  assert.equal(file.readUInt32LE(8),file.length);
  const j=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)).toString('utf8'));
  assert.match(j.asset.copyright,/Microsoft.*MIT/);
  assert.equal(j.asset.extras.license,'MIT');
  assert.equal(j.skins.length,1);
  assert.ok(j.skins[0].joints.length>=70);
  const triangles=j.meshes.reduce((sum:any,m:any)=>sum+m.primitives.reduce((n:any,p:any)=>n+j.accessors[p.indices].count/3,0),0);
  assert.equal(triangles,14907);
  for(const bone of ['Bip01 Pelvis','Bip01 Spine','Bip01 Head','Bip01 L UpperArm','Bip01 R Forearm','Bip01 L Thigh','Bip01 R Foot'])
    assert.ok(j.nodes.some((n:any)=>n.name===bone));
  assert.ok(OUTFIT_BUNDLES.some(o=>o.id==='field_operator'));
});

import {fieldVariantFor} from './fieldOperator';
test('existing Ranger and female tactical users get distinct licensed rigs without profile changes',()=>{
  assert.equal(fieldVariantFor('phantom','coast_ranger'),'ranger');
  assert.equal(fieldVariantFor('kira','coast_ranger'),'female-ranger');
  assert.equal(fieldVariantFor('kira','field_operator'),'female');
  assert.equal(fieldVariantFor('phantom','field_operator'),'field');
  assert.equal(fieldVariantFor('ryder','golden_oni'),null);
  for(const [name,count] of [['coast-ranger',8231],['female-operator',13015],['breacher-operator',15517],['scout-operator',7510],['commander-operator',15387],['female-ranger',12957]] as const){const b=fs.readFileSync('public/assets/characters/'+name+'.glb');assert.equal(b.readUInt32LE(8),b.length);const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());assert.match(j.asset.copyright,/Microsoft.*MIT/);assert.equal(j.asset.extras.license,'MIT');assert.equal(j.skins[0].joints.length,80);assert.equal(j.meshes.reduce((s:any,m:any)=>s+m.primitives.reduce((t:any,p:any)=>t+j.accessors[p.indices].count/3,0),0),count);}
});

import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {selectNearbyOperators} from './fieldOperator';
test('all five field operator heroes have distinct tactical visual variants and bounded bot LOD',()=>{
 assert.equal(new Set(['phantom','kira','ryder','sora','titan'].map(id=>fieldVariantFor(id,'field_operator'))).size,5);
 const candidates=Array.from({length:50},(_,i)=>({id:'a'+i,distance:5+i,active:i===7}));
 assert.equal(selectNearbyOperators(candidates,0).length,0);assert.equal(selectNearbyOperators(candidates,3).length,3);
 assert.ok(selectNearbyOperators([{id:'near',distance:30,active:false},{id:'old',distance:34,active:true},{id:'far',distance:39,active:true}],2).includes('old'));
 assert.deepEqual(selectNearbyOperators([{id:'far',distance:31,active:false}],4),[]);
});
test('four added tactical skinned GLBs decode real geometry and contain every control bone',async()=>{
 await MeshoptDecoder.ready;
 for(const model of ['breacher-operator','scout-operator','commander-operator','female-ranger']){
  const b=fs.readFileSync('public/assets/characters/'+model+'.glb'),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n).toString()),bin=b.subarray(28+n);
  for(const name of ['Pelvis','Spine','Head','L UpperArm','L Forearm','L Hand','R UpperArm','R Forearm','R Hand','L Thigh','L Calf','L Foot','R Thigh','R Calf','R Foot'])assert.ok(j.nodes.some((o:any)=>o.name==='Bip01 '+name),model+name);
  for(const view of j.bufferViews){const m=view.extensions?.EXT_meshopt_compression;if(!m)continue;const data=bin.subarray(m.byteOffset,m.byteOffset+m.byteLength),out=new Uint8Array(m.count*m.byteStride);assert.equal(data.length,m.byteLength);MeshoptDecoder.decodeGltfBuffer(out,m.count,m.byteStride,data,m.mode,m.filter??'NONE');assert.ok(out.some(x=>x!==0));}
 }
});

import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CHARACTERS,WEAPONS} from '../catalog';
import {buildHumanRig,animateHumanRig} from './characterBuilder';
import {bindFieldOperator,type FieldVariant} from './fieldOperator';
function geometryOnlyGlb(bytes:Buffer):ArrayBuffer{
 const n=bytes.readUInt32LE(12),j=JSON.parse(bytes.subarray(20,20+n).toString());
 // Test the actual skin and geometry without pretending Node can decode browser images.
 delete j.images;delete j.textures;delete j.samplers;delete j.materials;
 for(const mesh of j.meshes)for(const p of mesh.primitives)delete p.material;
 for(const key of ['extensionsUsed','extensionsRequired'])if(j[key])j[key]=j[key].filter((e:string)=>e!=='EXT_texture_webp');
 const string=Buffer.from(JSON.stringify(j));const json=Buffer.concat([string,Buffer.alloc((4-string.length%4)%4,32)]),bin=bytes.subarray(20+n);
 const header=Buffer.alloc(20);header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(20+json.length+bin.length,8);header.writeUInt32LE(json.length,12);header.writeUInt32LE(0x4e4f534a,16);
 return new Uint8Array(Buffer.concat([header,json,bin])).buffer;
}
test('real decoded tactical skeletons are independently retargeted to original movement joints',async()=>{
 const cases=[['ryder','breacher-operator','breacher'],['sora','scout-operator','scout'],['titan','commander-operator','commander'],['kira','female-ranger','female-ranger']] as const;
 for(const [id,asset,variant] of cases){
  const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(geometryOnlyGlb(fs.readFileSync('public/assets/characters/'+asset+'.glb')),'');
  const hero=CHARACTERS.find(h=>h.id===id)!,outfit=OUTFIT_BUNDLES.find(o=>o.id==='field_operator')!;
  const a=buildHumanRig(hero,outfit,null,1,{realistic:false,detailed:false}),b=buildHumanRig(hero,outfit,null,1,{realistic:false,detailed:false});
  const scene=new THREE.Group();scene.add(a.root,b.root);
  const model=bindFieldOperator(a,gltf.scene,variant as FieldVariant),other=bindFieldOperator(b,gltf.scene,variant as FieldVariant);
  assert.ok(model&&other,asset);const name='Bip01 L Thigh',find=(g:THREE.Group)=>{let found:THREE.Object3D|undefined;g.traverse(o=>{if(o.name.replace(/[^a-z0-9]/gi,'').toLowerCase()===name.replace(/[^a-z0-9]/gi,'').toLowerCase())found=o;});return found!;};
  const aj=find(model),bj=find(other);assert.notEqual(aj,bj);const before=aj.quaternion.clone(),otherBefore=bj.quaternion.clone();
  animateHumanRig(a,{time:.2,moveSpeed:1,isAiming:false,isCrouching:true,isJumping:false,isKnocked:false,fireKick:0});
  assert.ok(aj.quaternion.toArray().every(Number.isFinite));assert.ok(aj.quaternion.angleTo(before)>.001);assert.deepEqual(bj.quaternion.toArray(),otherBefore.toArray());
 }
});

/** Verify the bundled packed material maps and preserved source geometry.
 * Actual image pixels are decoded/checked by the offline material build audit;
 * Node does not pretend to implement a browser WebGL renderer.
 */
test('seven tactical variants ship bounded packed material response maps on the original UV0',()=>{
 for(const asset of ['field-operator','coast-ranger','female-operator','female-ranger','breacher-operator','scout-operator','commander-operator']){
  const b=fs.readFileSync('public/assets/characters/'+asset+'.glb'),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n).toString()),bin=b.subarray(n+28);
  assert.equal(j.asset.extras.apexMaterialRevision,1,asset);
  const maps=j.materials.filter((m:any)=>m.name.match(/_(body|head|helmet|equipment)$/));
  assert.ok(maps.length>=2,asset);let total=0;
  for(const m of maps){
   const p=m.pbrMetallicRoughness,index=p.metallicRoughnessTexture.index;
   assert.equal(m.occlusionTexture.index,index);
   assert.equal(m.occlusionTexture.strength,.8);
   assert.equal(p.metallicFactor,1);assert.equal(p.roughnessFactor,1);
   assert.equal(p.metallicRoughnessTexture.texCoord??0,0);assert.equal(m.occlusionTexture.texCoord??0,0);
   assert.notEqual(p.baseColorTexture.index,index);assert.notEqual(m.normalTexture.index,index);
   const texture=j.textures[index],old=j.textures[p.baseColorTexture.index],img=j.images[texture.extensions.EXT_texture_webp.source],view=j.bufferViews[img.bufferView];
   assert.equal(texture.sampler,old.sampler);assert.equal(img.mimeType,'image/webp');assert.ok(img.name.endsWith('_apex_orm.webp'));
   const bytes=bin.subarray(view.byteOffset,view.byteOffset+view.byteLength);
   assert.equal(bytes.length,view.byteLength);assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
   total+=bytes.length;
   if(m.name.endsWith('_head'))assert.equal(p.baseColorFactor,undefined,'Face color unchanged');
   else assert.ok(p.baseColorFactor.slice(0,3).every((v:number)=>v>=.7&&v<=.87),'Restrained original palette');
  }
  assert.ok(total<160_000,asset+' added texture bytes');
  for(const mesh of j.meshes)for(const prim of mesh.primitives)if(prim.material!==undefined&&maps.includes(j.materials[prim.material]))assert.ok(prim.attributes.TEXCOORD_0!==undefined);
 }
});

test('actual GLTFLoader connects packed maps to the three PBR inputs without losing color or normals',async()=>{
 // Only emulate the browser's bitmap object; GLTFLoader still resolves and
 // parses the model, bufferViews, WebP blobs, material and meshopt data.
 // The build audit separately decodes WebP pixel channels using Pillow.
 const g=globalThis as any,oldSelf=g.self,oldBitmap=g.createImageBitmap;
 g.self=globalThis;
 g.createImageBitmap=async(blob:Blob)=>{
  const bytes=Buffer.from(await blob.arrayBuffer());assert.ok(bytes.length>20);
  assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
  return {width:256,height:256,close(){}};
 };
 try{
  for(const key of ['field-operator','coast-ranger','female-operator','female-ranger','breacher-operator','scout-operator','commander-operator']){
   const bytes=fs.readFileSync('public/assets/characters/'+key+'.glb'),input=new Uint8Array(bytes).buffer;
   const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(input,'');let count=0;
   gltf.scene.traverse(obj=>{
    if(!(obj instanceof THREE.SkinnedMesh))return;
    for(const material of (Array.isArray(obj.material)?obj.material:[obj.material])){
     if(!(material instanceof THREE.MeshStandardMaterial)||!material.name.match(/_(body|head|helmet|equipment)$/))continue;
     ++count;
     assert.ok(material.aoMap&&material.roughnessMap&&material.metalnessMap&&material.normalMap&&material.map,key+': '+material.name);
     assert.equal(material.roughnessMap,material.metalnessMap);
     assert.equal(material.roughnessMap,material.aoMap);
     assert.equal(material.roughnessMap.colorSpace,THREE.NoColorSpace);
     assert.equal(material.map.colorSpace,THREE.SRGBColorSpace);
     assert.equal(material.aoMapIntensity,.8);
    }
   });
   assert.ok(count>=2,key);
  }
 }finally{
  if(oldSelf===undefined)delete g.self;else g.self=oldSelf;
  if(oldBitmap===undefined)delete g.createImageBitmap;else g.createImageBitmap=oldBitmap;
 }
});

test('licensed visual palms follow their own animated prop-contact anchors during walking and resting',async()=>{
 const outfit=OUTFIT_BUNDLES.find(o=>o.id==='field_operator')!,prop=WEAPONS.find(w=>w.id==='m4a1_draco')!;
 const cases=[['phantom','field-operator','field'],['kira','female-operator','female'],['titan','commander-operator','commander']] as const;
 for(const [id,asset,variant] of cases){
  const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(geometryOnlyGlb(fs.readFileSync('public/assets/characters/'+asset+'.glb')),'');
  const hero=CHARACTERS.find(h=>h.id===id)!;const rig=buildHumanRig(hero,outfit,prop,1,{realistic:false,detailed:false});
  const scene=new THREE.Group();scene.add(rig.root);const model=bindFieldOperator(rig,gltf.scene,variant);assert.ok(model,asset);
  const node=(name:string)=>{let result:THREE.Object3D|undefined;model.traverse(o=>{if(o.name.replace(/[^a-z0-9]/gi,'').toLowerCase()===name.replace(/[^a-z0-9]/gi,'').toLowerCase())result=o;});assert.ok(result,name);return result;};
  const lHand=node('Bip01 L Hand'),rHand=node('Bip01 R Hand'),lFinger=node('Bip01 L Finger2'),rFinger=node('Bip01 R Finger2');
  const palm=(hand:THREE.Object3D,finger:THREE.Object3D)=>hand.getWorldPosition(new THREE.Vector3()).lerp(finger.getWorldPosition(new THREE.Vector3()),.5);
  let max=0,time=0,before=lHand.quaternion.clone();
  for(const moveSpeed of [0,.7,1.35,0])for(let i=0;i<25;i++){
    time+=1/60;
    animateHumanRig(rig,{time,moveSpeed,isAiming:false,isCrouching:false,isJumping:false,isKnocked:false,fireKick:0});
    rig.root.updateMatrixWorld(true);
    const left=rig.weaponMount.localToWorld(new THREE.Vector3(rig.weaponMount.userData.support,rig.weaponMount.userData.lift,0)),right=rig.weaponMount.getWorldPosition(new THREE.Vector3());
    max=Math.max(max,palm(lHand,lFinger).distanceTo(left),palm(rHand,rFinger).distanceTo(right));
  }
  console.log(asset,'max visual prop contact distance',max.toFixed(4));
  assert.ok(max<.04,asset+' cosmetic palms remain near displayed prop contacts');
  assert.ok(lHand.quaternion.angleTo(before)>.00001,'wrist animation retargeted');
  // Returning to a hidden-prop pose cannot accumulate a retarget translation.
  rig.weaponMount.visible=false;rig.visualPose?.();
  for(const part of ['L Forearm','R Forearm','L Hand','R Hand']){
    const original=gltf.scene.getObjectByName(node('Bip01 '+part).name);assert.ok(original);
    assert.ok(node('Bip01 '+part).position.distanceTo(original.position)<1e-7,'rest translation restored: '+part);
  }
 }
});

test('gallery posture uses the existing virtual prop and bends licensed visual fingers without changing model geometry or hand centers',async()=>{
 const outfit=OUTFIT_BUNDLES.find(o=>o.id==='field_operator')!,prop=WEAPONS[0];
 const cases=[
  ['phantom','field-operator','field'],['kira','female-operator','female'],
  ['titan','commander-operator','commander'],['sora','arctic-specter','specter'],
  ['sora','ember-vanguard','vanguard']
 ] as const;
 const find=(model:THREE.Group,name:string)=>{const key=name.replace(/[^a-z0-9]/gi,'').toLowerCase();let result:THREE.Object3D|undefined;model.traverse(o=>{if(o.name.replace(/[^a-z0-9]/gi,'').toLowerCase()===key)result=o;});assert.ok(result,name);return result;};
 for(const [id,asset,variant] of cases){
  const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(geometryOnlyGlb(fs.readFileSync('public/assets/characters/'+asset+'.glb')),'');
  const chosenOutfit=OUTFIT_BUNDLES.find(o=>o.id===(variant==='specter'?'arctic_specter':variant==='vanguard'?'ember_vanguard':'field_operator'))??outfit;
  const hero=CHARACTERS.find(h=>h.id===id)!;
  const normal=buildHumanRig(hero,chosenOutfit,prop,1,{realistic:false,detailed:false});
  const gallery=buildHumanRig(hero,chosenOutfit,prop,1,{realistic:false,detailed:false,gallery:true});
  const scene=new THREE.Group();scene.add(normal.root,gallery.root);
  const defaultSkin=bindFieldOperator(normal,gltf.scene,variant),displaySkin=bindFieldOperator(gallery,gltf.scene,variant);
  assert.ok(defaultSkin&&displaySkin,asset);
  const pose={time:1.2,moveSpeed:0,isAiming:false,isCrouching:false,isJumping:false,isKnocked:false,fireKick:0};
  animateHumanRig(normal,pose);animateHumanRig(gallery,pose);scene.updateMatrixWorld(true);
  assert.ok(gallery.hips.position.x>.015&&Math.abs(gallery.hips.rotation.z)>.02);
  assert.ok(gallery.torso.rotation.z!==normal.torso.rotation.z);
  // The local virtual prop transform, anchor definitions and mesh geometry
  // remain the original preset; no simulation data or equipment is altered.
  assert.ok(normal.weaponMount.position.distanceTo(gallery.weaponMount.position)<1e-9);
  assert.ok(normal.weaponMount.quaternion.angleTo(gallery.weaponMount.quaternion)<1e-6);
  assert.deepEqual(normal.weaponMount.userData,gallery.weaponMount.userData);
  const curl=find(displaySkin,'Bip01 L Finger21'),rest=find(defaultSkin,'Bip01 L Finger21');
  assert.ok(curl.quaternion.angleTo(rest.quaternion)>.2,'gallery cosmetic finger bend');
  const palm=(hand:THREE.Object3D,finger:THREE.Object3D)=>hand.getWorldPosition(new THREE.Vector3()).lerp(finger.getWorldPosition(new THREE.Vector3()),.5);
  for(let i=0;i<12;i++){
   animateHumanRig(gallery,{...pose,time:pose.time+i/30});scene.updateMatrixWorld(true);
   const left=gallery.weaponMount.localToWorld(new THREE.Vector3(gallery.weaponMount.userData.support,gallery.weaponMount.userData.lift,0)),right=gallery.weaponMount.getWorldPosition(new THREE.Vector3());
   const error=Math.max(palm(find(displaySkin,'Bip01 L Hand'),find(displaySkin,'Bip01 L Finger2')).distanceTo(left),
     palm(find(displaySkin,'Bip01 R Hand'),find(displaySkin,'Bip01 R Finger2')).distanceTo(right));
   assert.ok(error<.045,asset+' cosmetic palm reference error: '+error);
  }
  animateHumanRig(gallery,{...pose,time:2,emote:'heart',emotePhase:.5,emoteElapsed:1,emoteWeight:1});
  assert.ok(!gallery.weaponMount.visible);
  assert.ok(curl.quaternion.angleTo(rest.quaternion)<1e-6,'no cumulative finger deformation during emote');
 }
});
