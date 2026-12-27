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
import {CHARACTERS} from '../catalog';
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
