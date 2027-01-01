import assert from 'node:assert/strict'
import {startRift,tickRift,riftScore,RIFT_CONTRACTS,RIFT_TYPES} from './flight-rules.mjs'
for(const contract of Object.keys(RIFT_CONTRACTS)){
 let s=startRift(contract)
 assert.equal(s.contract,contract)
 assert.equal(riftScore(s),0)
 const maxHealth=s.player.maxHp
 let loops=0
 for(;loops<60*420&&!['victory','defeat'].includes(s.phase);loops++){
  let input={fire:true,lightning:true,shield:true,slash:true,sprint:false},target=null,best=1e9
  for(const e of s.enemies)if(e.alive){const d=Math.hypot(e.x-s.player.x,e.z-s.player.z);if(d<best){best=d;target=e}}
  if(target){
   let dx=target.x-s.player.x,dz=target.z-s.player.z,dist=Math.hypot(dx,dz)||1
   const sign=dist>3.0?1:dist<1.7?-1:0
   input.x=sign*dx/dist;input.z=sign*dz/dist
   for(const e of s.enemies)if(e.target){const d=Math.hypot(s.player.x-e.target.x,s.player.z-e.target.z);if(d<RIFT_TYPES[e.type].radius+1){input.x=(s.player.x-e.target.x)||1;input.z=(s.player.z-e.target.z)||0;input.dodge=e.wind<.35;input.sprint=true;break}}
  }
  tickRift(s,input,1/60)
 }
 assert.equal(s.phase,'victory',JSON.stringify({contract,phase:s.phase,level:s.level,hp:s.player.hp,kills:s.kills}))
 assert.equal(s.cleared,8);assert.equal(s.kills,24);assert.equal(s.player.maxHp,maxHealth+70);assert(riftScore(s)>0)
 const total=riftScore(s);tickRift(s,{fire:true},.05);assert.equal(riftScore(s),total)
 const next=startRift(contract);assert.equal(next.kills,0);assert.equal(next.cleared,0);assert.equal(next.time,0);assert.equal(riftScore(next),0)
 console.log(contract,'8 waves and replay reset PASS; score',total,'time',s.time.toFixed(1))
}
let s=startRift('tempest');assert(s.enemies[0].maxHp>startRift('standard').enemies[0].maxHp)
assert.equal(startRift('not-real').contract,'standard')
for(let i=0;i<60*180&&s.phase==='active';i++)tickRift(s,{},1/60)
assert.equal(s.phase,'defeat')
assert.equal(startRift('tempest').player.hp,130)
console.log('Contract balance, defeat and replay PASS')
const names=['ash','ember','frost','storm','venom','reaver','prism','sovereign']
for(const [i,type] of names.entries()){
 const s=startRift()
 if(i){s.phase='reward';s.level=i;s.delay=0;tickRift(s,{},.02)}
 const e=s.enemies.find(e=>e.type===type)
 assert(e);s.enemies=[e]
 Object.assign(s.player,{x:0,z:0})
 Object.assign(e,{x:0,z:-Math.min(5,RIFT_TYPES[type].range),recover:0})
 tickRift(s,{},.01);assert(e.target)
 if(type==='prism'){
  assert(e.guard>0)
  while(e.wind>.2)tickRift(s,{},.02)
  tickRift(s,{dodge:true},.01);assert(s.player.surge>0)
  tickRift(s,{lightning:true},.01);assert.equal(e.guard,0)
 }else{
  while(e.wind>0)tickRift(s,{},.02)
  assert(s.damageTaken>0)
  if(type==='venom')assert(s.player.slow>2)
  if(type==='reaver')assert(Math.abs(e.z)<.5)
 }
}
console.log('Eight featured enemies, charge, venom, guard and perfect dodge PASS')
{
 const s=startRift(),p=s.player,e=s.enemies[0]
 Object.assign(e,{x:0,z:4,hp:500,maxHp:500,recover:5})
 for(let i=0;i<76;i++)tickRift(s,{slash:true},1/60)
 assert.equal(p.slashCombo,3);assert.equal(e.hp,263);assert(e.z<4)
}
for(const late of [true,false]){
 const s=startRift(),p=s.player,e=s.enemies[0]
 Object.assign(p,{stamina:0,lightning:3})
 Object.assign(e,{x:0,z:4,target:{x:0,z:6},wind:late?.2:.6})
 for(let j=0;j<14;j++)tickRift(s,{shield:j===0},.05)
 assert.equal(p.guards,1);assert.equal(p.hp,p.maxHp);assert.equal(p.surge>0,late)
 if(late){assert.equal(p.stamina,100);assert.equal(p.lightning,0)}
}
for(const sword of [true,false]){
 const s=startRift(),w=s.walls[0],p=s.player,e=s.enemies[0]
 Object.assign(p,{x:w.x,z:w.z+2})
 for(let j=0;j<100&&w.hp;j++){
  if(!sword)Object.assign(e,{target:{x:w.x,z:w.z},wind:.01})
  tickRift(s,{slash:sword},.04)
 }
 assert.equal(w.hp,0);assert(s.events.some(e=>e.type==='wall-break'))
}
console.log('3 strikes, knockback, normal and precise guard, destruction by both sides PASS')
import {duel,powers,solidRift} from './flight-rules.mjs'
const tick=(s,i,n=1)=>{for(let j=0;j<n;j++)tickRift(s,i,1/60)}
{
 const s=startRift(),p=s.player
 tick(s,{fly:true},64);assert(p.flying&&p.altitude>4)
 tick(s,{},4)
 const w=s.walls[0]
 Object.assign(p,{x:w.x,z:w.z})
 tick(s,{fly:true});tick(s,{},60);assert.equal(p.altitude,0)
 for(const o of solidRift(s))assert(Math.hypot(o.x-p.x,o.z-p.z)>=o.radius+.349)
 p.stamina=1;tick(s,{fly:true});assert(!p.flying)
 tick(s,{},120);tick(s,{fly:true});assert(p.flying)
 tick(s,{},420);assert(!p.flying&&p.altitude===0)
 console.log('Takeoff, safe landing, stamina gating and exhausted landing PASS')
}
for(let i=0;i<powers.length;i++){
 const s=duel('standard'),p=s.player,e=s.enemies[0]
 e.recover=0;e.attackCount=i
 if(i===2)p.z=1
 tick(s,{});assert.equal(e.skill,i);tick(s,{},46)
 if(i===1)assert(e.lift>2.5)
 tick(s,{},37)
 assert(s.events.some(a=>a.type==='power'&&a.skill===i),powers[i])
 assert(p.hp<240,powers[i])
 if(i===2)assert(p.gust>0)
 if(i===3)assert(p.stamina<90)
 if(i===4)assert(p.burn>0)
 if(i===5){assert(p.caught>0);tick(s,{shield:true});assert.equal(p.caught,0)}
 console.log(powers[i],'PASS')
}
{
 const s=duel('standard'),p=s.player,e=s.enemies[0]
 e.attackCount=5;e.recover=0;tick(s,{fly:true});tick(s,{},90)
 assert.equal(p.hp,240);assert(!p.caught);assert(p.altitude>4)
 tick(s,{lightning:true,fire:true});assert(e.hp<e.maxHp)
 console.log('Avoid grab by flying and cast from altitude PASS')
}
for(const mode of Object.keys(RIFT_CONTRACTS)){
 const s=duel(mode)
 for(let i=0;i<3600&&s.phase==='active';i++){
  const e=s.enemies[0],p=s.player
  const d=Math.hypot(e.x-p.x,e.z-p.z)
  tick(s,{z:d>2?(e.z-p.z)/d:0,x:d>2?(e.x-p.x)/d:0,fire:true,lightning:true,shield:e.wind>0&&e.wind<.18,slash:true})
 }
 assert.equal(s.phase,'victory')
 assert.equal(s.kills,1)
 const replay=duel(mode)
 assert.equal(replay.enemies.length,1)
 assert.equal(replay.player.hp,240)
 const cycle=new Set()
 for(let i=0;i<1800&&replay.phase==='active';i++){
  tick(replay,{})
  let e=replay.enemies[0]
  if(e.target)cycle.add(powers[e.skill])
 }
 assert.equal(cycle.size,6)
 console.log(mode,'practice win, reset and natural attack rotation PASS')
}
