import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { OUTFIT_BUNDLES } from '../catalog';

test('licensed Field Operator GLB contains a real skinned mesh and texture metadata',()=>{
  const file=fs.readFileSync('public/assets/characters/field-operator.glb');
  assert.equal(file.readUInt32LE(0),0x46546c67);
  assert.equal(file.readUInt32LE(8),file.length);
  const j=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)).toString('utf8'));
  assert.match(j.asset.copyright,/Microsoft.*MIT/);
  assert.equal(j.asset.extras.license,'MIT');
  assert.equal(j.skins.length,1);
  assert.ok(j.skins[0].joints.length>=70);
  const triangles=j.meshes.reduce((sum:any,m:any)=>sum+m.primitives.reduce((n:any,p:any)=>n+j.accessors[p.indices].count/3,0),0);
  assert.equal(triangles,14907);
  for(const bone of ['Bip01 Pelvis','Bip01 Spine','Bip01 Head','Bip01 L UpperArm','Bip01 R Forearm','Bip01 L Thigh','Bip01 R Foot'])
    assert.ok(j.nodes.some((n:any)=>n.name===bone));
  assert.ok(OUTFIT_BUNDLES.some(o=>o.id==='field_operator'));
});
