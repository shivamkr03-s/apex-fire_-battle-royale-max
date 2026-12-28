// Unpack the release's meshopt views for the Blender contact-sheet importer.
// These are temporary read-only conversions, not new runtime models.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
await MeshoptDecoder.ready;
const [source,dest]=process.argv.slice(2);assert.ok(source&&dest);
const bytes=fs.readFileSync(source),n=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,20+n).toString()),bin=bytes.subarray(28+n);
let offset=0;const chunks=[];
for(const view of json.bufferViews){
 const ext=view.extensions?.EXT_meshopt_compression;let buf;
 if(ext){
  assert.equal(ext.buffer,0);buf=new Uint8Array(ext.count*ext.byteStride);
  MeshoptDecoder.decodeGltfBuffer(buf,ext.count,ext.byteStride,bin.subarray(ext.byteOffset,ext.byteOffset+ext.byteLength),ext.mode,ext.filter??'NONE');buf=Buffer.from(buf);
  delete view.extensions.EXT_meshopt_compression;if(!Object.keys(view.extensions).length)delete view.extensions;
 }else{assert.equal(view.buffer,0);buf=bin.subarray(view.byteOffset??0,(view.byteOffset??0)+view.byteLength);}
 assert.equal(buf.length,view.byteLength);view.buffer=0;view.byteOffset=offset;chunks.push(buf);
 const pad=(4-buf.length%4)%4;if(pad)chunks.push(Buffer.alloc(pad));offset+=buf.length+pad;
}
json.buffers=[{byteLength:offset}];
for(const texture of json.textures??[]){if(texture.extensions?.EXT_texture_webp){texture.source=texture.extensions.EXT_texture_webp.source;delete texture.extensions.EXT_texture_webp;if(!Object.keys(texture.extensions).length)delete texture.extensions;}}
for(const k of ['extensionsUsed','extensionsRequired'])if(json[k])json[k]=json[k].filter(x=>!['EXT_meshopt_compression','EXT_texture_webp'].includes(x));
const raw=Buffer.from(JSON.stringify(json)),j=Buffer.concat([raw,Buffer.alloc((4-raw.length%4)%4,32)]),b=Buffer.concat(chunks),h=Buffer.alloc(12),jh=Buffer.alloc(8),bh=Buffer.alloc(8);
h.writeUInt32LE(0x46546c67,0);h.writeUInt32LE(2,4);h.writeUInt32LE(28+j.length+b.length,8);jh.writeUInt32LE(j.length,0);jh.writeUInt32LE(0x4e4f534a,4);bh.writeUInt32LE(b.length,0);bh.writeUInt32LE(0x004e4942,4);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,Buffer.concat([h,jh,j,bh,b]));
