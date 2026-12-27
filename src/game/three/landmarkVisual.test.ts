import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {landmarkAsset} from './landmarkVisual';
test('only two solid landmark IDs use licensed compact exterior visuals',()=>{assert.equal(landmarkAsset('mil_hq'),'/landmark-shop.glb');assert.equal(landmarkAsset('mil_hangar'),'/landmark-workshop.glb');assert.equal(landmarkAsset('mil_low_1'),null);for(const [id,n] of [['shop',438],['workshop',9196]] as const){const b=fs.readFileSync('public/landmark-'+id+'.glb');assert.equal(b.readUInt32LE(8),b.length);const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());assert.match(j.asset.copyright,/CC0/);assert.equal(j.meshes.reduce((s:any,m:any)=>s+m.primitives.reduce((t:any,p:any)=>t+j.accessors[p.indices].count/3,0),0),n);}});

test('port decor and real cargo covers use small licensed models',()=>{assert.equal(landmarkAsset('cont_3'),'/cargo-container.glb');assert.equal(landmarkAsset('br_cont2'),'/cargo-container.glb');assert.equal(landmarkAsset('br_ruin_w'),null);for(const [id,n] of [['cargo-container',664],['lobby-floodlight',1858]] as const){const b=fs.readFileSync('public/'+id+'.glb'),j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());assert.match(j.asset.copyright,/CC0/);assert.equal(j.meshes.reduce((s:any,m:any)=>s+m.primitives.reduce((t:any,p:any)=>t+j.accessors[p.indices].count/3,0),0),n);}});
