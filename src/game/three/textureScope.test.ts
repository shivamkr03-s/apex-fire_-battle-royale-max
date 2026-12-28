import test from 'node:test';import assert from 'node:assert/strict';
import type {WebGLRenderer} from 'three';
import {createTexturePack} from './materials';
test('actual texture pack issues three lobby atlas requests and four crops, versus all terrain channels and foliage',async()=>{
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
   lobby.dispose();requests.length=draws.length=0;
   const world=createTexturePack(renderer);await world.ready;
   assert.deepEqual(requests,['/ph-foliage-cluster.png','/ph-diff.jpg','/ph-normal.jpg','/ph-rough.jpg']);
   assert.equal(draws.length,16);assert.equal(waterWrites,1);world.dispose();
 }finally{Object.assign(globalThis,{document:oldDocument,Image:oldImage});}
});
