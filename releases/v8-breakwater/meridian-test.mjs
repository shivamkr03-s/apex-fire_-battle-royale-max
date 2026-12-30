import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {startRift,tickRift} from './rift-rules.mjs'
const read=n=>readFileSync(n,'utf8')
const {meridianKit,meridianBurst,meridianAid,meridianResetAid,meridianStrafe,meridianDrop}=new Function(['meridianCombat.js','horse87.js','meridianField.js'].map(read).join('\n')+'\n return {meridianKit,meridianBurst,meridianAid,meridianResetAid,meridianStrafe,meridianDrop}')()
let bot={id:'npc_66',position:{distanceTo:()=>1.5},policy:'assault',hp:200},ally={id:'a',alive:true,knocked:true,hp:33}
for(let i=0;i<4;i++)meridianBurst(bot,1+.13*i)
assert(bot.salvoRest>1.86&&bot.salvoRest<1.9)
assert.notEqual(meridianStrafe(bot,1),meridianStrafe(bot,2))
for(let i=0;i<9;i++)meridianAid(bot,ally,i*.31)
assert(ally.knocked);meridianResetAid(bot)
for(let i=0;i<9;i++)meridianAid(bot,ally,3+i*.31)
assert(ally.knocked);meridianAid(bot,ally,5.78);meridianAid(bot,ally,6.08)
assert(!ally.knocked&&ally.hp===85)
const items=[{id:1,price:1000,category:'rifle'},{id:2,price:1600,category:'smg'}]
assert.equal(meridianKit({csMoney:999},items),null)
assert.equal(meridianKit({csMoney:1200},items).cost,1000)
assert.equal(meridianKit({csMoney:1500},items).cost,1400)
assert.equal(meridianKit({csMoney:2300},items).id,2)
assert.equal(meridianKit({csMoney:2300,slots:[items[0]]},items),null)
const world={vehicles:[],obstacles:[],lootSpots:[],groundHeightAt:()=>0,arenaRadius:1247}
for(let i=0;i<360;i++){
 const a=i*Math.PI/180,p={x:1275*Math.sin(a),z:1275*Math.cos(a),y:0}
 const site=meridianDrop(world,p,a)
 assert(site&&Math.hypot(site.x,site.z)<1244)
}
world.obstacles.push({minX:-200,maxX:200,minZ:-200,maxZ:200,minY:0,maxY:9})
assert.equal(meridianDrop(world,{x:0,y:0,z:0},0),null)
for(const [wind,range,expected] of [[.21,0,1],[.24,0,0],[.1,8,0]]){
 const s=startRift(),p=s.player,e=s.enemies[0]
 s.enemies=[e]
 Object.assign(e,{x:p.x,z:p.z-1.75,target:{x:p.x+range,z:p.z},wind,hp:200,guard:1})
 p.lightning=2.9
 tickRift(s,{dodge:true,x:1},1/60)
 assert.equal(p.perfect,expected)
 if(expected){
   assert.equal(p.lightning,0);assert(p.surge>2)
   tickRift(s,{lightning:true},1/60)
   assert.equal(p.surge,0);assert.equal(e.hp,133);assert.equal(e.guard,0)
   assert(s.events.some(x=>x.type==='lightning'&&x.charged))
 }else assert(p.lightning>2)
}
const assets=new Function(read('meridianMesh.js')+';return meridianMesh')()
for(const [name,asset] of Object.entries(assets)){
 const data=Buffer.from(asset,'base64'),n=data.readUInt16LE(0),start=2+9*n
 assert((data.length-start)%6===0)
 for(let i=start;i<data.length;i+=2)assert(data.readUInt16LE(i)<n)
 console.log(name,n,'vertices',(data.length-start)/6,'triangles')
}
console.log('Passed new checks for burst pauses, interrupted revive, equipment caps, 360 coastal supply searches, collision rejection, perfect dodge, cooldown, guard break and both Blender meshes.')
