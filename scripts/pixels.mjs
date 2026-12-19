// PNG I/O for CPU regression renders, using Node's built-in zlib.
import {inflateSync,deflateSync,crc32} from 'node:zlib';
import fs from 'node:fs';

export function loadTexture(name){
  const data=fs.readFileSync('public/'+name+'.png');
  const w=data.readUInt32BE(16),h=data.readUInt32BE(20);
  if(data[25]!==2||data[24]!==8||data[28]!==0)throw Error('Expected non-interlaced RGB texture');
  const parts=[];
  for(let i=8;i<data.length;){
    const len=data.readUInt32BE(i);
    if(data.toString('ascii',i+4,i+8)==='IDAT')parts.push(data.subarray(i+8,i+8+len));
    i+=12+len;
  }
  const raw=inflateSync(Buffer.concat(parts)),stride=w*3;
  const pixels=new Uint8Array(h*stride);
  let j=0,k=0;
  for(let y=0;y<h;y++){
    const op=raw[k++];
    for(let x=0;x<stride;x++){
      const a=x>=3?pixels[j-3]:0,b=y?pixels[j-stride]:0,c=y&&x>=3?pixels[j-stride-3]:0;
      const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);
      const pred=op===0?0:op===1?a:op===2?b:op===3?(a+b)>>1:pa<=pb&&pa<=pc?a:pb<=pc?b:c;
      pixels[j++]=raw[k++]+pred;
    }
  }
  return {w,h,pixels};
}
function chunk(tag,bytes){
  const r=Buffer.alloc(bytes.length+12);
  r.writeUInt32BE(bytes.length);r.write(tag,4);bytes.copy(r,8);
  r.writeUInt32BE(crc32(r.subarray(4,-4)),r.length-4);
  return r;
}
export function frame(file,w,h,pixels){
  const out=Buffer.alloc((1+w*3)*h);
  const header=Buffer.alloc(13);header.writeUInt32BE(w);header.writeUInt32BE(h,4);header[8]=8;header[9]=2;
  for(let y=0;y<h;y++)out.set(pixels.subarray(y*w*3,(y+1)*w*3),1+y*(1+w*3));
  fs.writeFileSync(file,Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),chunk('IDAT',deflateSync(out)),chunk('IEND',Buffer.alloc(0))]));
}
