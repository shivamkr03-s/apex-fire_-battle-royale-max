import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {ATRIUM_ARCH,ATRIUM_LIGHT,buildCinematicLobbyStage,useCinematicLobbyStage} from './cinematicLobbyStage';
import type {ProceduralTexturePack} from './materials';
import {texturePlan,needsTerrainTextures} from '../rendering/texturePlan';
import {disposeTree} from '../animation/skin';

const texture=()=>new THREE.CanvasTexture({} as HTMLCanvasElement);
function mockPack(){
  const concrete={map:texture(),normalMap:texture(),roughnessMap:texture()};
  const tarmac={map:texture(),normalMap:texture(),roughnessMap:texture()};
  return {photo:{concrete,tarmac},tarmac:tarmac.map} as ProceduralTexturePack;
}
function meshes(root:THREE.Object3D){
  const result:THREE.Mesh[]=[];root.traverse(o=>{if(o instanceof THREE.Mesh)result.push(o);});return result;
}
function triangles(root:THREE.Object3D){
  return meshes(root).reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0);
}
test('V4 cinematic atrium only on native Medium/High/Ultra: low/software retain legacy scene',()=>{
  for(const quality of ['low','medium','high','ultra'] as const){
    assert.equal(useCinematicLobbyStage(quality,true),false);
    assert.equal(useCinematicLobbyStage(quality,false),quality!=='low');
  }
  for(const c of ['map','normalMap','roughnessMap'] as const)
    assert.deepEqual(texturePlan('stage',c),['tarmac','concrete']);
  assert.equal(needsTerrainTextures('stage'),false);
});
test('geometry is original 3D architecture in nine bounded batches, with real photo PBR atlas surfaces',()=>{
  const tex=mockPack(),scene=new THREE.Scene(),medium=buildCinematicLobbyStage(scene,tex,'medium'),high=buildCinematicLobbyStage(scene,tex,'high');
  assert.equal(meshes(medium).length,9);assert.equal(meshes(high).length,9);
  assert.equal(triangles(medium),14814);
  assert.equal(triangles(high),20942);
  const floor=high.getObjectByName('atrium-wet-photographic-floor') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
  const arch=high.getObjectByName('atrium-beveled-stone-and-portico') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
  assert.equal(floor.material.map,tex.photo!.tarmac.map);assert.equal(floor.material.normalMap,tex.photo!.tarmac.normalMap);
  assert.equal(floor.material.roughnessMap,tex.photo!.tarmac.roughnessMap);
  assert.equal(arch.material.map,tex.photo!.concrete.map);assert.equal(arch.material.normalMap,tex.photo!.concrete.normalMap);
  assert.equal(arch.material.roughnessMap,tex.photo!.concrete.roughnessMap);
  assert.ok(floor.material.roughness<arch.material.roughness);
  assert.equal(floor.receiveShadow,true);assert.equal(arch.castShadow,false);
  assert.ok(scene.fog instanceof THREE.FogExp2);
  assert.equal(scene.fog.density,ATRIUM_LIGHT.fogDensity);
  assert.ok(ATRIUM_LIGHT.key>4*ATRIUM_LIGHT.fill&&ATRIUM_LIGHT.rim>ATRIUM_LIGHT.fill);
  const near=high.getObjectByName('atrium-near-3d-city') as THREE.Mesh;
  const far=high.getObjectByName('atrium-far-3d-city') as THREE.Mesh;
  assert.ok(near.geometry.boundingBox!.min.z>far.geometry.boundingBox!.max.z);
  for(const m of meshes(high)){
    const {position,color,normal,uv}=m.geometry.attributes;
    assert.ok(position.array.every(Number.isFinite));
    assert.equal(position.count,color.count);assert.equal(position.count,normal.count);assert.equal(position.count,uv.count);
  }
  disposeTree(scene);
});
test('avatar floor and sight line remain clear; two architectural rings extrude into depth',()=>{
  const scene=new THREE.Scene(),stage=buildCinematicLobbyStage(scene,mockPack(),'high');
  const ms=meshes(stage).filter(m=>m.name!=='atrium-sky-dome');
  let mainRing=0,deepRing=0;
  for(const m of ms){
    const p=m.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      // No decoration should intersect the visible animated/pet/squad stand envelope.
      if(Math.abs(x)<3.0&&z> -1.7&&z<1.2) assert.ok(y<=.016,`${m.name}: ${x},${y},${z}`);
      if(m.name==='atrium-beveled-stone-and-portico'){
        const radius=Math.hypot(x-ATRIUM_ARCH.x,y-ATRIUM_ARCH.y);
        if(radius>ATRIUM_ARCH.inner-.04&&radius<ATRIUM_ARCH.outer+.05&&Math.abs(z-ATRIUM_ARCH.z)<.5)mainRing++;
        if(z < -7.8 && z > -8.5 && y>1.5)deepRing++;
      }
    }
  }
  assert.ok(mainRing>1500&&deepRing>300);
  const camera=new THREE.PerspectiveCamera(32,16/9,.1,220);
  camera.position.set(0,1.22,4.14);camera.lookAt(0,.91,0);camera.updateMatrixWorld();
  scene.updateMatrixWorld(true);
  const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(0,0),camera);
  const hits=ray.intersectObjects(ms,false);
  // Camera sees the avatar clear of all static pieces. It can see through
  // the actual opening toward deep-city architecture, rather than a facade plate.
  assert.ok(!hits.length||hits[0].point.z< -10);
  const archTop=new THREE.Vector3(0,ATRIUM_ARCH.y+ATRIUM_ARCH.inner,ATRIUM_ARCH.z).project(camera);
  assert.ok(archTop.y>.65&&archTop.y<1.30);
  disposeTree(scene);
});
