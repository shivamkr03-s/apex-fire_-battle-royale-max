import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildFluxWallVisual} from './fluxWallVisual';
import {animateFluxCosmetic} from './fluxCosmeticSculpture';
import {BarrierPreviewModel,barrierPreviewDistance} from './barrierPreviewModel';
import {disposeTree} from '../animation/skin';
const triangles=(root:THREE.Object3D)=>{let n=0;root.traverse(o=>{if(o instanceof THREE.Mesh)n+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});return n;};
test('new cosmetic volumes, two-sided opaque materials and reduced detail stay within original bounds',()=>{
 const expected={glacial_crest:[1238,1874],solar_obsidian:[1644,2576]};
 for(const skin of ['glacial_crest','solar_obsidian'] as const){
  for(const team of ['A','B'] as const){
   const high=buildFluxWallVisual(team,skin,true),low=buildFluxWallVisual(team,skin,false);
   for(const [i,root] of [low,high].entries()){
    assert.equal(root.userData.fluxSkinId,skin);assert.equal(root.children.length,5);
    const bounds=new THREE.Box3().setFromObject(root);
    assert.ok(bounds.min.x>=-1.86&&bounds.max.x<=1.86);
    assert.ok(bounds.min.y>=0&&bounds.max.y<=2.3);
    assert.ok(bounds.min.z>=-.43&&bounds.max.z<=.43);
    assert.equal(triangles(root),expected[skin][i]);
    root.traverse(o=>{
     if(!(o instanceof THREE.Mesh))return;
     assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
     assert.equal(o.geometry.attributes.position.count,o.geometry.attributes.normal.count);
     const m=o.material as THREE.MeshPhysicalMaterial;assert.equal(m.transparent,false);assert.equal(m.transmission,undefined);
    });
   }
   const materialHigh=(high.getObjectByName('flux-team-insignia') as THREE.Mesh).material as THREE.MeshStandardMaterial;
   assert.equal(materialHigh.color.getHex(),team==='A'?0x38bada:0xe85172);
   const m=(high.getObjectByName('flux-sculpted-facets') as THREE.Mesh).material as THREE.MeshStandardMaterial;
   assert.equal(m.roughness,skin==='glacial_crest'?.25:.43);
   assert.equal(m.metalness,skin==='glacial_crest'?.12:.43);
   disposeTree(low);disposeTree(high);
  }
 }
 assert.equal(buildFluxWallVisual('A','invalid').userData.fluxSkinId,'standard');
});
test('pulse varies only the authored inlay intensity and safely disables',()=>{
 const sculpt=buildFluxWallVisual('A','glacial_crest');
 const glow=sculpt.userData.cosmeticGlow as THREE.MeshStandardMaterial;
 const original=new THREE.Box3().setFromObject(sculpt);
 animateFluxCosmetic(sculpt,0);const start=glow.emissiveIntensity;
 animateFluxCosmetic(sculpt,Math.PI/(2*2.25));assert.notEqual(glow.emissiveIntensity,start);
 assert.ok(glow.emissiveIntensity>=.52&&glow.emissiveIntensity<=.72);
 animateFluxCosmetic(sculpt,Infinity);assert.ok(Number.isFinite(glow.emissiveIntensity));
 animateFluxCosmetic(sculpt,8,false);assert.equal(glow.emissiveIntensity,.62);
 assert.ok(original.equals(new THREE.Box3().setFromObject(sculpt)));
 disposeTree(sculpt);
});
test('real 3D preview uses same skin geometry, disposes on replacement and closes once',()=>{
 const preview=new BarrierPreviewModel('glacial_crest',false),old=preview.holder.children[0] as THREE.Group;
 const matchSkin=buildFluxWallVisual('A','glacial_crest',false);
 assert.equal(triangles(old),triangles(matchSkin));
 assert.ok(new THREE.Box3().setFromObject(old).equals(new THREE.Box3().setFromObject(matchSkin)));
 disposeTree(matchSkin);
 let geos=0,materials=0;
 old.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.addEventListener('dispose',()=>geos++);(o.material as THREE.Material).addEventListener('dispose',()=>materials++);}});
 preview.setSkin('glacial_crest',false);assert.equal(preview.holder.children[0],old);assert.equal(geos,0);
 preview.setSkin('solar_obsidian',true);assert.equal(geos,5);assert.equal(materials,5);
 const next=preview.holder.children[0];let closed=0;
 next.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.addEventListener('dispose',()=>closed++);});
 preview.dispose();preview.dispose();assert.equal(closed,5);assert.equal(preview.holder.children.length,0);
 preview.setSkin('standard');assert.equal(preview.holder.children.length,0);
});
test('default preview camera fits the whole sculpture in phone portrait, landscape and desktop widths',()=>{
 for(const aspect of [390/844,844/390,16/9,1,1.33]){
  const camera=new THREE.PerspectiveCamera(38,aspect,.06,100);
  const distance=barrierPreviewDistance(aspect),elevation=.10;
  camera.position.set(0,1.09+Math.sin(elevation)*distance,Math.cos(elevation)*distance);
  camera.lookAt(0,1.09,0);camera.updateMatrixWorld();
  const root=buildFluxWallVisual('A','solar_obsidian',false);root.rotation.y=.22;root.updateMatrixWorld(true);
  root.traverse(o=>{
   if(!(o instanceof THREE.Mesh))return;
   const p=o.geometry.attributes.position;
   for(let i=0;i<p.count;i++){
    const v=new THREE.Vector3(p.getX(i),p.getY(i),p.getZ(i)).applyMatrix4(o.matrixWorld).project(camera);
    assert.ok(Math.abs(v.x)<.97&&Math.abs(v.y)<.97,'preview clips model at '+aspect);
   }
  });
  disposeTree(root);
 }
});
