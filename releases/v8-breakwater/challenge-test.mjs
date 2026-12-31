import assert from 'node:assert/strict'
import {startRift,tickRift,riftScore,RIFT_CONTRACTS,RIFT_TYPES} from './rift-rules.mjs'
for(const contract of Object.keys(RIFT_CONTRACTS)){
 let s=startRift(contract)
 assert.equal(s.contract,contract)
 assert.equal(riftScore(s),0)
 const maxHealth=s.player.maxHp
 let loops=0
 for(;loops<60*220&&!['victory','defeat'].includes(s.phase);loops++){
  let input={fire:true,lightning:true,shield:true},target=null,best=1e9
  for(const e of s.enemies)if(e.alive){const d=Math.hypot(e.x-s.player.x,e.z-s.player.z);if(d<best){best=d;target=e}}
  if(target){
   let dx=target.x-s.player.x,dz=target.z-s.player.z,dist=Math.hypot(dx,dz)||1
   const sign=dist>8?1:dist<4.5?-1:0
   input.x=sign*dx/dist;input.z=sign*dz/dist
   for(const e of s.enemies)if(e.target){const d=Math.hypot(s.player.x-e.target.x,s.player.z-e.target.z);if(d<RIFT_TYPES[e.type].radius+1){input.x=(s.player.x-e.target.x)||1;input.z=(s.player.z-e.target.z)||0;input.dodge=e.wind<.35;break}}
  }
  tickRift(s,input,1/60)
 }
 assert.equal(s.phase,'victory',JSON.stringify({contract,phase:s.phase,level:s.level,hp:s.player.hp,kills:s.kills}))
 assert.equal(s.cleared,5);assert.equal(s.kills,14);assert.equal(s.player.maxHp,maxHealth+40);assert(riftScore(s)>0)
 const total=riftScore(s);tickRift(s,{fire:true},.05);assert.equal(riftScore(s),total)
 const next=startRift(contract);assert.equal(next.kills,0);assert.equal(next.cleared,0);assert.equal(next.time,0);assert.equal(riftScore(next),0)
 console.log(contract,'5 waves and replay reset PASS; score',total,'time',s.time.toFixed(1))
}
let s=startRift('tempest');assert(s.enemies[0].maxHp>startRift('standard').enemies[0].maxHp)
assert.equal(startRift('not-real').contract,'standard')
for(let i=0;i<60*180&&s.phase==='active';i++)tickRift(s,{},1/60)
assert.equal(s.phase,'defeat')
assert.equal(startRift('tempest').player.hp,110)
console.log('Contract balance, defeat and replay PASS')
