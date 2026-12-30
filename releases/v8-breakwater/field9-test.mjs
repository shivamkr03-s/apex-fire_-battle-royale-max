import assert from 'node:assert/strict'
import fs from 'node:fs'
import {startRift,tickRift} from './rift-rules.mjs'
import {brCombatDamage87} from './server/br-balance87.mjs'
import {guns} from './server/rules.mjs'
const {trailSpawn,trailDrive,trailStride}=new Function('V',fs.readFileSync('server/fleet-collision9.mjs','utf8').replaceAll('export function ','function ')+'\n'+fs.readFileSync('horse87.js','utf8')+'\n'+fs.readFileSync('trailMount.js','utf8')+'\nreturn {trailSpawn,trailDrive,trailStride}')({
 smoothstep:(t,a,b)=>t<a?0:t>b?1:(t-a)/(b-a),damp:(a,b,l,dt)=>a+(b-a)*(1-Math.exp(-l*dt))
})
const world={vehicles:[],obstacles:[],groundHeightAt:()=>0,arenaRadius:1247}
for(let i=0;i<360;i++){
 const a=i*Math.PI/180
 const p={x:1275*Math.cos(a),y:0,z:1275*Math.sin(a)}
 const site=trailSpawn(world,p,.03*i)
 assert(site&&Math.hypot(site.x,site.z)<1244)
}
const blocked={...world,obstacles:[{minX:-1000,maxX:1000,minZ:-1000,maxZ:1000,minY:0,maxY:30}]}
assert.equal(trailSpawn(blocked,{x:0,y:0,z:0}),null)
let speed=0,gaits=new Set()
for(let j=0;j<600;j++){speed=trailDrive(speed,1,1/60);gaits.add(trailStride(speed).gait)}
assert(speed>10.9&&speed<=11)
assert.deepEqual([...gaits],['Walk','Trot','Gallop'])
for(let i=0;i<240;i++)speed=trailDrive(speed,-1,1/60)
assert(speed<0&&speed>=-2.2)
let s=startRift(),p=s.player,foe=s.enemies[0]
Object.assign(foe,{x:p.x-1,z:p.z,wind:.01,target:{x:p.x,z:p.z}})
const hp=foe.hp
tickRift(s,{shield:true},.02)
assert.equal(p.hp,100);assert.equal(p.guards,1);assert.equal(p.ward,0)
assert(foe.hp<hp&&p.shield>0)
tickRift(s,{shield:true},.02);assert.equal(p.ward,0)
s=startRift();s.phase='reward';s.level=4;s.delay=.002
tickRift(s,{},.02)
const boss=s.enemies.find(x=>x.type==='sovereign')
assert(boss)
s.enemies=[boss];s.player.x=boss.x-1;s.player.z=boss.z
for(const [hp,stance] of [[.65,2],[.28,3]]){
 boss.hp=boss.maxHp*hp;boss.guard=0;s.player.fire=0
 tickRift(s,{fire:true},.03);assert.equal(boss.stance,stance);assert(boss.guard>1)
}
for(const w of guns){
 const before=Math.round(w.damage*.8),after=brCombatDamage87(w.damage,true)
 assert(after<before);assert.equal(brCombatDamage87(w.damage,false),w.damage)
 console.log('200 HP, base body damage, no armor, all shots connect:',w.damage,'old',before,Math.ceil(200/before),'hits, new',after,Math.ceil(200/after),'hits')
}
console.log('PASS 360 coast placements, obstructed spawn rejection, mount motion, shield cooldown and counter, two boss thresholds, BR-only changes')
