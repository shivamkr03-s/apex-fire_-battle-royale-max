import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {planOfflineLoot83,offlineStartWalls83} from './loot83.mjs'
import {island8,inside8,dist8,BR_START_WALLS83,BR_WALL_CAP83} from './server/field.mjs'
import {Match} from './server/arena.mjs'
assert.equal(offlineStartWalls83(false,true,true),5)
assert.equal(offlineStartWalls83(false,true,false),1)
assert.equal(offlineStartWalls83(false,false,true),2)
assert.equal(offlineStartWalls83(true,false,true),9)
const {loot,boxes,vehicles}=island8()
assert.equal(loot.length,108)
assert.deepEqual(island8().loot,loot)
const count=Object.fromEntries(['rifle','vest','kit','wall'].map(t=>[t,loot.filter(q=>q.type===t).length]))
assert.deepEqual(count,{rifle:46,vest:26,kit:18,wall:18})
for(let i=36;i<loot.length;i++){
 const p=loot[i]
 assert(Math.hypot(p.x,p.z)<85,'loot out of bounds')
 assert(!boxes.some(o=>inside8(o,p.x,p.z,1)),'loot intersects solid')
 assert(!vehicles.some(v=>dist8(v,p)<3.5),'loot intersects vehicle')
 assert(loot.slice(0,i).every(q=>dist8(q,p)>=4.2),'new loot overlap')
}
assert(new Set(loot.map(p=>p.x+','+p.z)).size===108)
for(let i=0;i<8;i++){
 const angle=i*Math.PI/4+.18,x=Math.round(54*Math.cos(angle)),z=Math.round(54*Math.sin(angle))
 assert(loot.filter(q=>dist8(q,{x,z})<=21.2).length>=11,'missing landing district supply')
}
const source=readFileSync(new URL('land8.js',import.meta.url),'utf8')
const capacity=source.match(/island8\(\)\.loot\.length\+(\d+)\),pose=new wc\(\)/)
assert(capacity&&Number(capacity[1])>=island8().boxes.filter(q=>q.kind==='crate').length,'renderer must fit all base loot plus one pickup per destroyed crate')
console.log('Online layout: 36 → 108 pickups, all 8 districts supplied, type and renderer capacity verified')

function match(mode,n){
 const m=new Match('T','0',false,mode)
 for(let i=0;i<n;i++){assert(m.join({id:String(i),name:'Test'+i}));m.ready(String(i),true)}
 assert(m.start('0'));return m
}
for(const [mode,n] of [['solo',2],['duo',4],['squad',8]]){
 const m=match(mode,n),s=m.s,p=s.players[0]
 assert(s.players.every(q=>q.walls===BR_START_WALLS83&&q.meds===1))
 assert.equal(s.loot.length,108)
 s.countdown=0;p.air=null;p.y=0
 const wall=s.loot.findLast(q=>q.type==='wall')
 p.x=wall.x;p.z=wall.z
 assert.equal(m.action(p.id,{type:'use'}),'Wall inventory full')
 assert.equal(p.walls,5);assert(s.loot.includes(wall))
 p.walls=4
 assert.equal(m.action(p.id,{type:'use'}),undefined)
 assert.equal(p.walls,BR_WALL_CAP83);assert(!s.loot.includes(wall))
}
assert(match('cs',8).s.players.every(q=>q.walls===0&&q.meds===0))
assert(match('duel',2).s.players.every(q=>q.walls===2&&q.meds===2))
console.log('All three online BR modes start 5 walls; full inventory preserves pickup; CS/duel unchanged')

// 225 original pickups spanning a synthetic large-map fixture. Include
// vehicles and solids to check deterministic expansion, bounds, height and cap.
const anchors=[]
for(let i=0;i<225;i++){
 const x=(i%15-7)*46,z=(Math.floor(i/15)-7)*46
 anchors.push({position:{x,y:0,z},kind:i%2?'weapon':'ammo',rarity:'rare',weaponId:i%2?'p90_gilded':undefined,label:'Existing pickup'})
}
const obstacles=anchors.filter((_,i)=>i%5===0).map(({position:p})=>({minX:p.x-3,maxX:p.x+3,minZ:p.z-3,maxZ:p.z+3,minY:0,maxY:6}))
const offlineVehicles=anchors.filter((_,i)=>i%11===0).map(({position:p})=>({position:{x:p.x+5,z:p.z},radius:2}))
const groundHeightAt=(x,z)=>Math.sin(x/100)*.2+Math.cos(z/100)*.15
const opts={anchors,obstacles,vehicles:offlineVehicles,groundHeightAt,arenaRadius:900}
const bonus=planOfflineLoot83(opts)
assert.equal(bonus.length,160);assert.deepEqual(planOfflineLoot83(opts),bonus)
assert(bonus.some(q=>q.kind==='weapon')&&bonus.some(q=>q.kind==='gloo')&&bonus.some(q=>q.kind==='medkit'))
const existing=anchors.map(q=>q.position)
for(const b of bonus){
 const p=b.position
 assert(Number.isFinite(p.y)&&p.y===groundHeightAt(p.x,p.z))
 assert(existing.every(q=>Math.hypot(q.x-p.x,q.z-p.z)>=4.4))
 assert(!obstacles.some(o=>p.x>o.minX-1&&p.x<o.maxX+1&&p.z>o.minZ-1&&p.z<o.maxZ+1))
 assert(!offlineVehicles.some(v=>Math.hypot(v.position.x-p.x,v.position.z-p.z)<v.radius+1.3))
 existing.push(p)
}
assert(bonus.some(q=>q.position.z<-250)&&bonus.some(q=>q.position.z>250))
assert.equal(planOfflineLoot83({anchors,arenaRadius:5}).length,0)
console.log('Offline plan: bounded +160, actual terrain, solids, separation and remote map coverage verified')

// Run actual adapter with minimal mesh and world fixtures, not just plan math.
const script=readFileSync(new URL('loot83.mjs',import.meta.url),'utf8').replaceAll('export function ','function ')
class V{constructor(x=0,y=0,z=0){this.set(x,y,z)}set(x,y,z){Object.assign(this,{x,y,z});return this}}
const ctx={gO:(kind,rarity)=>({kind,rarity,position:new V(),visible:true}),U:V}
runInNewContext(script+'\nthis.addBattleRoyaleLoot83=addBattleRoyaleLoot83',ctx)
function stage(br){
 const objects=[],lootSpots=anchors.slice(0,30)
 return {br,world:{lootSpots,obstacles,vehicles:offlineVehicles,groundHeightAt,arenaRadius:900,group:{add:m=>objects.push(m)}},renderer:{domElement:{dataset:{}}},objects}
}
const training=stage(false)
ctx.addBattleRoyaleLoot83(training)
assert.equal(training.world.lootSpots.length,30);assert.equal(training.objects.length,0)
const br=stage(true)
ctx.addBattleRoyaleLoot83(br)
assert.equal(br.world.lootSpots.length,60)
assert.equal(br.objects.length,30)
assert(br.objects.every(m=>!m.visible&&Number.isFinite(m.position.y)))
assert.equal(JSON.parse(br.renderer.domElement.dataset.brLoot).total,60)
ctx.addBattleRoyaleLoot83(br)
assert.equal(br.world.lootSpots.length,60,'same match must not duplicate bonus loot')
console.log('Runtime adapter adds real pickup entries, initially hidden for flight; no non-BR or duplicate spawn')
