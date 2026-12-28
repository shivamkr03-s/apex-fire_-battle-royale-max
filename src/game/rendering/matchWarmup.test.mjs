import test from 'node:test';import assert from 'node:assert/strict';
import {shouldWarmMatchAsset} from './matchWarmup.ts';
const input={screen:'title',hero:'phantom',outfit:'golden_oni',preset:'high'};
test('combat-only hero prewarm is deferred until visible lobby; data saver skips speculative download',()=>{
 assert.equal(shouldWarmMatchAsset(input),false);
 assert.equal(shouldWarmMatchAsset({...input,screen:'lobby'}),true);
 assert.equal(shouldWarmMatchAsset({...input,screen:'lobby',saveData:true}),false);
 assert.equal(shouldWarmMatchAsset({...input,screen:'lobby',visible:false}),false);
 assert.equal(shouldWarmMatchAsset({...input,screen:'lobby',preset:'low'}),false);
 assert.equal(shouldWarmMatchAsset({...input,screen:'lobby',outfit:'field_operator'}),false);
});
test('explicit match launch always requests needed field hero, including data saving',()=>{
 assert.equal(shouldWarmMatchAsset({...input,readyToPlay:true,saveData:true}),true);
 assert.equal(shouldWarmMatchAsset({...input,readyToPlay:true,hero:'ryder'}),false);
});
test('explicit match waits for ready model but falls through rejection or bounded timeout',async()=>{
 const {awaitMatchAsset}=await import('./matchWarmup.ts');
 await awaitMatchAsset(undefined);await awaitMatchAsset(Promise.resolve());await awaitMatchAsset(Promise.reject(Error('offline')));
 const start=Date.now();await awaitMatchAsset(new Promise(()=>{}),25);assert.ok(Date.now()-start>=15);
});
