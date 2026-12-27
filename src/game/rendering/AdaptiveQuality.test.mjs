import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptRenderQuality as adapt, initialQualityState as initial } from './AdaptiveQuality.ts';
test('60 fps load at 24 ms lowers resolution after two windows', () => {
  const a=adapt(initial(),1.25,1.25,24,60); assert.equal(a.changed,false);
  const b=adapt(a.state,a.ratio,1.25,24,60); assert.equal(b.changed,true); assert.ok(b.ratio<1.25);
});
test('severe load triggers immediately',()=>{assert.ok(adapt(initial(),1.25,1.25,45,60).ratio<1.25)});
test('stable recovery takes four samples and caps at maximum',()=>{let a={state:initial(),ratio:1};
  for(let i=0;i<3;i++){a=adapt(a.state,a.ratio,1.04,16.7,60);assert.equal(a.changed,false)}
  a=adapt(a.state,a.ratio,1.04,16.7,60);assert.equal(a.ratio,1.04)
});
test('30 fps limit does not mistake expected pacing for lag',()=>{let a={state:initial(),ratio:1};
  for(let i=0;i<6;i++) a=adapt(a.state,a.ratio,1,33.3,30);assert.equal(a.ratio,1)
});
test('manual resolution remains unchanged',()=>{const a=adapt(initial(),1.4,1.5,80,60,false);assert.equal(a.changed,false);assert.equal(a.ratio,1.4)});
test('oscillating load does not cause constant reallocation',()=>{let a={state:initial(),ratio:1};for(const ms of [24,16,24,16,24,16])a=adapt(a.state,a.ratio,1.5,ms,60);assert.equal(a.ratio,1)});
test('clamps down to floor and respects low max',()=>{let a=adapt(initial(),.68,1,80,60);assert.equal(a.ratio,.65);a=adapt(initial(),.5,.5,80,60);assert.equal(a.ratio,.5)});
test('invalid input leaves resolution unchanged',()=>{assert.equal(adapt(initial(),1,1.5,NaN,60).changed,false)});
