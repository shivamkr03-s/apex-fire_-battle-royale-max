import test from 'node:test';
import assert from 'node:assert/strict';
import {ShadowCadence,shadowIntervalMs} from './ShadowCadence.ts';
test('high and medium update decorative shadows independently of a 60Hz main render, ultra remains full resolution cadence',()=>{
 for(const [preset,expected] of [['high',31],['medium',21],['ultra',61]]){
  const s=new ShadowCadence();let count=0;
  for(let i=0;i<=60;i++)if(s.due(i*1000/60,preset,false,0,0))count++;
  assert.equal(count,expected,preset);
 }
 assert.equal(shadowIntervalMs('low'),Infinity);
});
test('anchor change, return from flight, time reset and explicit resume refresh on the first frame',()=>{
 const s=new ShadowCadence();
 assert.equal(s.due(100,'high',false,0,0),true);
 assert.equal(s.due(105,'high',false,0,0),false);
 assert.equal(s.due(106,'high',false,8,0),true);
 assert.equal(s.due(107,'high',true,8,0),false);
 assert.equal(s.due(108,'high',false,8,0),true);
 assert.equal(s.due(50,'high',false,8,0),true);
 s.reset();assert.equal(s.due(51,'medium',false,8,0),true);
 assert.equal(s.due(200,'low',false,8,0),false);
 assert.equal(s.due(NaN,'high',false,8,0),false);
});
