import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildCompanionPet} from './characterBuilder';
import {PETS} from '../catalog';
test('fox companion includes licensed real skin and idle clip with small triangle budget',()=>{const b=fs.readFileSync('public/companion-fox.glb');assert.equal(b.readUInt32LE(8),b.length);const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());assert.match(j.asset.copyright,/CC0/);assert.ok(j.skins.length===1);assert.ok(j.animations.some((a:any)=>a.name==='idle'));assert.equal(j.meshes.reduce((s:any,m:any)=>s+m.primitives.reduce((t:any,p:any)=>t+j.accessors[p.indices].count/3,0),0),4500);assert.ok(buildCompanionPet(PETS[0]).children.length);});
