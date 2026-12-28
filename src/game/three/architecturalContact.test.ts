import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {architecturalFootprint,buildArchitecturalContact,buildAtriumContact} from './architecturalContact';
import {applyAerialDetail} from './dropPresentation';
import type {ObstacleBox} from './worldBuilder';
const box:ObstacleBox={id:'cottage',minX:10,maxX:15,minZ:8,maxZ:8.25,minY:0,maxY:3.2};
test('architectural contact accepts grounded static walls, rejects slopes, doors and non-ground objects',()=>{
 const a=architecturalFootprint(box,()=>0);assert.ok(a&&a.reach>.38&&a.strength<=.4);
 for(const bad of [{...box,door:true},{...box,destructible:true},{...box,minY:2},{...box,id:'trunk'},{...box,id:'cottage-step'},{...box,maxX:NaN},{...box,maxY:.5}])
  assert.equal(architecturalFootprint(bad,()=>0),null);
 assert.equal(architecturalFootprint(box,(x,z)=>x>12?1:0),null);
});
test('coastal contact strips are feathered 16 triangles per unique footprint, hidden during flight, no extra textures or shadow pass',()=>{
 const world=buildArchitecturalContact([box,box,{...box,minX:300,maxX:305}],()=>0);
 assert.equal(world.userData.footprintCount,2);assert.equal(world.children.length,2);
 for(const mesh of world.children as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>[]){
  const {position,color,normal}=mesh.geometry.attributes;
  assert.equal(position.count,12);assert.equal(color.itemSize,4);assert.equal(mesh.geometry.index!.count,48);
  for(let i=0;i<12;i++){assert.ok(Math.abs(position.getY(i)-.033)<1e-6);assert.ok(normal.getY(i)>.99);}
  assert.ok(color.getW(0)>color.getW(4)&&color.getW(4)>0);assert.equal(color.getW(8),0);
  assert.equal(mesh.castShadow,false);assert.equal(mesh.material.map,null);assert.equal(mesh.material.depthWrite,false);assert.equal(mesh.material.transparent,true);assert.ok(mesh.geometry.boundingSphere);
 }
 applyAerialDetail(world,{air:true,coarseTerrain:true,hideDetail:true},{air:false,coarseTerrain:false,hideDetail:false});assert.equal(world.visible,false);
 applyAerialDetail(world,{air:false,coarseTerrain:false,hideDetail:false},{air:true,coarseTerrain:true,hideDetail:true});assert.equal(world.visible,true);
});
test('atrium contact bends around real platform and grounds four pilaster / wing bases',()=>{
 const mesh=buildAtriumContact();const {position,color,normal}=mesh.geometry.attributes;
 assert.equal(mesh.geometry.index!.count/3,256);assert.equal(color.itemSize,4);
 for(let i=0;i<position.count;i++){assert.ok(Math.abs(position.getY(i)+.009)<1e-6);assert.ok(normal.getY(i)>.99);}
 assert.equal(mesh.material.depthWrite,false);
});
