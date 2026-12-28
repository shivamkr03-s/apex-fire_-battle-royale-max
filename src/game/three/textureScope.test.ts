import test from 'node:test';import assert from 'node:assert/strict';
import type {WebGLRenderer} from 'three';
import {photoTileCache,PHOTO_TILE_BUDGET} from '../rendering/photoTileCache';
import {createTexturePack} from './materials';
test('actual lobby/world texture packs reuse immutable CPU tiles, not GPU textures or late mutations',async()=>{
 const oldDocument=globalThis.document,oldImage=globalThis.Image;const requests:string[]=[],draws:string[]=[];
 const no=()=>{};let waterWrites=0;
 const ctx={fillRect:no,clearRect:no,beginPath:no,moveTo:no,lineTo:no,stroke:no,ellipse:no,fill:no,createRadialGradient:()=>({addColorStop:no}),createImageData:(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:()=>{waterWrites++},drawImage:(image:{url:string})=>draws.push(image.url)};
 class MockImage {naturalWidth=1536;naturalHeight=1024;onload?:()=>void;onerror?:()=>void;url='';set src(url:string){this.url=url;requests.push(url);queueMicrotask(()=>this.onload?.());}}
 Object.assign(globalThis,{document:{createElement:()=>({width:0,height:0,getContext:()=>ctx})},Image:MockImage});
 const renderer={capabilities:{getMaxAnisotropy:()=>4}} as unknown as WebGLRenderer;
 try {
   const lobby=createTexturePack(renderer,'lobby');await lobby.ready;
   assert.deepEqual(requests,['/ph-diff.jpg','/ph-normal.jpg','/ph-rough.jpg']);
   assert.equal(draws.length,4);assert.equal(waterWrites,0);
   assert.equal(lobby.photo!.tarmac.map.image.width,512);assert.equal(lobby.photo!.sandstone.map.image.width,256);
   const tarmac=lobby.photo!.tarmac.map;const image=tarmac.image;lobby.dispose();requests.length=draws.length=0;
   const world=createTexturePack(renderer);await world.ready;
   assert.deepEqual(requests,['/ph-foliage-cluster.png','/ph-diff.jpg','/ph-normal.jpg','/ph-rough.jpg','/coastal-surfaces-diff.jpg','/coastal-surfaces-normal.jpg','/coastal-surfaces-rough.jpg']);
   assert.equal(draws.length,21);assert.equal(waterWrites,1);
   assert.equal(world.coastalPhoto!.bluePlaster.map.image.width,512);
   assert.equal(world.coastalPhoto!.palmBark.normalMap.image.width,256);
   assert.notEqual(world.photo!.tarmac.map,tarmac);assert.equal(world.photo!.tarmac.map.image,image);
   assert.equal(photoTileCache(document).retainedTiles,25);
   assert.equal(photoTileCache(document).retainedBytes,13631488);
   assert.ok(photoTileCache(document).retainedBytes<=PHOTO_TILE_BUDGET);
   world.dispose();requests.length=draws.length=0;
   const repeat=createTexturePack(renderer);await repeat.ready;
   assert.deepEqual(requests,[]);assert.deepEqual(draws,[]);assert.equal(repeat.photo!.tarmac.map.image,image);
   repeat.dispose();
 }finally{Object.assign(globalThis,{document:oldDocument,Image:oldImage});}
});

test('disposed lobby texture pack cannot be changed by a late atlas image',async()=>{
 const priorDoc=globalThis.document,priorImage=globalThis.Image;const pending: Array<{onload?:()=>void}>=[];
 const no=()=>{};const ctx={fillRect:no,clearRect:no,beginPath:no,moveTo:no,lineTo:no,stroke:no,ellipse:no,fill:no,createRadialGradient:()=>({addColorStop:no}),drawImage:no};
 class DelayedImage {naturalWidth=1536;naturalHeight=1024;onload?:()=>void;set src(_:string){pending.push(this);}}
 Object.assign(globalThis,{document:{createElement:()=>({width:0,height:0,getContext:()=>ctx})},Image:DelayedImage});
 try{
   const renderer={capabilities:{getMaxAnisotropy:()=>1}} as unknown as WebGLRenderer;
   const lobby=createTexturePack(renderer,'lobby'),texture=lobby.photo!.tarmac.map,placeholder=texture.image;
   lobby.dispose();assert.equal(pending.length,3);pending.forEach(i=>i.onload?.());await lobby.ready;
   assert.equal(texture.image,placeholder);assert.equal(texture.image.width,256);
   const next=createTexturePack(renderer,'lobby');await next.ready;assert.equal(pending.length,3);assert.equal(next.photo!.tarmac.map.image.width,512);next.dispose();
 }finally{Object.assign(globalThis,{document:priorDoc,Image:priorImage});}
});

test('cinematic lobby decodes two genuine PBR surfaces, no foliage or water',async()=>{
 const priorDoc=globalThis.document,priorImage=globalThis.Image;
 const requests:string[]=[],draws:string[]=[];const no=()=>{};let waterWrites=0;
 const ctx={fillRect:no,clearRect:no,beginPath:no,moveTo:no,lineTo:no,stroke:no,ellipse:no,fill:no,createRadialGradient:()=>({addColorStop:no}),drawImage:(image:{url:string})=>draws.push(image.url),putImageData:()=>waterWrites++};
 class MockImage {naturalWidth=1536;naturalHeight=1024;onload?:()=>void;url='';set src(url:string){this.url=url;requests.push(url);queueMicrotask(()=>this.onload?.());}}
 Object.assign(globalThis,{document:{createElement:()=>({width:0,height:0,getContext:()=>ctx})},Image:MockImage});
 try{
   const renderer={capabilities:{getMaxAnisotropy:()=>4}} as unknown as WebGLRenderer;
   const stage=createTexturePack(renderer,'stage');await stage.ready;
   assert.deepEqual(requests,['/ph-diff.jpg','/ph-normal.jpg','/ph-rough.jpg']);
   assert.equal(draws.length,6);assert.equal(waterWrites,0);
   assert.equal(stage.photo!.concrete.map.image.width,512);
   assert.equal(stage.photo!.tarmac.map.image.width,512);
   assert.equal(stage.photo!.grass.map.image.width,256);
   assert.equal(photoTileCache(document).retainedTiles,6);
   assert.equal(photoTileCache(document).retainedBytes,3145728);
   stage.dispose();
 }finally{Object.assign(globalThis,{document:priorDoc,Image:priorImage});}
});
