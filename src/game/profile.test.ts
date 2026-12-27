import test from 'node:test';
import assert from 'node:assert/strict';
import {createDefaultProfile} from './profile';
import {OUTFIT_BUNDLES} from './catalog';
test('fresh player starts with the licensed realistic operator and prior outfits remain available',()=>{
  const profile=createDefaultProfile();
  assert.equal(profile.equippedOutfitId,'field_operator');
  for(const id of ['field_operator','coast_ranger','golden_oni'])assert.ok(OUTFIT_BUNDLES.some(o=>o.id===id));
});
