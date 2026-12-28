import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {operatorPortrait} from './portraitCatalog';
import {CHARACTERS} from './catalog';
test('field uniform atlas provides distinct cells for every actual operator',()=>{
 const portraits=CHARACTERS.map(h=>operatorPortrait(h.id));
 assert.ok(portraits.every(Boolean));assert.equal(new Set(portraits.map(p=>p?.position)).size,5);
 assert.deepEqual(portraits.map(p=>p?.index),[0,1,2,3,4]);
 assert.ok(portraits.every(p=>p?.url==='/operator-portraits.jpg'));
 assert.equal(operatorPortrait('invalid'),null);
 const bytes=fs.readFileSync('public/operator-portraits.jpg');
 assert.deepEqual([...bytes.subarray(0,2)],[255,216]);assert.ok(bytes.length>10000&&bytes.length<250000);
});
test('gallery thumbnail is selectable as an explicit field uniform preview and independent equip survives',()=>{
 const source=fs.readFileSync('src/components/VaultModal.tsx','utf8');
 assert.match(source,/Inspect field uniform of /);
 assert.match(source,/inspect\(\{\.\.\.patch,outfitId:'field_operator'\},name\+' · Field uniform'\)/);
 assert.match(source,/onClick=\{\(\)=>equip\(preview.patch\)\}/);
 assert.match(source,/No profile changes until Equip/);
 const css=fs.readFileSync('src/components/VaultModal.css','utf8');
 assert.match(css,/grid-template-areas:"collection stage"/);assert.match(css,/grid-template-areas:"stage" "collection"/);
});
