import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {GrassDetail,updateGrassDetail} from './grassVisual';
import {buildCombatWorld} from './worldBuilder';
test('grass cells retain every exact triangle/colour and share the old wind uniform and material',()=>{
 const a:number[]=[],b:number[]=[];
 for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
  a.push(i*20,0,j*20,i*20+.1,0,j*20,i*20+.2,.3,j*20);
  b.push(.1,.2,.3,.1,.2,.3,.3,.4,.5);
 }
 const g=new GrassDetail(a,b);
 const original=new Set<string>();
 const key=(x:number[],i:number)=>x.slice(i,i+9).map(Math.fround).join(',');
 for(let i=0;i<a.length;i+=9)original.add(key(a,i)+'|'+key(b,i));
 let count=0;
 for(const {mesh,box} of g.chunks){
  const pos=[...mesh.geometry.attributes.position.array],col=[...mesh.geometry.attributes.color.array];
  for(let i=0;i<pos.length;i+=9){assert.ok(original.delete(key(pos,i)+'|'+key(col,i)));count++;}
  assert.equal(mesh.material,g.chunks[0].mesh.material);assert.ok(box.min.x<=pos[0]);
 }
 assert.equal(count,169);assert.equal(original.size,0);
 g.update(0,0,'low',false,false);const low=g.group.userData.visibleGrassTriangles;assert.ok(low>0&&low<count);
 g.update(0,0,'ultra',false,false);assert.ok(g.group.userData.visibleGrassTriangles>low);
 g.update(0,0,'ultra',true,false);assert.equal(g.group.visible,false);assert.equal(g.group.userData.visibleGrassTriangles,0);
 g.update(0,0,'ultra',false,false);assert.equal(g.group.visible,true);assert.ok(g.group.userData.visibleGrassTriangles>low);
 g.update(500,500,'ultra',false,false);assert.equal(g.group.userData.visibleGrassTriangles,0);
 assert.equal(g.group.userData.wind,g.wind);
});
test('actual islands keep the deterministic grass triangles but skip the remote central patch',()=>{
 const m=new THREE.CanvasTexture({} as HTMLCanvasElement),tex={sandstone:m,cobble:m,wood:m,grass:m,tarmac:m,contactShadow:m,bumpNoise:m,water:m,dispose:()=>{}};
 for(const id of ['emerald_island','ember_coast','suryagarh','coastal_village'] as const){
  const w=buildCombatWorld(id,tex),g=w.group.getObjectByName('grass')!;
  assert.ok(g?.userData.airHidden&&g.userData.wind);
  const total=g.children.reduce((n,o)=>n+(o as THREE.Mesh).geometry.attributes.position.count/3,0);
  assert.equal(g.userData.totalGrassTriangles,total);
  assert.ok(total>0);
  updateGrassDetail(w.group,0,0,'high',false,false);
  assert.ok(g.userData.visibleGrassTriangles>0&&g.userData.visibleGrassTriangles<=total);
  updateGrassDetail(w.group,w.arenaRadius*.9,0,'high',true,false);assert.equal(g.visible,false);
  updateGrassDetail(w.group,500,500,'high',false,false);assert.equal(g.userData.visibleGrassTriangles,0);
 }
});
