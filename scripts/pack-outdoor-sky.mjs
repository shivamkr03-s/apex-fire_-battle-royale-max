// Derive a mobile-sized Radiance HDR from the original CC0 Poly Haven sky.
// The direct game light supplies the sun; cap the captured solar disk for
// ambient/specular lighting, preserving colour ratios and sky detail.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {FloatType} from 'three';
const source=fs.readFileSync(process.argv[2]);
assert.equal(crypto.createHash('md5').update(source).digest('hex'),'4398fb83b085aed97cef788cda6f9e2d');
const p=new HDRLoader().setDataType(FloatType).parse(source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength));
assert.equal(p.width,1024);assert.equal(p.height,512);
const w=p.width/2,h=p.height/2,bytes=[Buffer.from('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y '+h+' +X '+w+'\n')];
let brightest=0,best=[0,0];
for(let y=0;y<h;y++){
 const row=Array.from({length:4},()=>Buffer.alloc(w));
 for(let x=0;x<w;x++){
  const rgb=[0,0,0];
  for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++) {
   const i=((y*2+dy)*p.width+x*2+dx)*4;
   for(let c=0;c<3;c++)rgb[c]+=p.data[i+c]/4;
  }
  const max=Math.max(...rgb);
  if(max>brightest){brightest=max;best=[x,y];}
  const gain=max>16?16/max:1;
  for(let c=0;c<3;c++)rgb[c]*=gain;
  // Fill only the unphotographed nadir with quiet ground bounce so reflective
  // materials do not read as black metal below the horizon.
  if(y>h/2+2){
   const f=Math.min(1,(y-h/2-2)/(h*.12));
   for(let c=0;c<3;c++)rgb[c]=rgb[c]*(1-f)+[.13,.115,.095][c]*f;
  }
  const peak=Math.max(...rgb);
  if(peak<1e-30)continue;
  const exp=Math.floor(Math.log2(peak))+1,scale=256/2**exp;
  for(let c=0;c<3;c++)row[c][x]=Math.min(255,Math.round(rgb[c]*scale));
  row[3][x]=exp+128;
 }
 bytes.push(Buffer.from([2,2,w>>8,w&255]));
 // Radiance RLE literal runs are bounded, valid for all decoders.
 for(const channel of row)for(let x=0;x<w;x+=128){
  const n=Math.min(128,w-x),block=channel.subarray(x,x+n);
  if(block.every(v=>v===block[0])&&n<128)bytes.push(Buffer.from([128+n,block[0]]));
  else bytes.push(Buffer.from([n]),block);
 }
}
const out=Buffer.concat(bytes);fs.writeFileSync(process.argv[3]??'public/outdoor-sky.hdr',out);
console.log('Mobile HDR:',w,h,out.length,'captured sun pixel:',best,'original peak:',brightest,'sha256:',crypto.createHash('sha256').update(out).digest('hex'));
