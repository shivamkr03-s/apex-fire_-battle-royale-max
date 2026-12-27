import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve('.asset-staging-realistic/rock_face_02');
const g=JSON.parse(fs.readFileSync(path.join(root,'scene.gltf'),'utf8'));
const chunks=[fs.readFileSync(path.join(root,g.buffers[0].uri))];
let size=chunks[0].length;
const pad=n=>(4-n%4)%4;
for(const image of g.images){
  const bytes=fs.readFileSync(path.join(root,'small-'+path.basename(image.uri)));
  const padding=pad(size);if(padding){chunks.push(Buffer.alloc(padding));size+=padding}
  image.bufferView=g.bufferViews.length;g.bufferViews.push({buffer:0,byteOffset:size,byteLength:bytes.length});
  chunks.push(bytes);size+=bytes.length;delete image.uri;image.mimeType='image/jpeg';
}
const padding=pad(size);if(padding){chunks.push(Buffer.alloc(padding));size+=padding}
g.buffers=[{byteLength:size}];
let json=Buffer.from(JSON.stringify(g));json=Buffer.concat([json,Buffer.alloc(pad(json.length),32)]);
const binary=Buffer.concat(chunks);
const header=Buffer.alloc(12);header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(12+8+json.length+8+binary.length,8);
const jh=Buffer.alloc(8);jh.writeUInt32LE(json.length,0);jh.writeUInt32LE(0x4e4f534a,4);
const bh=Buffer.alloc(8);bh.writeUInt32LE(binary.length,0);bh.writeUInt32LE(0x004e4942,4);
const out=Buffer.concat([header,jh,json,bh,binary]);fs.writeFileSync('public/ph-rock-face.glb',out);
console.log('verified GLB',out.length,'bytes',g.accessors[g.meshes[0].primitives[0].indices].count/3,'triangles');
