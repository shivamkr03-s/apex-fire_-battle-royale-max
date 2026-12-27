import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const dir=path.resolve('node_modules/three/examples/jsm/libs/basis');
const module={exports:{}};
new Function('require','module','exports','__dirname','__filename',fs.readFileSync(path.join(dir,'basis_transcoder.js'),'utf8'))(require,module,module.exports,dir,path.join(dir,'basis_transcoder.js'));
const B=await module.exports({wasmBinary:fs.readFileSync(path.join(dir,'basis_transcoder.wasm'))});B.initializeBasis();
const b=fs.readFileSync(process.argv[2]??'.asset-staging-realistic/cargo-transport-tevy.glb'),len=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+len)),bin=b.subarray(28+len,28+len+j.buffers[0].byteLength);
const crcTable=Uint32Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=(i&1)?0xedb88320^(i>>>1):i>>>1;return i});
function chunk(name,data){const type=Buffer.from(name),total=Buffer.concat([type,data]);let c=0xffffffff;for(const v of total)c=crcTable[(c^v)&255]^(c>>>8);const h=Buffer.alloc(4),t=Buffer.alloc(4);h.writeUInt32BE(data.length);t.writeUInt32BE((c^0xffffffff)>>>0);return Buffer.concat([h,total,t])}
function png(data,w,h,alpha=false){const channels=alpha?4:3,stride=w*channels+1;const raw=Buffer.alloc(stride*h);for(let y=0;y<h;y++){const off=y*stride;raw[off]=1;for(let x=0;x<w;x++)for(let k=0;k<channels;k++)raw[off+1+x*channels+k]=(data[(y*w+x)*4+k]-(x?data[(y*w+x-1)*4+k]:0)+256)%256;}const ih=Buffer.alloc(13);ih.writeUInt32BE(w);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=alpha?6:2;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',zlib.deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))])}
const chunks=[bin];let byteLength=bin.length;function append(v){const n=(4-byteLength%4)%4;if(n){chunks.push(Buffer.alloc(n));byteLength+=n}const out=byteLength;chunks.push(v);byteLength+=v.length;return out;}
// Alpha-cutout foliage must keep its source opacity instead of becoming opaque cards.
const alphaImages=new Set(j.materials.filter(m=>m.alphaMode==='MASK'||m.alphaMode==='BLEND').map(m=>j.textures[m.pbrMetallicRoughness?.baseColorTexture?.index]?.extensions?.KHR_texture_basisu?.source).filter(i=>i!==undefined));
for(const [imageIndex,im] of j.images.entries()){const v=j.bufferViews[im.bufferView],f=new B.KTX2File(bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength));if(!f.isValid()||!f.startTranscoding())throw Error('Invalid KTX2');const max=im.name.includes('orm')?256:512;let mip=0;while(Math.max(f.getWidth(),f.getHeight())/(2**mip)>max&&mip<f.getLevels()-1)mip++;const info=f.getImageLevelInfo(mip,0,0);const data=new Uint8Array(f.getImageTranscodedSizeInBytes(mip,0,0,13));if(!f.transcodeImage(data,mip,0,0,13,0,-1,-1))throw Error('decode failed');const image=png(data,info.origWidth,info.origHeight,alphaImages.has(imageIndex));f.close();f.delete();im.bufferView=j.bufferViews.push({buffer:0,byteOffset:append(image),byteLength:image.length})-1;im.mimeType='image/png';console.log(im.name,info.origWidth,info.origHeight,image.length);}
for(const t of j.textures){t.source=t.extensions.KHR_texture_basisu.source;delete t.extensions.KHR_texture_basisu;if(!Object.keys(t.extensions).length)delete t.extensions;}
j.extensionsUsed=j.extensionsUsed.filter(x=>x!=='KHR_texture_basisu');j.extensionsRequired=j.extensionsRequired.filter(x=>x!=='KHR_texture_basisu');
const pad=(4-byteLength%4)%4;if(pad){chunks.push(Buffer.alloc(pad));byteLength+=pad}j.buffers[0].byteLength=byteLength;
let json=Buffer.from(JSON.stringify(j));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);const payload=Buffer.concat(chunks),header=Buffer.alloc(12),jh=Buffer.alloc(8),bh=Buffer.alloc(8);header.writeUInt32LE(0x46546c67);header.writeUInt32LE(2,4);header.writeUInt32LE(12+8+json.length+8+payload.length,8);jh.writeUInt32LE(json.length);jh.writeUInt32LE(0x4e4f534a,4);bh.writeUInt32LE(payload.length);bh.writeUInt32LE(0x004e4942,4);const result=Buffer.concat([header,jh,json,bh,payload]);fs.writeFileSync(process.argv[3]??'public/transport-aircraft.glb',result);console.log('Portable transport',result.length);
