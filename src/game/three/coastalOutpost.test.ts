import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {coastalOutpostPlacement,buildCoastalOutpost} from './coastalOutpost';
import type {ProceduralTexturePack} from './materials';

const t=new THREE.CanvasTexture({} as HTMLCanvasElement);
const tex={sandstone:t} as ProceduralTexturePack;
const mock=(x:number,y:number,z:number)=>{const g=new THREE.Group();g.add(new THREE.Mesh(new THREE.BoxGeometry(x,y,z).translate(0,y/2,0),new THREE.MeshStandardMaterial()));return g;};
test('the actual lighthouse and adobe GLBs are CC0 low detail geometry with portable textures',()=>{
 for(const [id,expected] of [['lighthouse',4289],['adobe',1985]] as const){
  const b=fs.readFileSync('public/coastal-'+id+'.glb'),j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
  assert.equal(b.readUInt32LE(8),b.length);assert.match(j.asset.copyright,/CC0/);
  assert.equal(j.meshes.reduce((s:any,m:any)=>s+m.primitives.reduce((k:any,p:any)=>k+j.accessors[p.indices].count/3,0),0),expected);
  assert.ok(j.images.every((i:any)=>i.mimeType==='image/png'));
  assert.ok(!j.extensionsUsed.includes('KHR_materials_transmission'));assert.ok(!j.extensionsUsed.includes('KHR_texture_basisu'));
 }
});
test('offshore visual-only outpost stays beyond playable island in every map and is bounded',()=>{
 const lighthouse=mock(25,29.67,17.11),adobe=mock(17.1,4.51,7.9);
 for(const r of [46,126,982,1247]){
  const p=coastalOutpostPlacement(r,'high')!,g=buildCoastalOutpost(p,tex,lighthouse,adobe)!;
  assert.equal(g.userData.lighthouseCount,1);assert.equal(g.userData.houseCount,2);assert.equal(g.userData.visualOnly,true);
  g.updateMatrixWorld(true);
  const coord=new THREE.Vector3();
  g.traverse(n=>{if(n instanceof THREE.Mesh){
   const pos=n.geometry.attributes.position;
   for(let i=0;i<pos.count;i++){coord.fromBufferAttribute(pos,i).applyMatrix4(n.matrixWorld);assert.ok(Math.hypot(coord.x,coord.z)>r+10);}
  }});
  assert.ok(new THREE.Box3().setFromObject(g).max.y>20);
 }
 assert.equal(coastalOutpostPlacement(126,'low'),null);assert.equal(coastalOutpostPlacement(126,'medium')!.houses,0);
});
