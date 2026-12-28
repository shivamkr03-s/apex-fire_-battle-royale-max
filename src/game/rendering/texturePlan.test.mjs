import test from 'node:test';import assert from 'node:assert/strict';
import {texturePlan,needsTerrainTextures} from './texturePlan.ts';
test('lobby only decodes photo cells used by deck and cobble; no world foliage/water',()=>{
 assert.deepEqual(texturePlan('lobby','map'),['tarmac','cobble']);
 for(const c of ['normalMap','roughnessMap'])assert.deepEqual(texturePlan('lobby',c),['tarmac']);
 assert.equal(needsTerrainTextures('lobby'),false);
});
test('match retains all photographed surfaces and world textures; disabled retains none',()=>{
 for(const c of ['map','normalMap','roughnessMap']){
  assert.equal(texturePlan(true,c).length,5);assert.deepEqual(texturePlan(false,c),[]);
 }
 assert.equal(needsTerrainTextures(true),true);assert.equal(needsTerrainTextures(false),false);
});
