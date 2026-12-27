import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildDropPlane} from './vehicleBuilder';
test('cargo visual is a bounded textured GLB with working fallback for low graphics',async()=>{
  const b=fs.readFileSync('public/transport-aircraft.glb');
  assert.equal(b.readUInt32LE(0),0x46546c67);
  assert.equal(b.readUInt32LE(8),b.length);
  const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
  assert.equal(j.meshes.reduce((s:any,m:any)=>s+m.primitives.reduce((t:any,p:any)=>t+j.accessors[p.indices].count/3,0),0),25040);
  assert.match(j.asset.copyright,/CC0/);
  assert.equal(j.nodes.filter((n:any)=>/^propeller_[LR]_(inner|outer)$/.test(n.name)).length,4);
  assert.ok(!j.extensionsRequired.includes('KHR_texture_basisu'));
  assert.equal(j.images.length,3);
  assert.ok(b.length<3000000);
  const p=buildDropPlane(false);assert.equal(await p.ready,false);assert.equal(p.propellers.length,4);
  assert.ok(p.group.children.every(o=>o.visible));
});
