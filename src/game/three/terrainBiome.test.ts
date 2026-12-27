import test from 'node:test';
import assert from 'node:assert/strict';
import {terrainBiome,terrainNoise} from './terrainBiome';
test('biome is deterministic, bounded, continuous and has distinct broad patches',()=>{
  const values=[];for(let x=-1000;x<=1000;x+=50)for(let z=-1000;z<=1000;z+=50){const a=terrainBiome(x,z,true);assert.deepEqual(a,terrainBiome(x,z,true));assert.ok(a.wet>=0&&a.wet<=1&&a.rock>=0&&a.rock<=1&&a.forest>=.12&&a.forest<=1);assert.ok(Math.abs(a.wet-terrainBiome(x+.01,z+.01,true).wet)<.001);values.push(a.wet)}
  assert.ok(Math.max(...values)-Math.min(...values)>.35);assert.notDeepEqual(terrainBiome(50,50,true),terrainBiome(50,50,false));assert.ok(Math.abs(terrainNoise(.9999,2,12)-terrainNoise(1.0001,2,12))<.001);
});
