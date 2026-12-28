import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import {releaseStamp} from '../../../scripts/build-stamp.mjs';
test('same exact source payload creates identical release fingerprint regardless of asset order, covers asset content',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apex-release-stamp-'));try{
  fs.mkdirSync(path.join(dir,'assets/characters'),{recursive:true});for(const p of ['app.js','app.css','one.jpg','two.glb','assets/characters/phantom-studio.glb','assets/characters/phantom-field.glb'])fs.writeFileSync(path.join(dir,p),p);
  const a={js:'app.js',css:'app.css',assets:['one.jpg','two.glb'],dist:dir,sourceCommit:'f'.repeat(40)};
  const first=releaseStamp(a);assert.equal(first.sourceCommit,'f'.repeat(40));assert.match(first.buildId,/^[0-9a-f]{16}$/);assert.deepEqual(releaseStamp({...a,assets:[...a.assets].reverse()}),first);
  fs.writeFileSync(path.join(dir,'one.jpg'),'new byte');assert.notEqual(releaseStamp(a).buildId,first.buildId);
  assert.equal(releaseStamp({...a,sourceCommit:''}).sourceCommit,null);assert.throws(()=>releaseStamp({...a,sourceCommit:'bad'}),/full Git SHA/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
