import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
import {MatchMaterials,exactBoneUniformView} from './web-assets/match-gpu.mjs'
const req=createRequire(import.meta.url),entry=process.env.APEX_THREE??req.resolve('three')
const T=await import(pathToFileURL(entry).href)
const root=path.resolve(path.dirname(entry),'..')
const {GLTFLoader}=await import(pathToFileURL(path.join(root,'examples/jsm/loaders/GLTFLoader.js')).href)
const {default:BindingUtils}=await import(pathToFileURL(path.join(root,'src/renderers/webgpu/utils/WebGPUBindingUtils.js')).href)
const asset=fs.readFileSync('web-assets/quaternius-horse87-00433d6a01df850e.glb')
const gltf=await new GLTFLoader().parseAsync(asset.buffer.slice(asset.byteOffset,asset.byteOffset+asset.byteLength),'')
const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.1,100);scene.add(gltf.scene);scene.updateMatrixWorld(true)
const skeletons=new Set();scene.traverse(o=>{if(o.isSkinnedMesh)skeletons.add(o.skeleton)})
assert(skeletons.size>0)
const originals=new Map();let oldFailures=0,writes=0
// Use the actual pinned Three r187 upload helper with a queue that validates
// the byte range, mirroring the browser's original 4096 > 3200 rejection.
const bindings=new BindingUtils({get(b){return {buffer:{size:b.size}}},device:{queue:{writeBuffer(buffer,offset,array){assert(offset+array.byteLength<=buffer.size,'oversize uniform upload');writes++}}}})
const upload=s=>bindings.updateBinding({buffer:s.boneMatrices,size:s.bones.length*64,updateRanges:[]})
for(const skel of skeletons){
 assert.equal(skel.bones.length,50)
 assert.equal(exactBoneUniformView(skel),null)
 skel.computeBoneTexture()
 assert.equal(skel.boneMatrices.byteLength,4096)
 assert.equal(skel.bones.length*64,3200)
 originals.set(skel,skel.boneMatrices)
 assert.throws(()=>upload(skel),/oversize uniform upload/);oldFailures++
}
const mats=new MatchMaterials(scene)
for(let i=0;i<50;i++){
 mats.draw(scene,camera,()=>{
  for(const skel of skeletons){
   const original=originals.get(skel)
   assert.equal(skel.boneMatrices.byteLength,3200)
   assert.equal(skel.boneMatrices.buffer,original.buffer)
   assert.equal(skel.boneTexture.image.data,original)
   skel.update()
   upload(skel)
   assert.equal(skel.boneMatrices[0],original[0])
  }
 })
 for(const skel of skeletons)assert.equal(skel.boneMatrices,originals.get(skel))
}
assert.throws(()=>mats.draw(scene,camera,()=>{throw Error('draw interrupted')}),/draw interrupted/)
for(const skel of skeletons)assert.equal(skel.boneMatrices,originals.get(skel))
assert.equal(writes,skeletons.size*50);mats.dispose()
console.log('PASS real horse GLB: reproduced',oldFailures,'oversized 4096-byte writes to 3200-byte bindings; corrected',writes,'uploads via exact shared views, legacy texture identity and failure recovery preserved.')
