import {Match} from './arena.mjs'
import assert from 'node:assert/strict'
function setup(mode,n){
 const m=new Match('T','0',false,mode)
 for(let i=0;i<n;i++){const u={id:String(i),name:'Play'+i};assert(m.join(u));if(i!==n-1)m.ready(u.id,true)}
 assert(!m.start('0'))
 m.ready(String(n-1),true);assert(m.start('0'));return m
}
const cmd=(seq,yaw,fire=false,slot=0)=>({seq,side:0,forward:0,yaw,pitch:0,fire,slot,aim:true})
let cs=setup('cs',8),s=cs.s
for(const p of s.players){
 assert(!cs.action(p.id,{type:'buy',item:'rifle'}))
 assert(p.rifle&&p.cash===300)
 assert(cs.action(p.id,{type:'buy',item:'vest'}))
 assert.equal(p.cash,300);cs.action(p.id,{type:'buy',item:'wall'})
}
for(let i=0;i<305;i++)cs.step()
assert(cs.action('0',{type:'buy',item:'kit'}))
assert(!cs.action('0',{type:'wall'}));assert.equal(s.walls.length,1)
s.players[0].walls=1
assert(cs.action('0',{type:'wall'}));assert.equal(s.players[0].walls,1)
for(let i=0;i<12;i++){cs.submit('0',cmd(i+1,Math.PI,true));cs.step()}
assert.equal(s.players[1].hp,200);assert(s.walls[0].hp<240)
for(let i=12;i<55;i++){cs.submit('0',cmd(i+1,Math.PI,true));cs.step()}
assert.equal(s.walls.length,0)
for(let j=0;j<4;j++){while(s.countdown)cs.step();for(const p of s.players)if(p.team==='Cyan')p.hp=0;cs.step()}
assert.equal(s.score.Amber,4);assert.equal(s.winner,'Amber');assert(cs.reset('0'));assert.equal(s.score.Amber,0)
console.log('CS buy, blocked purchases, cover and breakage, 4 wins, rematch passed')
for(const mode of ['solo','duo','squad']){
 let m=setup(mode,mode==='solo'?2:mode==='duo'?4:8),s=m.s,p=s.players[0]
 while(s.countdown)m.step()
 for(const u of s.players)m.action(u.id,{type:'drop'})
 m.step();assert.equal(p.air,'fall');m.action(p.id,{type:'drop'});assert.equal(p.air,'chute')
 for(let j=0;j<305;j++)m.step()
 assert(!p.air&&p.y===0)
 let loot=s.loot.find(q=>q.type==='rifle');p.x=loot.x;p.z=loot.z
 assert(!m.action(p.id,{type:'use'}));assert(p.rifle)
 const car=s.vehicles[0];p.x=car.x;p.z=car.z;const z=p.z
 m.action(p.id,{type:'use'});assert(p.car)
 for(let i=1;i<=12;i++){m.submit(p.id,{...cmd(i,0),forward:1});m.step()}
 assert.notEqual(p.z,z);m.action(p.id,{type:'use'});assert(!p.car)
 const q=s.players[1]
 if(mode!=='solo'){
  q.x=p.x;q.z=p.z;q.down=14;q.hp=50
  m.submit(p.id,cmd(19,0));m.action(p.id,{type:'use'})
  for(let i=0;i<80;i++)m.step()
  assert(!q.down&&q.hp===80)
 }
 p.x=80;p.z=0;s.remaining=40
 for(let i=0;i<30;i++)m.step()
 assert(p.hp<200)
 for(const q of s.players)if(q.team!==p.team)q.hp=0
 m.step();assert.equal(s.winner,p.team)
 console.log(mode,'drop, loot, drive, zone, finish and applicable revive checks passed')
}
for(const ms of [30,80,150]){
 let sim=setup('duel',2),{s}=sim;s.countdown=0
 const pending=[]
 for(let i=0;i<100&&s.round===1;i++){
  if(i%16!==7)pending.push({due:i+Math.round((ms*.5+12*Math.sin(i))/40),input:cmd(i+1,Math.PI,i%2===0)})
  for(const a of pending.filter(a=>a.due===i))sim.submit('0',a.input,ms)
  sim.step()
 }
 assert.equal(s.score.Amber,1);console.log('Simulated input RTT',ms,'ms with ±12 ms jitter and 1/16 loss, pass')
}
for(const d of [2,25,60])for(const side of [-1,1]){
 const m=setup('duel',2),s=m.s;s.countdown=0
 let [a,b]=s.players;a.x=b.x=side*4;a.z=d/2;b.z=-d/2
 m.submit(a.id,cmd(1,Math.PI,true));m.submit(a.id,cmd(2,Math.PI,false));m.step()
 assert(b.hp<200&&a.shots===1)
 for(let i=0;i<10;i++)m.step()
 assert.equal(a.shots,1)
}
console.log('Tap and release, 2 / 25 / 60 metre mirrored lanes passed')
