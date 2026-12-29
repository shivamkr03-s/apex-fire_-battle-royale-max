import assert from 'node:assert/strict'
import {RIFT_ARENA,RIFT_PILLARS,RIFT_TYPES,RIFT_LEVELS,constrainRift,startRift,tickRift} from './rift-rules.mjs'
assert.equal(RIFT_LEVELS.length,5)
for(const p of RIFT_PILLARS){const a=constrainRift(p.x,p.z,.35);assert(Math.hypot(a.x-p.x,a.z-p.z)>=p.radius+.35-.0001)}
const outside=constrainRift(100,0,.35);assert(Math.hypot(outside.x,outside.z)<=RIFT_ARENA-.35+.0001)
let s=startRift()
assert.equal(s.phase,'active');assert.equal(s.enemies.length,2)
const e=s.enemies[0];s.player.x=e.x-1;s.player.z=e.z
tickRift(s,{fire:true},1/60);assert(e.hp<e.maxHp);assert(s.player.fire>0)
const after=e.hp;tickRift(s,{fire:true},1/60);assert.equal(e.hp,after)
let p=s.player;tickRift(s,{lightning:true},1/60);assert(s.events.some(x=>x.type==='lightning'));assert(s.player.lightning>0)
s=startRift();const a=s.enemies[0];s.player.x=a.x-1;s.player.z=a.z
for(let i=0;i<150&&!s.events.some(x=>x.type==='windup');i++)tickRift(s,{},1/60)
assert(a.target&&a.wind>0);assert.equal(s.player.hp,100)
const before=s.player.hp;for(let i=0;i<120&&s.player.hp===before;i++)tickRift(s,{},1/60)
assert(s.player.hp<before,'enemy actually attacks')
s=startRift();const d=s.enemies[0];s.player.x=d.x-1;s.player.z=d.z;d.target={x:s.player.x,z:s.player.z};d.wind=.03
const hp=s.player.hp;tickRift(s,{dodge:true,x:1},1/60);tickRift(s,{x:1},1/60);tickRift(s,{x:1},1/60)
assert.equal(s.player.hp,hp);assert(s.player.dodge>0)
s=startRift();let loops=0
// Automated controller uses normal input and avoids telegraphs, no HP edits or skip.
for(;loops<60*220&&!['victory','defeat'].includes(s.phase);loops++){
 let input={fire:true,lightning:true},target=null,best=1e9
 for(const e of s.enemies)if(e.alive){const d=Math.hypot(e.x-s.player.x,e.z-s.player.z);if(d<best){best=d;target=e}}
 if(target){
  let dx=target.x-s.player.x,dz=target.z-s.player.z,dist=Math.hypot(dx,dz)||1
  const sign=dist>8?1:dist<4.5?-1:0
  input.x=sign*dx/dist;input.z=sign*dz/dist
  for(const e of s.enemies)if(e.target){const d=Math.hypot(s.player.x-e.target.x,s.player.z-e.target.z);if(d<RIFT_TYPES[e.type].radius+1){input.x=(s.player.x-e.target.x)||1;input.z=(s.player.z-e.target.z)||0;input.dodge=e.wind<.35;break}}
 }
 tickRift(s,input,1/60)
}
assert.equal(s.phase,'victory',JSON.stringify({phase:s.phase,level:s.level,hp:s.player.hp,kills:s.kills,loops}))
assert.equal(s.cleared,5);assert.equal(s.kills,RIFT_LEVELS.reduce((n,w)=>n+w.enemies.length,0));assert(s.player.power>1.9);assert.equal(s.player.maxHp,140)
const finish=s.time;tickRift(s,{fire:true},.05);assert.equal(s.time,finish)
console.log('PASS bounds, collision, spell cooldown/damage, enemy telegraph+damage, invulnerability, full 5-wave victory by normal control in',s.time.toFixed(1),'seconds;',s.kills,'monsters; HP',s.player.hp)
