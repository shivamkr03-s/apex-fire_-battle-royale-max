// Focused geometry/attachment test. Usage: node forged-environment-test.mjs
// /absolute/path/to/three/build/three.module.js . Actual GPU tests are separate.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {pathToFileURL} from 'node:url'
const T=await import(process.argv[2]?pathToFileURL(process.argv[2]).href:'three')
const assets=fs.readdirSync('web-assets').filter(n=>n.startsWith('apex-client')&&n.endsWith('.js'))
const bundle=fs.readFileSync('web-assets/'+assets[0],'utf8')
const start=bundle.indexOf('function w7(e,t){e.updateMatrixWorld')
const end=bundle.indexOf('function T7(e,t){',start)
assert(start>=0&&end>start)
const originalFit=bundle.slice(start,end)
const model=new T.Group()
for(let i=0;i<4;i++){
 const mo=new T.Mesh(new T.BoxGeometry(5.5,1.25,.75),new T.MeshStandardMaterial());mo.position.y=.625;model.add(mo)
}
const pack=new T.Group();pack.add(new T.Mesh(new T.BoxGeometry(.33,.35,.16),new T.MeshStandardMaterial()))
class Loader { async loadAsync(url){return {scene:url.includes('pack')?pack:model}} }
const body={dataset:{}}
const ctx=vm.createContext({G:T.Group,U:T.Vector3,xl:T.Box3,rp:T.InstancedMesh,v8:Loader,document:{body},console})
vm.runInContext(originalFit+'\n'+fs.readFileSync('forgedVisuals.js','utf8'),ctx)
const boxes=[
 {id:'mil_low_1',minX:-2.75,maxX:2.75,minY:0,maxY:1.25,minZ:-.375,maxZ:.375},
 {id:'vill_wall_w',minX:-.375,maxX:.375,minY:0,maxY:1.2,minZ:3,maxZ:9},
 {id:'ignored',minX:2,maxX:4,minY:0,maxY:1,minZ:2,maxZ:4},
]
const group=new T.Group(),scene=new T.Scene();scene.add(group)
for(const b of boxes){b.mesh=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial());group.add(b.mesh)}
const cloneInputs=boxes.map(({mesh,...b})=>({...b}))
const game={world:{group,obstacles:boxes},renderer:{domElement:{dataset:{}}},config:{graphicsPreset:'high'},isSoftwareGl:false}
ctx.game=game
vm.runInContext('breakwaterCovers(game)',ctx)
await new Promise(r=>setTimeout(r,10))
assert.equal(game.renderer.domElement.dataset.forgedCovers,'2')
assert.equal(group.children.length,4)
const root=group.children[3]
assert.equal(root.children.length,4)
assert(root.children.every(o=>o.count===2))
assert(root.children.every(o=>o.castShadow&&o.receiveShadow))
assert.equal(boxes[0].mesh.visible,false);assert.equal(boxes[1].mesh.visible,false);assert.equal(boxes[2].mesh.visible,true)
for(let i=0;i<2;i++){
 const b=boxes[i],batch=root.children[0],m=new T.Matrix4()
 batch.getMatrixAt(i,m);batch.geometry.computeBoundingBox()
 const worldBounds=batch.geometry.boundingBox.clone().applyMatrix4(m)
 for(const [actual,expected] of [[worldBounds.min.x,b.minX],[worldBounds.max.x,b.maxX],[worldBounds.min.y,b.minY],[worldBounds.max.y,b.maxY],[worldBounds.min.z,b.minZ],[worldBounds.max.z,b.maxZ]])assert(Math.abs(actual-expected)<1e-5)
}
assert.deepEqual(boxes.map(({mesh,...b})=>({...b})),cloneInputs)
const rig={root:new T.Group(),torso:new T.Group()}
scene.add(rig.root);rig.root.add(rig.torso)
const old=new T.Mesh(new T.BoxGeometry(.3,.3,.1),new T.MeshStandardMaterial());old.name='Traverse pack';rig.torso.add(old)
ctx.rig=rig
vm.runInContext("breakwaterPack(rig,'field')",ctx)
await new Promise(r=>setTimeout(r,10))
assert.equal(body.dataset.forgedPack,'loaded');assert.equal(old.visible,false)
assert.equal(rig.torso.children.length,2)
assert.equal(rig.torso.children[1].name,'Original woven soft-shell field pack')
assert.notEqual(rig.torso.children[1].children[0].geometry,pack.children[0].geometry)
vm.runInContext("breakwaterPack(rig,'field')",ctx)
assert.equal(rig.torso.children.length,2)
console.log('PASS: exact rotated collider envelope, 4 batched cover draws, untouched collision records, ignored cover unchanged, skeletal pack cloned/attached once')
const brush={addColorStop(){}}
const mockCtx={createRadialGradient:()=>brush,fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}}
ctx.document.createElement=()=>({width:0,height:0,getContext:()=>mockCtx})
ctx.am=T.CanvasTexture;ctx.X=T.MeshStandardMaterial;ctx.Eg=T.PlaneGeometry;ctx.wc=T.Object3D
game.config.mapId='emerald_island';game.world.groundHeightAt=()=>0
vm.runInContext('breakwaterPatina(game)',ctx)
assert.equal(game.renderer.domElement.dataset.surfacePatina,'108')
const decal=group.getObjectByName('Instanced weathered asphalt patina')
assert(decal.isInstancedMesh&&decal.count===108&&decal.userData.airHidden)
for(let i=0;i<decal.count;i++){
 const m=new T.Matrix4();decal.getMatrixAt(i,m)
 const [x,y,z]=m.elements.slice(12,15)
 assert(Math.abs(y-.049)<1e-6)
 assert(!boxes.some(b=>x>b.minX-.8&&x<b.maxX+.8&&z>b.minZ-.8&&z<b.maxZ+.8))
 assert(Math.abs(x)<=3.4||Math.abs(z)<=3.4)
}
console.log('PASS: 108 seeded road patina positions at fixed visual offset, no new collision, bounded to road')
// Check the real exported GLB bounding metadata as well: rotated unbaked
// node transforms can cause Three's fast bounds to over-estimate dimensions.
function readGLB(name){
 const b=fs.readFileSync('web-assets/'+name)
 assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length)
 return JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)))
}
const data=readGLB('forged-environment.glb')
const lows=[Infinity,Infinity,Infinity],highs=[-Infinity,-Infinity,-Infinity]
for(const n of data.nodes){
 if(n.mesh===undefined)continue
 assert((n.translation??[0,0,0]).every(v=>Math.abs(v)<1e-6))
 assert((n.rotation??[0,0,0,1]).every((v,i)=>Math.abs(v-(i===3?1:0))<1e-6))
 assert((n.scale??[1,1,1]).every(v=>Math.abs(v-1)<1e-6))
 for(const p of data.meshes[n.mesh].primitives){
  const a=data.accessors[p.attributes.POSITION]
  for(let i=0;i<3;i++){lows[i]=Math.min(lows[i],a.min[i]);highs[i]=Math.max(highs[i],a.max[i])}
 }
}
const expected=[-2.75,0,-.375,2.75,1.25,.375]
assert([...lows,...highs].every((v,i)=>Math.abs(v-expected[i])<1e-5))
assert.equal(data.images.length,2);assert(data.images.every(i=>i.bufferView!==undefined))
const packData=readGLB('forged-pack.glb');assert.equal(packData.images.length,4);assert(packData.images.every(i=>i.bufferView!==undefined))
console.log('PASS: original GLB export has exact concrete dimensions, baked transforms and embedded PBR maps')
