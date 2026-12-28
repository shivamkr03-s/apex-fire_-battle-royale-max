import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {coastScanBudget,scannedCoastLayout} from './scannedScenery';
import {boulevardPalms} from './landscape';
test('real CC0 rock derivative is materially lower geometry, PBR textured, and licensed',()=>{
 const b=fs.readFileSync('public/ph-rock-face-lod.glb'),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n).toString());
 assert.equal(b.readUInt32LE(8),b.length);assert.match(j.asset.copyright,/Poly Haven.*CC0/);assert.equal(j.asset.extras.license,'CC0');
 assert.equal(j.meshes.length,1);const triangles=j.meshes.flatMap((m:any)=>m.primitives).reduce((a:number,p:any)=>a+j.accessors[p.indices].count/3,0);
 assert.equal(triangles,3546);assert.equal(j.images.length,3);assert.ok(j.materials[0].normalTexture);assert.ok(j.materials[0].pbrMetallicRoughness.baseColorTexture);
 assert.ok(b.length<400_000);assert.ok(triangles*coastScanBudget('ultra')<29566*4);
});
test('prominent cliff placements are deterministic, diverse and remain entirely beyond playable radius',()=>{
 for(const radius of [46,126,982,1247]){
  const p=scannedCoastLayout(radius,18);assert.equal(p.length,18);assert.deepEqual(p,scannedCoastLayout(radius,18));
  for(const a of p){assert.ok(Object.values(a).every(Number.isFinite));const maxRad=Math.hypot(a.width,a.width*a.depth)/2;assert.ok(Math.hypot(a.x,a.z)-maxRad>radius+10);assert.ok(a.width>=36&&a.width<=46);}
  assert.ok(new Set(p.map(o=>o.width)).size>10);
 }
 assert.equal(scannedCoastLayout(126,999).length,18);assert.deepEqual(scannedCoastLayout(NaN,8),[]);
});
test('tropical boulevard palm placement remains outside road and avoids existing solid footprints',()=>{
 const o={id:'existing',minX:7,maxX:10,minZ:10,maxZ:17,maxY:4};
 const p=boulevardPalms([o]);assert.deepEqual(p,boulevardPalms([o]));assert.ok(p.length>=8&&p.length<=12);
 for(const v of p){assert.ok(Math.abs(v.x)>5&&Math.abs(v.z)>5);assert.ok(!(v.x>o.minX-2.1&&v.x<o.maxX+2.1&&v.z>o.minZ-2.1&&v.z<o.maxZ+2.1));}
});
