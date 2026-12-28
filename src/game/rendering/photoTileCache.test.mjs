import test from 'node:test';import assert from 'node:assert/strict';
import {PhotoTileCache} from './photoTileCache.ts';
test('concurrent tile requests share the source and identical immutable canvas; failures retry and LRU stays bounded',async()=>{
 const old=globalThis.Image,images=[];let crops=0;
 class MockImage {
  naturalWidth=1536;naturalHeight=1024;set src(url){this.url=url;images.push(this);}
 }
 globalThis.Image=MockImage;
 const doc={createElement:()=>({width:0,height:0,getContext:()=>({drawImage:()=>crops++})})};
 const cache=new PhotoTileCache(doc,2*16*16*4);
 const a={id:'a',size:16,column:0,row:0},b={id:'b',size:16,column:1,row:0},c={id:'c',size:16,column:2,row:0};
 try{
  const first=cache.acquire('/atlas',[a]),second=cache.acquire('/atlas',[a,b]);
  assert.equal(images.length,1);images[0].onload();
  const [[tile],[same,other]]=await Promise.all([first,second]);assert.equal(tile,same);assert.notEqual(tile,other);assert.equal(crops,2);
  assert.equal(cache.retainedBytes,2048);assert.equal(cache.retainedTiles,2);
  const third=cache.acquire('/atlas',[c]);assert.equal(images.length,2);images[1].onload();await third;
  assert.equal(cache.retainedTiles,2);assert.equal(cache.retainedBytes,2048);
  const again=cache.acquire('/atlas',[a]);assert.equal(images.length,3);images[2].onerror();assert.deepEqual(await again,[null]);
  const retry=cache.acquire('/atlas',[a]);assert.equal(images.length,4);images[3].onload();assert.ok((await retry)[0]);assert.equal(cache.retainedTiles,2);
 }finally{globalThis.Image=old;}
});
