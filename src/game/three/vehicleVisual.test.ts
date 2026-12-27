import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildVehicleMesh} from './vehicleBuilder';
test('licensed detailed and budget pickups have separate visual wheel nodes',()=>{for(const [name,n] of [['small',3159],['detail',10098]] as const){const b=fs.readFileSync('public/vehicle-pickup-'+name+'.glb');assert.equal(b.readUInt32LE(8),b.length);const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());assert.match(j.asset.copyright,/CC0/);assert.equal(j.nodes.filter((o:any)=>/^wheel_[FR][LR]$/.test(o.name)).length,4);assert.equal(j.meshes.reduce((s:any,m:any)=>s+m.primitives.reduce((t:any,p:any)=>t+j.accessors[p.indices].count/3,0),0),n);}assert.equal(buildVehicleMesh('jeep').wheels.length,4);});
