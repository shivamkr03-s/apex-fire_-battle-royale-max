import test from 'node:test';import assert from 'node:assert/strict';
import * as THREE from 'three';
import {addDistrictSignage,districtAtlasLayout,districtUV} from './districtSignage';
import {sunSites} from './coast';import {disposeTree} from '../animation/skin';

test('25 district signs retain the exact original 6×1.31×.12 geometry/centers in four spatial batches',()=>{
 const root=new THREE.Group(),d=addDistrictSignage(root,sunSites),meshes=d.children as THREE.Mesh[];
 assert.equal(d.userData.signCount,25);assert.equal(meshes.length,4);assert.equal(meshes.reduce((n,m)=>n+m.userData.signCount,0),25);
 const material=meshes[0].material;assert.ok(meshes.every(m=>m.material===material));
 let tris=0;const all=new Map<string,number>();
 for(const m of meshes){
  const g=m.geometry,p=g.attributes.position;tris+=g.index!.count/3;
  for(let i=0;i<p.count;i++){const k=[p.getX(i).toFixed(3),p.getY(i).toFixed(3),p.getZ(i).toFixed(3)].join(',');all.set(k,(all.get(k)??0)+1);}
 }
 assert.equal(tris,300);
 for(const [,x,z] of sunSites)for(const dx of [-3,3])for(const dy of [-.655,.655])for(const dz of [-.06,.06]){
  const key=[(x+dx).toFixed(3),(3.24+dy).toFixed(3),(z-7+dz).toFixed(3)].join(',');assert.ok(all.has(key),key);
 }
 assert.deepEqual(districtAtlasLayout(25),{width:1960,height:460});
 const centers=Array.from({length:25},(_,i)=>districtUV(i,.5,.5,25).join(','));assert.equal(new Set(centers).size,25);
 for(let i=0;i<25;i++){const a=districtUV(i,0,0,25),b=districtUV(i,1,1,25);assert.ok(a[0]>0&&a[1]>0&&b[0]<1&&b[1]<1&&a[0]<b[0]&&a[1]<b[1]);}
 disposeTree(root);
});
test('actual atlas paints all original labels and reuses CPU canvas while owning separate textures',()=>{
 const original=globalThis.document;const words:string[]=[];let canvases=0;
 const mock={createElement:()=>{canvases++;return {width:0,height:0,getContext:()=>({fillRect:()=>{},strokeRect:()=>{},fillText:(label:string)=>words.push(label)})};}};
 Object.assign(globalThis,{document:mock});
 try{
  const first=addDistrictSignage(new THREE.Group(),sunSites),second=addDistrictSignage(new THREE.Group(),sunSites);
  assert.equal(canvases,1);assert.equal(words.length,50);
  for(let i=0;i<25;i++){assert.equal(words[i*2],sunSites[i][0]);assert.match(words[i*2+1],new RegExp(String(i+1).padStart(2,'0')+'$'));}
  const a=(first.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial,b=(second.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
  assert.notEqual(a.map,b.map);assert.equal(a.map!.image,b.map!.image);
  let ad=0,bd=0;a.map!.addEventListener('dispose',()=>ad++);b.map!.addEventListener('dispose',()=>bd++);
  disposeTree(first);assert.equal(ad,1);assert.equal(bd,0);disposeTree(second);assert.equal(bd,1);
 }finally{Object.assign(globalThis,{document:original});}
});
