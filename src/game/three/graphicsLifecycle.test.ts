import test from 'node:test';
import assert from 'node:assert/strict';
import type {WebGLRenderer} from 'three';
import {cacheGraphicsProbe,releaseConfiguredRenderer} from './materials';

test('a valid renderer probe is cached including false, preventing repeat transient contexts',()=>{
 let calls=0;const probe=cacheGraphicsProbe(()=>{calls++;return false;});
 assert.equal(probe(),false);assert.equal(probe(),false);assert.equal(calls,1);
});
test('failed support probe does not permanently cache an unsupported device',()=>{
 let calls=0;const probe=cacheGraphicsProbe(()=>++calls===1?undefined:true);
 assert.equal(probe(),true);assert.equal(probe(),true);assert.equal(probe(),true);assert.equal(calls,2);
});
test('scene disposal releases owned WebGL resources, removes canvas and is idempotent',()=>{
 const events:string[]=[];
 const renderer={dispose:()=>events.push('dispose'),forceContextLoss:()=>events.push('lose'),domElement:{remove:()=>events.push('remove')}} as unknown as WebGLRenderer;
 releaseConfiguredRenderer(renderer);releaseConfiguredRenderer(renderer);
 assert.deepEqual(events,['dispose','lose','remove']);
});
test('a browser without context-loss extension still detaches canvas',()=>{
 let removed=false;
 const renderer={dispose:()=>{},forceContextLoss:()=>{throw new Error('unsupported');},domElement:{remove:()=>{removed=true;}}} as unknown as WebGLRenderer;
 releaseConfiguredRenderer(renderer);assert.equal(removed,true);
});
