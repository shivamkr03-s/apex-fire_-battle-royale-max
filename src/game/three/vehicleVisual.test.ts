import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildVehicleMesh} from './vehicleBuilder';
test('licensed detailed and budget pickups have separate visual wheel nodes',()=>{for(const [name,n] of [['small',3159],['detail',10098]] as const){const b=fs.readFileSync('public/vehicle-pickup-'+name+'.glb');assert.equal(b.readUInt32LE(8),b.length);const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());assert.match(j.asset.copyright,/CC0/);assert.equal(j.nodes.filter((o:any)=>/^wheel_[FR][LR]$/.test(o.name)).length,4);assert.equal(j.meshes.reduce((s:any,m:any)=>s+m.primitives.reduce((t:any,p:any)=>t+j.accessors[p.indices].count/3,0),0),n);}assert.equal(buildVehicleMesh('jeep').wheels.length,4);});

test('licensed sport motorcycle LODs retain independent animated wheels and browser-ready compressed geometry',()=>{
  for(const [name,n,budget] of [['small',5704,600000],['detail',20412,1900000]] as const){
    const b=fs.readFileSync('public/vehicle-moto-'+name+'.glb');
    assert.equal(b.readUInt32LE(8),b.length);assert.ok(b.length<budget);
    const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
    assert.match(j.asset.copyright,/CC0/);
    assert.deepEqual(j.nodes.filter((o:any)=>/^wheel_[FR]$/.test(o.name)).map((o:any)=>o.name).sort(),['wheel_F','wheel_R']);
    assert.equal(j.meshes.reduce((s:any,m:any)=>s+m.primitives.reduce((t:any,p:any)=>t+j.accessors[p.indices].count/3,0),0),n);
    assert.ok(j.extensionsUsed.includes('EXT_meshopt_compression'));assert.ok(!j.extensionsUsed.includes('KHR_texture_basisu'));
    assert.ok(j.images.every((i:any)=>i.mimeType==='image/png'));
  }
  const fallback=buildVehicleMesh('moto');
  assert.equal(fallback.wheels.length,2);
  assert.ok(fallback.wheels.every(x=>x.parent===fallback.group));
});
