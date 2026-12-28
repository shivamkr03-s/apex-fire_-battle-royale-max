import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {centralPavement} from './centralPavement';
import type {ProceduralTexturePack} from './materials';
test('central service forecourts are two bounded true surface batches and preserve the original road cross',()=>{
 const map=new THREE.Texture(),normal=new THREE.Texture(),rough=new THREE.Texture();
 const photo={map,normalMap:normal,roughnessMap:rough};
 const tex={cobble:map,photo:{concrete:photo}} as ProceduralTexturePack;
 const world=centralPavement(tex);assert.equal(world.children.length,2);assert.ok(world.userData.forecourtTileCount>100);assert.ok(world.userData.curbCapCount>150);
 let tris=0,capVertices=0;
 for(const o of world.children as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>[]){
  const g=o.geometry,p=g.getAttribute('position'),uv=g.getAttribute('uv');assert.equal(uv.count,p.count);assert.ok(g.getAttribute('color'));assert.ok(g.index);
  tris+=g.index!.count/3;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   assert.ok(Math.hypot(x,z)<100);assert.ok(y>=0&&y<.03);if(Math.abs(y-.023)<.00001)capVertices++;
   assert.ok(Math.abs(x)>5&&Math.abs(z)>5,'old main roads must remain clear');}
 }
 assert.ok(tris<2400&&tris>1400);assert.equal(capVertices,world.userData.curbCapCount*4);
 const material=(world.children[0] as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>).material;
 assert.equal(material.map,map);assert.equal(material.normalMap,normal);assert.equal(material.roughnessMap,rough);
});
