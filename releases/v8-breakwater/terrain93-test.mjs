import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {createRequire} from 'node:module'
const T=await import(pathToFileURL(process.env.APEX_THREE??createRequire(import.meta.url).resolve('three')).href)
const source=fs.readFileSync('terrainTiles93.js','utf8')
const tile=new Function('U','xl','rd','J','yd',source+'\nreturn terrainTiles93')(T.Vector3,T.Box3,T.BufferGeometry,T.Mesh,T.MeshBasicMaterial)
const world={arenaRadius:1247,group:new T.Group()}
const g=new T.RingGeometry(0,1247,512,250).rotateX(-Math.PI/2)
const p=g.attributes.position
for(let i=0;i<p.count;i++)p.setY(i,Math.sin(p.getX(i)*.017)*Math.cos(p.getZ(i)*.019)*7)
g.computeVertexNormals()
const m=new T.MeshStandardMaterial(),mesh=new T.Mesh(g,m)
mesh.userData.flightTerrainFull=true;mesh.receiveShadow=true;world.group.add(mesh)
const screen={dataset:{}},result=tile(world,screen)
assert.ok(result&&result.pieces.length>=50)
assert.equal(result.mesh.geometry,g);assert.equal(mesh.children.length,result.pieces.length)
assert.equal(mesh.material.visible,false)
const seen=new Map()
const key=(a,b,c)=>a+':'+b+':'+c
for(let j=0;j<g.index.count;j+=3){const k=key(g.index.getX(j),g.index.getX(j+1),g.index.getX(j+2));seen.set(k,(seen.get(k)||0)+1)}
let total=0
for(const o of result.pieces){
 const part=o.geometry,indices=part.index
 assert.equal(o.material,m);assert.equal(o.receiveShadow,true);assert.equal(o.raycast(new T.Raycaster(),[]),undefined)
 for(const [name,attr] of Object.entries(g.attributes))assert.equal(part.attributes[name],attr)
 for(let i=0;i<indices.count;i+=3){const k=key(indices.getX(i),indices.getX(i+1),indices.getX(i+2));assert.ok(seen.get(k)>0);seen.set(k,seen.get(k)-1)}
 total+=indices.count/3
 const v=new T.Vector3()
 for(let i=0;i<indices.count;i+=Math.max(1,Math.floor(indices.count/1500))){v.fromBufferAttribute(p,indices.getX(i));assert.ok(part.boundingBox.containsPoint(v));assert.ok(part.boundingSphere.containsPoint(v))}
}
assert.equal(total,g.index.count/3);assert.ok([...seen.values()].every(v=>v===0))
world.group.updateMatrixWorld(true)
let values=[]
for(const at of [0,320,680,1020])for(let k=0;k<8;k++){
 const a=k*Math.PI/4,cam=new T.PerspectiveCamera(58,16/9,.105,2900)
 cam.position.set(at,4,0);cam.lookAt(at+Math.sin(a)*100,4,Math.cos(a)*100);cam.updateMatrixWorld()
 const fr=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
 const drawn=result.pieces.filter(o=>fr.intersectsObject(o)).reduce((sum,o)=>sum+o.geometry.index.count/3,0)
 assert.ok(drawn>0&&drawn<total)
 values.push(drawn)
}
const median=values.sort((a,b)=>a-b)[Math.floor(values.length/2)]
assert.ok(median<total*.65,`median ${median} vs ${total}`)
mesh.visible=false;let rendered=0;world.group.traverseVisible(o=>{if(o.name.startsWith('Terrain tile'))rendered++});assert.equal(rendered,0)
assert.equal(tile(world,screen),null)
const compiled=fs.readFileSync('ApexV8Web.html','utf8');assert.ok(compiled.includes('this.terrainTiles93=terrainTiles93(this.world,this.renderer.domElement)'))
console.log('PASS exact original triangle multiset',total,'triangles;',result.pieces.length,'bounded tiles; 32 cameras, median submitted terrain triangles',median,'reduction',((1-median/total)*100).toFixed(1)+'%; flight toggle, CPU source and shared materials preserved.')
const tier=new Function(source+'\nreturn foliageTier93')()
const scene={config:{graphicsPreset:'ultra',resolutionScale:0},cadence:{reflectionSuppressed:false},renderer:{domElement:{dataset:{}}}}
assert.equal(tier(scene),'ultra')
scene.cadence.reflectionSuppressed=true;assert.equal(tier(scene),'medium');assert.equal(scene.config.graphicsPreset,'ultra')
scene.config.resolutionScale=1;assert.equal(tier(scene),'ultra')
scene.config.resolutionScale=0;scene.cadence.reflectionSuppressed=false;assert.equal(tier(scene),'ultra')
assert.equal(scene.renderer.domElement.dataset.foliageTier,'ultra')
for(const fn of ['c7','v7','bC'])assert.ok(compiled.includes(fn+'(this.world.group,this.player.position.x,this.player.position.z,foliageTier93(this)'))
console.log('PASS temporary decorative foliage reduction under sustained load, recovery and fixed-quality override; no change to user preference.')
