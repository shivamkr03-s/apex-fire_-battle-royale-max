import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {WEAPONS} from '../catalog';
import {armoryLevels,cosmeticFinishLabel,filterArmory} from '../armoryCollection';
import {buildWeaponMesh} from './weaponBuilder';
import {createShowroomFinish,fitShowroomProp,ownShowroomGeometry,showroomCameraDistance} from './armoryPresentation';
import {disposeTree} from '../animation/skin';

test('armory filters use original collection items and support combined search/evolution without mutation',()=>{
  const ids=WEAPONS.map(w=>w.id);
  assert.deepEqual(filterArmory(WEAPONS,'all').map(w=>w.id),ids);
  assert.ok(filterArmory(WEAPONS,'evo').every(w=>w.isEvo));
  assert.ok(filterArmory(WEAPONS,'marksman').every(w=>w.category==='marksman'));
  const item=WEAPONS.find(w=>w.isEvo)!;
  assert.ok(filterArmory(WEAPONS,'all',item.skinName+' '+item.rarity).includes(item));
  assert.ok(filterArmory(WEAPONS,'evo',cosmeticFinishLabel(item)).includes(item));
  assert.equal(filterArmory(WEAPONS,'all','no-such-cosmetic-collection').length,0);
  assert.deepEqual(WEAPONS.map(w=>w.id),ids);
});

test('temporary cosmetic evolution level never changes the owned level and is bounded by existing catalog metadata',()=>{
  const evo=WEAPONS.find(w=>w.isEvo)!;
  const base=armoryLevels(evo,2,null);
  assert.deepEqual(base,{current:2,inspected:2,max:evo.maxEvoLevel,previewOnly:false});
  assert.deepEqual(armoryLevels(evo,2,999),{current:2,inspected:evo.maxEvoLevel,max:evo.maxEvoLevel,previewOnly:true});
  assert.equal(armoryLevels(evo,2,-99).inspected,1);
  assert.equal(armoryLevels(evo,NaN,null).current,1);
  const regular=WEAPONS.find(w=>!w.isEvo)!;
  assert.deepEqual(armoryLevels(regular,3,9),{current:1,inspected:1,max:1,previewOnly:false});
});

test('actual existing collection models receive isolated cosmetic materials without geometry or cached model changes',()=>{
  const texture=createShowroomFinish();
  for(const item of WEAPONS){
    const original=buildWeaponMesh(item,1),preview=buildWeaponMesh(item,1);
    const sourceMeshes:THREE.Mesh[]=[],localMeshes:THREE.Mesh[]=[];
    original.traverse(n=>{if(n instanceof THREE.Mesh)sourceMeshes.push(n);});
    preview.traverse(n=>{if(n instanceof THREE.Mesh)localMeshes.push(n);});
    const originalMaterial=sourceMeshes.map(m=>m.material);
    const originalGeometry=sourceMeshes.map(m=>m.geometry);
    ownShowroomGeometry(preview,item.rarity,texture);
    assert.equal(localMeshes.length,sourceMeshes.length);
    localMeshes.forEach((mesh,i)=>{
      assert.notEqual(mesh.geometry,originalGeometry[i]);
      assert.deepEqual(mesh.geometry.attributes.position.array,originalGeometry[i].attributes.position.array);
      assert.notEqual(mesh.material,originalMaterial[i]);
      assert.equal(sourceMeshes[i].material,originalMaterial[i]);
      assert.equal(sourceMeshes[i].geometry,originalGeometry[i]);
    });
    assert.ok(fitShowroomProp(preview));
    preview.updateMatrixWorld(true);
    const fitted=new THREE.Box3().setFromObject(preview).getBoundingSphere(new THREE.Sphere());
    assert.ok(fitted.radius>0&&fitted.radius<.471,item.id+' preview fit');
    assert.ok(fitted.center.length()<.0001,item.id+' center');
    // Scene-owned materials/geometries can be released independently.
    disposeTree(preview);
  }
  texture.dispose();
});

test('responsive camera fits abstract bounding volume in portrait and landscape without unbounded zoom',()=>{
  const narrow=showroomCameraDistance(.65),wide=showroomCameraDistance(1.8);
  assert.ok(narrow>wide);
  for(const aspect of [.3,.65,1,1.8,5,NaN])assert.ok(Number.isFinite(showroomCameraDistance(aspect)));
  const generic=new THREE.Group();const mesh=new THREE.Mesh(new THREE.BoxGeometry(2,3,1),new THREE.MeshStandardMaterial());
  generic.add(mesh);generic.position.set(.2,.4,.7);
  assert.ok(fitShowroomProp(generic));generic.updateMatrixWorld(true);
  assert.ok(new THREE.Box3().setFromObject(generic).getCenter(new THREE.Vector3()).length()<1e-6);
  disposeTree(generic);
});
