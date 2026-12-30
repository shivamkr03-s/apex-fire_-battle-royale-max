import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {brCombatDamage87} from './server/br-balance87.mjs'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const three=require(process.env.APEX_THREE_CJS||'three')
const source=readFileSync(new URL('./brCombat87.js',import.meta.url),'utf8')
const {brBotReady87,brBotAction87,BrImpact87,lastBrImpact87,onlineBrImpacts87}
  =vm.runInNewContext(source+'\n;({brBotReady87,brBotAction87,BrImpact87,lastBrImpact87,onlineBrImpacts87})')
for(let i=1;i<250;i++){
  assert.equal(brCombatDamage87(i,false),i)
  assert(brCombatDamage87(i,true)>0&&brCombatDamage87(i,true)<=i)
  assert.equal(brCombatDamage87(i,true),Math.max(1,Math.round(i*.66)))
}
assert.equal(brCombatDamage87(0,true),0)
const npc={}
for(const now of [0,.2,.4]){
  assert(brBotReady87(npc,now))
  brBotAction87(npc,now)
}
assert(!brBotReady87(npc,.6))
assert(!brBotReady87(npc,1.1))
assert(brBotReady87(npc,1.21))
brBotAction87(npc,1.21)
brBotAction87(npc,3)
assert.equal(npc.brActions87,1)
const scene=new three.Scene()
const api={Mesh:three.Mesh,Geometry:three.IcosahedronGeometry,Material:three.MeshBasicMaterial,Vector:three.Vector3,Group:three.Group}
const pool=new BrImpact87(scene,api)
assert.equal(scene.children.length,1)
assert.equal(pool.slots.length,24)
assert(!pool.hit({x:NaN,y:1,z:1}))
assert(pool.hit({x:1,y:1,z:1}))
assert.equal(pool.slots.filter(p=>p.mesh.visible).length,4)
pool.step(.16)
assert(pool.slots[0].material.opacity<.76&&pool.slots[0].material.opacity>0)
pool.step(.2)
assert(pool.slots.every(p=>!p.mesh.visible))
for(let i=0;i<150;i++)pool.hit({x:i,y:1,z:i})
assert.equal(pool.slots.filter(p=>p.mesh.visible).length,24)
pool.clear()
assert(pool.slots.every(p=>!p.mesh.visible))
const state={br:true,events:[{id:1,n:8,to:'a'},{id:2,n:0,to:'a'},{id:3,n:15,to:'b'}],players:[{id:'a',x:1,y:0,z:1},{id:'b',x:99,y:0,z:99}]}
assert.equal(lastBrImpact87(state),3)
assert.equal(onlineBrImpacts87(pool,state,0,{x:0,z:0}),3)
assert.equal(pool.slots.filter(p=>p.mesh.visible).length,4)
pool.clear()
assert.equal(onlineBrImpacts87(pool,state,3,{x:0,z:0}),3)
assert(pool.slots.every(p=>!p.mesh.visible))
pool.close()
pool.close()
assert.equal(scene.children.length,0)
assert(!pool.hit({x:1,y:1,z:1}))
console.log('BR balance: symmetric abstract damage, NPC pacing, actual Three 24-particle pool, expiry, snapshot de-duplication, cleanup pass')
