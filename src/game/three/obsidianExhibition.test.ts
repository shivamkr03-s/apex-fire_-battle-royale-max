import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {WEAPONS} from '../catalog';
import {filterArmory} from '../armoryCollection';
import {disposeTree} from '../animation/skin';
import {buildWeaponMesh} from './weaponBuilder';
import {fitShowroomProp,ownShowroomGeometry} from './armoryPresentation';
import {embellishObsidianExhibition,hasObsidianExhibition,OBSIDIAN_EXHIBITION_ID} from './obsidianExhibition';

const item=WEAPONS.find(w=>hasObsidianExhibition(w))!;
const meshes=(root:THREE.Object3D)=>{const out:THREE.Mesh[]=[];root.traverse(n=>{if(n instanceof THREE.Mesh)out.push(n);});return out;};

test('the astral preview is only one existing collection object; no catalog edits or selection changes',()=>{
  assert.equal(item.id,OBSIDIAN_EXHIBITION_ID);
  assert.equal(WEAPONS.filter(hasObsidianExhibition).length,1);
  assert.deepEqual(filterArmory(WEAPONS,'all','amethyst'),[item]);
});

test('the actual fitted 3D display keeps the original bounds and pose; bounded bevels on both sides',()=>{
  for(const detail of [false,true]){
    const g=buildWeaponMesh(item,1);ownShowroomGeometry(g,item.rarity);assert.ok(fitShowroomProp(g));
    const p=g.position.clone(),s=g.scale.clone(),r=g.rotation.clone(),box=new THREE.Box3().setFromObject(g);
    const art=embellishObsidianExhibition(g,detail);
    assert.deepEqual(g.position,p);assert.deepEqual(g.scale,s);assert.ok(g.rotation.equals(r));
    assert.ok(new THREE.Box3().setFromObject(art.root).equals(box));
    assert.equal(art.root.children.length,3);assert.ok(art.pulse);
    assert.equal(art.root.userData.motifCount,detail?24:8);
    assert.equal(art.root.userData.ornamentTriangles,detail?576:192);
    for(const n of art.root.children.slice(1) as THREE.Mesh[]){
      const pos=n.geometry.getAttribute('position');let posSide=0,negSide=0;
      for(let i=0;i<pos.count;i++){
        const z=pos.getZ(i);if(z>0)posSide++;if(z<0)negSide++;
        assert.ok(box.containsPoint(new THREE.Vector3().fromBufferAttribute(pos,i)));
      }
      assert.equal(posSide,negSide);assert.ok(posSide>0);
      const normals=n.geometry.getAttribute('normal');
      assert.ok(Array.from(normals.array).every(Number.isFinite));
      assert.ok(Array.from(normals.array).some((v,i)=>i%3!==2&&Math.abs(v)>.01),'bevels are true 3D, not a decal');
    }
    disposeTree(art.root);
  }
});

test('ornamental scene owns its materials and geometry and disposes without touching cached model',()=>{
  const shared=buildWeaponMesh(item,1),source=meshes(shared);
  const material=source.map(m=>m.material as THREE.Material),geometry=source.map(m=>m.geometry);
  let invalidated=0;material.forEach(m=>m.addEventListener('dispose',()=>invalidated++));
  geometry.forEach(g=>g.addEventListener('dispose',()=>invalidated++));
  const g=buildWeaponMesh(item,1);ownShowroomGeometry(g,item.rarity);fitShowroomProp(g);
  const art=embellishObsidianExhibition(g,true);
  assert.equal(invalidated,0);
  const preview=meshes(art.root);let disposed=0;
  const owned=new Set(preview.map(m=>m.material as THREE.Material));owned.forEach(m=>m.addEventListener('dispose',()=>disposed++));
  const ownGeo=new Set(preview.map(m=>m.geometry));ownGeo.forEach(g=>g.addEventListener('dispose',()=>disposed++));
  disposeTree(art.root);
  assert.equal(disposed,owned.size+ownGeo.size);assert.equal(invalidated,0);
  source.forEach((m,i)=>{assert.equal(m.material,material[i]);assert.equal(m.geometry,geometry[i]);});
});
