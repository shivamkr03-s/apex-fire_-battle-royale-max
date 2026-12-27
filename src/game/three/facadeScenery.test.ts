import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {facadePlacements} from './facadeScenery';
test('real facade asset maps only to solid large building exteriors, within budget',()=>{
 const buildings=[{id:'solid',minX:-6,maxX:6,minZ:-5,maxZ:5,maxY:9}, {id:'door',minX:0,maxX:9,minZ:0,maxZ:9,maxY:9,door:true}, {id:'wall',minX:0,maxX:9,minZ:0,maxZ:.2,maxY:9}];
 const result=facadePlacements(buildings);
 assert.equal(result.length,24);
 assert.ok(result.every(p=>Math.abs(p.x)>6||Math.abs(p.z)>5));
 assert.equal(facadePlacements(buildings,10).length,10);
 const b=fs.readFileSync('public/ph-facade-windows.glb');
 assert.equal(b.readUInt32LE(0),0x46546c67);assert.equal(b.readUInt32LE(8),b.length);
 const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
 assert.match(j.asset.copyright,/Poly Haven.*CC0/);assert.equal(j.meshes.length,2);
});
