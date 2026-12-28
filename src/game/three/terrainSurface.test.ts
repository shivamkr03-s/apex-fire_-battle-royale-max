import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {applyTerrainSurface,terrainSampleCacheInfo} from './terrainSurface';
import {terrainBiome} from './terrainBiome';
import {elevation,sunSites,coastSites} from './coast';

// Former terrain height formula, independent of the optimization, verifies
// that early flat-space exits don't change actual world geometry.
function formerElevation(x:number,z:number,sun:boolean){
 const limit=sun?1196:931,d=Math.hypot(x,z);
 if(d<145||d>limit)return 0;
 let edge=Math.min(d-145,limit-d,Math.abs(x)-6,Math.abs(z)-6);
 for(const [,cx,cz] of sun?sunSites:coastSites){
  const u=Math.abs(x-cx),v=Math.abs(z-cz);edge=Math.min(edge,Math.max(u,v)-64);
  if(x*cx>=0&&Math.abs(x)<Math.abs(cx))edge=Math.min(edge,v-5);
 }
 return THREE.MathUtils.smoothstep(edge,0,90)*(12+Math.sin(x*.019+z*.012)*7+Math.sin(z*.031)*4+Math.cos(x*.051)*2+Math.max(0,1-Math.hypot(x-545,z+572)/221)*37);
}
test('flat terrain fast path preserves every sampled original elevation',()=>{
 for(const sun of [true,false])for(let x=-1250;x<=1250;x+=19)for(let z=-1250;z<=1250;z+=23)assert.ok(Math.abs(elevation(x,z,sun)-formerElevation(x,z,sun))<1e-10);
});
test('full and reduced rings cache only most recent map samples, and no shared mutable geometry',()=>{
 const create=(segments:number,rings:number)=>new THREE.RingGeometry(0,1250,segments,rings).rotateX(-Math.PI/2);
 const a=create(512,250),b=create(192,96);
 applyTerrainSurface(a,'suryagarh',512,250);applyTerrainSurface(b,'suryagarh',192,96);
 assert.equal(terrainSampleCacheInfo().entries,2);assert.ok(terrainSampleCacheInfo().bytes<2500000);
 const repeated=create(512,250);applyTerrainSurface(repeated,'suryagarh',512,250);
 assert.deepEqual(repeated.attributes.position.array,a.attributes.position.array);
 assert.deepEqual(repeated.attributes.color.array,a.attributes.color.array);
 assert.notEqual(repeated.attributes.position.array,a.attributes.position.array);
 assert.notEqual(repeated.attributes.color.array,a.attributes.color.array);
 a.attributes.position.setY(3,1000);a.attributes.color.setX(3,1);
 assert.notEqual(repeated.attributes.position.getY(3),1000);assert.notEqual(repeated.attributes.color.getX(3),1);
 for(let i=0;i<repeated.attributes.position.count;i+=1171){
  const p=repeated.attributes.position,x=p.getX(i),z=p.getZ(i),biome=terrainBiome(x,z,true);
  const c=new THREE.Color(0xc6a479).lerp(new THREE.Color(0x73965e),THREE.MathUtils.smoothstep(biome.wet,.24,.77));
  c.lerp(new THREE.Color(0x65736b),THREE.MathUtils.smoothstep(biome.rock,.63,.87)*.64).lerp(new THREE.Color(0xc1a782),(1-THREE.MathUtils.smoothstep(Math.min(Math.abs(x),Math.abs(z)),5,9))*.8);
  const shoulder=1-THREE.MathUtils.smoothstep(Math.min(Math.abs(x),Math.abs(z)),5,9);
  const village=(1-THREE.MathUtils.smoothstep(Math.hypot(x,z),85,126))*(1-shoulder);
  c.lerp(new THREE.Color(0xe4ead0),village*.58);
  assert.ok(Math.abs(p.getY(i)-formerElevation(x,z,true))<.00001);
  const colors=repeated.attributes.color;assert.ok(Math.abs(colors.getX(i)-c.r)<.000001);
  assert.ok(Math.abs(colors.getY(i)-c.g)<.000001);assert.ok(Math.abs(colors.getZ(i)-c.b)<.000001);
 }
 const next=new THREE.RingGeometry(0,134,128,48).rotateX(-Math.PI/2);applyTerrainSurface(next,'emerald_island',128,48);
 assert.equal(terrainSampleCacheInfo().map,'emerald_island');assert.equal(terrainSampleCacheInfo().entries,1);assert.ok(terrainSampleCacheInfo().bytes<110000);
});

test('central grass retains brighter photographic albedo without changing ground height or road shoulders',()=>{
 const points=new THREE.BufferGeometry();
 points.setAttribute('position',new THREE.Float32BufferAttribute([20,0,50,24,0,54,2,0,55,2,0,59,160,0,160],3));
 points.setIndex([0,1,2,2,3,4]);
 applyTerrainSurface(points,'emerald_island',79,9);
 const color=points.attributes.color;
 assert.ok(color.getY(0)>.55&&color.getY(1)>.55);
 assert.ok(color.getY(0)>color.getY(2)); // away from the dry road shoulder
 for(let i=0;i<points.attributes.position.count;i++)assert.equal(points.attributes.position.getY(i),0);
});
