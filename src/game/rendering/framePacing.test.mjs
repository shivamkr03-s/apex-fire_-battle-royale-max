import test from 'node:test';import assert from 'node:assert/strict';
import {FramePacer} from './framePacing.ts';
const count=(display,target)=>{let n=0;const p=new FramePacer();for(let i=0;i<display*3;i++)if(p.shouldRender(i*1000/display,target))n++;return n/3;};
test('frame pacer meets 90 FPS and 45 FPS targets on a 120 Hz display instead of rounding down',()=>{assert.ok(Math.abs(count(120,90)-90)<1);assert.ok(Math.abs(count(120,45)-45)<1);assert.ok(Math.abs(count(120,60)-60)<1);assert.equal(count(60,120),60);assert.equal(count(120,0),120);});
test('frame pacer resets on target changes, pause/resume and prolonged stalls without burst',()=>{const p=new FramePacer();assert.ok(p.shouldRender(0,60));assert.equal(p.shouldRender(8,60),false);assert.ok(p.shouldRender(8,120));p.reset();assert.ok(p.shouldRender(1000,90));assert.ok(p.shouldRender(8000,90));assert.equal(p.shouldRender(8001,90),false);assert.equal(p.shouldRender(NaN,90),false);});
