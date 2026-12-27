import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve('.asset-staging-realistic/apartment');
const src=JSON.parse(fs.readFileSync(path.join(root,'scene.gltf'),'utf8'));
const bin=fs.readFileSync(path.join(root,src.buffers[0].uri));
const out={asset:{version:'2.0',generator:'Apex Fire compact licensed module',copyright:'Poly Haven, James Ray Cock; CC0'},scenes:[{nodes:[0,1]}],scene:0,nodes:[],meshes:[],accessors:[],bufferViews:[],buffers:[],materials:structuredClone(src.materials.slice(0,2)),textures:structuredClone(src.textures.slice(0,6)),images:structuredClone(src.images.slice(0,3)),samplers:src.samplers};
let bytes=0;const chunks=[];const pad=n=>(4-n%4)%4;
function append(buf){let p=pad(bytes);if(p){chunks.push(Buffer.alloc(p));bytes+=p}const pos=bytes;chunks.push(buf);bytes+=buf.length;return pos}
const viewMap=new Map(),accessorMap=new Map();
function view(i){if(viewMap.has(i))return viewMap.get(i);const v=structuredClone(src.bufferViews[i]),offset=v.byteOffset??0;v.byteOffset=append(bin.subarray(offset,offset+v.byteLength));v.buffer=0;let n=out.bufferViews.push(v)-1;viewMap.set(i,n);return n}
function acc(i){if(accessorMap.has(i))return accessorMap.get(i);const a=structuredClone(src.accessors[i]);if(a.bufferView!==undefined)a.bufferView=view(a.bufferView);if(a.sparse){a.sparse.indices.bufferView=view(a.sparse.indices.bufferView);a.sparse.values.bufferView=view(a.sparse.values.bufferView)}let n=out.accessors.push(a)-1;accessorMap.set(i,n);return n}
for(const name of ['window_centered_large_02','window_centered_small_02']){
 const node=src.nodes.find(n=>n.name===name);const mesh=structuredClone(src.meshes[node.mesh]);
 for(const p of mesh.primitives){p.indices=acc(p.indices);for(const k in p.attributes)p.attributes[k]=acc(p.attributes[k]);}
 const index=out.meshes.push(mesh)-1;out.nodes.push({name,mesh:index});
}
for(const im of out.images){const b=fs.readFileSync(path.join(root,'small-'+path.basename(im.uri)));im.bufferView=out.bufferViews.push({buffer:0,byteOffset:append(b),byteLength:b.length})-1;delete im.uri;im.mimeType='image/jpeg';}
out.materials[1].alphaMode='OPAQUE';
if(pad(bytes)){chunks.push(Buffer.alloc(pad(bytes)));bytes+=pad(bytes)}
out.buffers=[{byteLength:bytes}];let json=Buffer.from(JSON.stringify(out));json=Buffer.concat([json,Buffer.alloc(pad(json.length),32)]);const binary=Buffer.concat(chunks);
const h=Buffer.alloc(12);h.writeUInt32LE(0x46546c67,0);h.writeUInt32LE(2,4);h.writeUInt32LE(12+8+json.length+8+binary.length,8);
const jh=Buffer.alloc(8);jh.writeUInt32LE(json.length,0);jh.writeUInt32LE(0x4e4f534a,4);const bh=Buffer.alloc(8);bh.writeUInt32LE(binary.length,0);bh.writeUInt32LE(0x004e4942,4);
const b=Buffer.concat([h,jh,json,bh,binary]);fs.writeFileSync('public/ph-facade-windows.glb',b);
console.log('Facade modules',out.nodes.map(n=>n.name),b.length,'bytes');
