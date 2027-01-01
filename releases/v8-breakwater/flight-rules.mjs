// Original local PvE mode. Simulation is independent of rendering and input devices.
// No BR/CS state, profile, ranks, inventory, accounts or network data are changed.
const TAU=Math.PI*2
const clamp=(x,a,b)=>Math.max(a,Math.min(b,Number.isFinite(x)?x:0))
const len=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const RIFT_ARENA=19
export const RIFT_PILLARS=Object.freeze(Array.from({length:6},(_,i)=>{
 const a=i*TAU/6+Math.PI/6;return {x:Math.cos(a)*13,z:Math.sin(a)*13,radius:.76}
}))
export const RIFT_WALLS=Object.freeze(Array.from({length:4},(_,i)=>{const a=i*TAU/4+Math.PI/4;return {id:'ruin-'+i,x:Math.cos(a)*8.8,z:Math.sin(a)*8.8,radius:.86,yaw:-a}}))
export function solidRift(s){return [...RIFT_PILLARS,...s.walls.filter(w=>w.hp>0)]}
export const RIFT_TYPES=Object.freeze({
 ash:{name:'Ash Stalker',color:'#ffb451',hp:82,speed:2.25,range:2.4,wind:.83,radius:1.75,damage:13,recover:1.4,scale:.80},
 ember:{name:'Ember Colossus',color:'#ff6535',hp:175,speed:1.70,range:6.4,wind:1.08,radius:2.5,damage:21,recover:1.75,scale:1.14},
 frost:{name:'Glacier Sentinel',color:'#70d6ff',hp:205,speed:2.05,range:7.2,wind:1.12,radius:2.45,damage:19,recover:1.65,scale:1.15},
 storm:{name:'Storm Warden',color:'#ae8dff',hp:260,speed:2.4,range:8.5,wind:1.15,radius:2.7,damage:24,recover:1.55,scale:1.24},
 venom:{name:'Thornwing',color:'#93fc8e',hp:308,speed:2.85,range:7.5,wind:1.12,radius:3.14,damage:20,recover:1.61,scale:1.2},
 reaver:{name:'Blood Reaver',color:'#ff5365',hp:342,speed:3.2,range:8,wind:1.04,radius:2.45,damage:22,recover:1.48,scale:1.31},
 prism:{name:'Sunbreaker',color:'#ffdf72',hp:398,speed:2.2,range:7.5,wind:1.19,radius:3,damage:25,recover:1.66,scale:1.45},
 sovereign:{name:'Veyr, the Ash Drake',color:'#ff8757',hp:830,speed:1.8,range:9.8,wind:1.35,radius:3.25,damage:31,recover:1.5,scale:1.73}
})
export const RIFT_LEVELS=Object.freeze([
 {title:'The Awakening',enemies:['ash','ash']},
 {title:'The Furnace',enemies:['ash','ash','ember']},
 {title:'Frozen Ruins',enemies:['ash','ember','frost']},
 {title:'Thunder Siege',enemies:['ember','frost','storm']},
 {title:'The Poison Grove',enemies:['frost','storm','venom']},
 {title:'The Crimson Hunt',enemies:['ember','venom','reaver']},
 {title:'Cathedral of Glass',enemies:['ash','storm','reaver','prism']},
 {title:'Veyr, the Ash Drake',enemies:['reaver','sovereign','prism']}
])
export function constrainRift(x,z,radius=.34,obstacles=RIFT_PILLARS){
 for(let pass=0;pass<2;pass++){
  const limit=RIFT_ARENA-radius,mag=Math.hypot(x,z)
  if(mag>limit){x*=limit/mag;z*=limit/mag}
  for(const o of obstacles){
   const dx=x-o.x,dz=z-o.z,d=Math.hypot(dx,dz),r=o.radius+radius
   if(d<r){if(d<1e-6){x=o.x+r;z=o.z}else{x=o.x+dx*r/d;z=o.z+dz*r/d}}
  }
 }
 return {x,z}
}
export const RIFT_CONTRACTS=Object.freeze({
 standard:{name:'Rift Expedition',health:120,power:1.18,enemyHealth:1,enemyDamage:1,recovery:35,rank:1},
 tempest:{name:'Tempest Trial',health:130,power:1.18,enemyHealth:1.14,enemyDamage:1.12,recovery:18,rank:1.35}
})
export function riftContract(name){return Object.hasOwn(RIFT_CONTRACTS,name)?name:'standard'}
export function riftScore(s){
 const precision=Math.min(s.player.perfect||0,32)*180+Math.min(s.player.guards||0,24)*100
 const clear=s.phase==='victory'?2500+Math.max(0,Math.round(3200-s.time*10)):0
 return Math.max(0,Math.round((s.kills*250+s.cleared*600+precision+clear-Math.round(s.damageTaken*2))*RIFT_CONTRACTS[riftContract(s.contract)].rank))
}
export function newRift(contract='standard'){
 contract=riftContract(contract);const c=RIFT_CONTRACTS[contract];return {contract,phase:'ready',time:0,level:1,cleared:0,delay:0,serial:0,notice:'Ready to enter the Rift',noticeTime:0,
  player:{x:0,z:6,altitude:0,vy:0,vx:0,vz:0,flying:false,flyHeld:false,landLock:0,flightTime:0,yaw:Math.PI,hp:c.health,maxHp:c.health,power:c.power,shield:0,ward:0,guards:0,perfect:0,surge:0,speed:6.35,stamina:100,sprinting:false,moveSpeed:0,slash:0,slashWind:0,slashCombo:0,slashYaw:0,comboWindow:0,fire:0,lightning:0,dodge:0,dash:0,invuln:0,slow:0,dx:0,dz:-1,moving:0},
  walls:RIFT_WALLS.map(w=>({...w,hp:95,maxHp:95,brokenAt:null})),enemies:[],events:[],kills:0,damageDealt:0,damageTaken:0}
}
function emit(s,type,payload={}){s.events.push({id:++s.serial,type,time:s.time,...payload});if(s.events.length>80)s.events.shift()}
function say(s,text,seconds=2.2){s.notice=text;s.noticeTime=seconds}
function spawnWave(s){
 const list=RIFT_LEVELS[s.level-1].enemies
 s.enemies=list.map((type,i)=>{
  const d=RIFT_TYPES[type],angle=(i/(list.length))*TAU+(s.level*.83)+Math.PI,
    p=constrainRift(Math.cos(angle)*(10.2+i*.5),Math.sin(angle)*(10.2+i*.5),d.scale*.45,solidRift(s))
  const hp=Math.round(d.hp*(1+.065*(s.level-1))*RIFT_CONTRACTS[s.contract].enemyHealth)
  return {id:++s.serial,type,x:p.x,z:p.z,yaw:0,hp,maxHp:hp,alive:true,wind:0,recover:.45+i*.24,target:null,move:0,attackCount:0,attackFlash:0,hit:0,death:0,stance:1,guard:0}
 })
 s.phase='active';say(s,'Level '+s.level+' • '+RIFT_LEVELS[s.level-1].title,2.4);emit(s,'wave',{level:s.level})
}
export function startRift(contract){const s=newRift(contract);spawnWave(s);return s}
function hit(s,e,amount,element){
 if(!e.alive)return
 const damage=Math.min(e.hp,Math.round(amount*(e.guard>0?.36:1)));e.hp-=damage;e.hit=.18;s.damageDealt+=damage
 emit(s,'hit',{x:e.x,z:e.z,enemy:e.id,amount:damage,element})
 if(e.type==='sovereign'&&e.hp>0&&e.stance<3&&e.hp/e.maxHp<=(e.stance===1?.65:.28)){
  e.stance++;e.guard=1.65
  say(s,e.stance===2?'Veyr • Obsidian guard':'Veyr • Last storm',1.5)
  emit(s,'guard',{x:e.x,z:e.z,radius:3.7,element:'storm'})
 }
 if(e.hp<=0){e.alive=false;e.wind=0;e.target=null;e.death=0;s.kills++;s.player.hp=Math.min(s.player.maxHp,s.player.hp+5);emit(s,'death',{x:e.x,z:e.z,element:e.type})}
}
function nearest(s,from,range,excluded=new Set){
 let out=null,best=range
 for(const e of s.enemies)if(e.alive&&!excluded.has(e.id)){const d=len(e,from);if(d<best){out=e;best=d}}
 return out
}
function damageWalls(s,point,radius,amount,cause){
 for(const w of s.walls)if(w.hp>0&&len(w,point)<=radius+w.radius){
  w.hp=Math.max(0,w.hp-Math.round(amount))
  emit(s,'wall-hit',{wall:w.id,x:w.x,z:w.z,hp:w.hp,cause})
  if(!w.hp){w.brokenAt=s.time;emit(s,'wall-break',{wall:w.id,x:w.x,z:w.z,radius:1.7,cause});say(s,'Ruin cover shattered',.85)}
 }
}
function swordStart(s){
 const p=s.player
 if(p.slash>0||p.slashWind>0||p.dash>0)return
 const target=nearest(s,p,3.5)||s.walls.find(w=>w.hp>0&&len(w,p)<3.2)
 p.slashYaw=target?Math.atan2(target.x-p.x,target.z-p.z):p.yaw
 p.slashCombo=p.comboWindow>0?p.slashCombo%3+1:1;p.comboWindow=1.4;p.slashWind=.18;p.slash=[.46,.49,.68][p.slashCombo-1]
 p.yaw=p.slashYaw
 emit(s,'slash-wind',{x:p.x,z:p.z,yaw:p.slashYaw,combo:p.slashCombo})
}
function swordImpact(s){
 const p=s.player,combo=p.slashCombo,forward={x:Math.sin(p.slashYaw),z:Math.cos(p.slashYaw)}
 const radius=combo===3?3.3:2.8,amount=[51,64,86][combo-1]*p.power
 for(const e of s.enemies)if(e.alive){
  const d=len(p,e),dot=(forward.x*(e.x-p.x)+forward.z*(e.z-p.z))/Math.max(d,.001)
  if(d<radius+RIFT_TYPES[e.type].scale*.28&&dot>-.16){
   hit(s,e,amount,'sword')
   if(combo===3&&e.alive&&e.type!=='sovereign'&&!e.guard){
    e.push={x:forward.x,z:forward.z,left:.19}
   }
  }
 }
 const point={x:p.x+forward.x*1.3,z:p.z+forward.z*1.3}
 damageWalls(s,point,radius*.55,amount*.95,'sword')
 emit(s,'slash',{x:p.x,z:p.z,radius,yaw:p.slashYaw,combo})
}
function cast(s,kind){
 const p=s.player,alive=s.enemies.filter(e=>e.alive)
 if(!alive.length||p[kind]>0)return
 const target=nearest(s,p,kind==='fire'?11:13)
 if(!target){say(s,'Move closer to a monster',.8);return}
 p.castYaw=Math.atan2(target.x-p.x,target.z-p.z)
 if(kind==='fire'){
  p.fire=1.25;const r=3.05
  emit(s,'fire',{from:{x:p.x,z:p.z,y:p.altitude},x:target.x,z:target.z,radius:r})
  for(const e of alive)if(len(e,target)<=r)hit(s,e,32*p.power,'fire');damageWalls(s,target,r,32*p.power,'fire')
 }else{
  const charged=p.surge>0
  p.lightning=3.3;p.surge=0
  const struck=new Set,chain=[{x:p.x,z:p.z,y:p.altitude}]
  let e=target
  for(let i=0;i<3&&e;i++){
   struck.add(e.id);chain.push({x:e.x,z:e.z});if(charged)e.guard=0;hit(s,e,(charged?67:49)*p.power*(1-i*.18),'lightning');damageWalls(s,e,1.4,(charged?50:26)*p.power,'lightning');e=nearest(s,e,6.8,struck)
  }
  emit(s,'lightning',{chain,charged})
 }
}
// Altitude, lift and drag run on the simulation clock. No animation callback can deal damage.
const aerialTypes=new Set(['storm','sovereign','venom','ember','frost'])
export function reachesPlayer(e,p){return p.altitude<1.85||(aerialTypes.has(e.type)&&e.skill!==5)}
function descend(p){
 p.flying=false

 p.vy=Math.min(p.vy,0)
}
function flightStep(s,input,dt){
 const p=s.player
 p.landLock=Math.max(0,p.landLock-dt)
 if(input.fly&&!p.flyHeld&&s.phase==='active'){
  if(p.flying)descend(p)
  else if(!p.altitude&&p.landLock===0){
   if(p.stamina<25)say(s,'Flight needs 25 stamina',.8)
   else if(p.slashWind===0){
    p.flying=true;p.vy=2;p.stamina-=5;p.flightTime=0
    emit(s,'lift',{x:p.x,z:p.z,radius:2.2})
   }
  }
 }
 p.flyHeld=!!input.fly
 if(!p.flying&&!p.altitude)return
 if(s.phase==='reward')descend(p)
 if(p.flying){
  p.flightTime+=dt
  p.stamina=Math.max(0,p.stamina-dt*(input.sprint&&Math.hypot(input.x||0,input.z||0)>.1?17:8))
  if(input.slash&&p.altitude>1.55)descend(p)
  else if(!p.stamina)descend(p)
 }
 const before=p.altitude
 if(p.flying){
  const aim=4.35+.09*Math.sin(p.flightTime*3.6)
  p.vy+=dt*((aim-before)*24-p.vy*8.7)
 }else p.vy=Math.max(-7,p.vy-17*dt)
 p.altitude=Math.max(0,before+p.vy*dt)
 if(before>0&&!p.altitude){
  p.landLock=.55;p.vy=p.vx=p.vz=0;Object.assign(p,constrainRift(p.x,p.z,.35,solidRift(s)))
  emit(s,'land',{x:p.x,z:p.z,radius:1.85})
 }
}
function fieldMotion(s,p,x,z,mag,dt){
 const v=p.dash>0?18.5:p.moveSpeed
 const response=1-Math.exp(-dt*(p.dash>0?45:7.3))
 p.vx+=(x*v-p.vx)*response;p.vz+=(z*v-p.vz)*response
 let nx=p.x+p.vx*dt,nz=p.z+p.vz*dt
 // Clear the low ruins before the taller pillars. Approach a safe landing point during descent.
 const solids=p.altitude>2.75?[]:p.altitude>2.15?RIFT_PILLARS:solidRift(s)
 if(!p.flying&&p.altitude>0){
  const safe=constrainRift(nx,nz,.4,solidRift(s))
  const mix=Math.min(1,dt*15)
  nx+=(safe.x-nx)*mix;nz+=(safe.z-nz)*mix
 }
 Object.assign(p,constrainRift(nx,nz,.35,solids))
 if(mag>.04)p.yaw=Math.atan2(x,z)
}


function dodge(s,input){
 const p=s.player;if(p.dodge>0)return
 const dx=clamp(input.x,-1,1),dz=clamp(input.z,-1,1),m=Math.hypot(dx,dz)
 if(m>.08){p.dx=dx/m;p.dz=dz/m}
 p.dodge=2.2;p.dash=.22;
 const danger=s.enemies.some(e=>e.alive&&reachesPlayer(e,p)&&e.target&&e.wind>0&&e.wind<=.22&&len(p,e.target)<=radiusFor(e,s.level)+.20)
 if(danger){
  p.perfect++;p.hp=Math.min(p.maxHp,p.hp+8);p.surge=2.6;p.lightning=0
  emit(s,'perfect',{x:p.x,z:p.z,radius:2.6})
  say(s,'Perfect evade • Lightning charged',1.0)
 }
 p.invuln=.47;emit(s,'dodge',{x:p.x,z:p.z})
}
export const powers=['Fireball','Fly Dash','Wing Air Burst','Thunder','Flamethrower','Jaw Grab']
export function duel(contract){
 const s=newRift(contract)
 s.duel=true;s.level=8;spawnWave(s)
 const e=s.enemies.find(a=>a.type==='sovereign')
 s.enemies=[e];e.x=0;e.z=-3;e.recover=1
 s.player.hp=s.player.maxHp=240;s.player.power=2.05
 return s
}
export function radiusFor(e,level){
 if(e.type==='sovereign')return [2.9,2.7,6.3,3.25,2.65,2.1][e.skill||0]
 return RIFT_TYPES[e.type].radius*(1+(level-1)*.025)
}
function planDragon(s,e,p){
 e.skill=e.attackCount%6
 e.origin={x:e.x,z:e.z}
 e.heading=Math.atan2(p.x-e.x,p.z-e.z)
 e.target.y=p.altitude
 if(e.skill===2)e.target={x:e.x,z:e.z}
 e.lunge=e.skill===1||e.skill===5
 emit(s,'charge',{x:e.x,z:e.z,skill:e.skill})
}
function advanceDragon(s,e){
 const q=1-e.wind/RIFT_TYPES.sovereign.wind
 e.yaw=e.heading
 if(!e.lunge)return
 const t=clamp((q-.27)/.73,0,1),u=t*t*(3-2*t),d=Math.max(0,len(e.origin,e.target)-(e.skill===5?2.48:1.92))
 const x=e.origin.x+Math.sin(e.heading)*d*u,z=e.origin.z+Math.cos(e.heading)*d*u
 e.lift=e.skill===1?3.45*Math.sin(Math.PI*q)+e.target.y*u*.64:0
 Object.assign(e,constrainRift(x,z,.71,e.lift>2.8?[]:solidRift(s)))
}
function displace(s,p,e,speed,dt){
 const d=Math.max(.01,len(e,p)),n=speed*dt/d
 Object.assign(p,constrainRift(p.x+(p.x-e.x)*n,p.z+(p.z-e.z)*n,.35,p.altitude>2.8?[]:solidRift(s)))
}
function release(s,p,input,dt){
 const e=s.enemies.find(a=>a.type==='sovereign'&&a.alive)
 if(!e){p.caught=p.gust=0;return input}
 if(p.gust>0){displace(s,p,e,p.gust*28,dt);p.gust-=dt}
 if(!(p.caught>0))return input
 if((input.shield&&p.shield<=0)||(input.dodge&&p.dodge<=0)){
  p.caught=0;p.gust=.36;say(s,'Escaped the jaws',.8);return input
 }
 p.caught=Math.max(0,p.caught-dt)
 const mix=1-Math.exp(-dt*12)
 Object.assign(p,constrainRift(p.x+(e.x+Math.sin(e.heading)*2.55-p.x)*mix,p.z+(e.z+Math.cos(e.heading)*2.55-p.z)*mix,.35,solidRift(s)))
 if(!p.caught)p.gust=.47
 return {}
}


function enemyAttack(s,e,d){
 const target=e.target; e.target=null;e.attackCount++;e.attackFlash=.38;e.recover=d.recover*(1-.16*(e.stance-1));e.wind=0
 const type=e.type==='sovereign'?['ember','storm','storm','storm','ember','ash'][e.skill]:e.type
 const radius=radiusFor(e,s.level)
 emit(s,'enemy-impact',{x:target.x,z:target.z,radius,element:type,sky:aerialTypes.has(e.type)});damageWalls(s,target,radius,Math.round(d.damage*1.95),'monster')
 const p=s.player
 const drake=e.type==='sovereign'
 if(drake){
  e.breath={...target}
  emit(s,'power',{x:target.x,z:target.z,skill:e.skill,radius,y:target.y||0})
 }
 const inFlame=drake&&e.skill===4&&len(e,p)<11&&Math.cos(Math.atan2(p.x-e.x,p.z-e.z)-e.heading)>.94
 if(reachesPlayer(e,p)&&(len(p,target)<=radius+.20||inFlame)&&p.invuln<=0){
  if(drake&&e.skill===5&&len(p,e)>4.55)return
  if(p.ward>0){
   const perfect=p.ward>=1.91
   if(perfect){p.shield=1.6;p.surge=2.6;p.lightning=0;p.stamina=100}
   p.ward=0;p.guards++;p.invuln=.42;p.slow=0
   emit(s,'counter',{x:p.x,z:p.z,radius:5.4})
   for(const foe of s.enemies)if(foe.alive&&len(p,foe)<=5.4)hit(s,foe,(perfect?48:s.level>=3?23:14)*p.power,'ward')
   say(s,perfect?'Perfect parry • Lightning ready':'Shield counter',.7)
   return
  }
  if(drake){
   if(e.skill===2)p.gust=.52
   if(e.skill===3){p.stamina=Math.max(0,p.stamina-22);p.slow=.77}
   if(e.skill===5){p.caught=1.15;p.shield=p.dodge=0;say(s,'Jaw grab! Dodge or shield',1.15)}
   if(e.skill===4)p.burn=1.1
  }
  const damage=Math.round(d.damage*(drake?[1,1,.68,.83,.76,.67][e.skill]:1)*(1+.045*(s.level-1))*RIFT_CONTRACTS[s.contract].enemyDamage);p.hp=Math.max(0,p.hp-damage);p.invuln=.34;s.damageTaken+=damage
  if(type==='frost'||type==='venom')p.slow=type==='venom'?2.25:1.3
  emit(s,'player-hit',{amount:damage,element:type})
  if(p.hp===0){p.flying=false;s.phase='defeat';say(s,'The Rift has claimed you',3);return}
 }
}
export function tickRift(s,input={},dt=1/60){
 dt=clamp(dt,0,.06);if(!dt||!['active','reward'].includes(s.phase))return s
 s.time+=dt;s.noticeTime=Math.max(0,s.noticeTime-dt)
 const p=s.player
 if(s.phase==='active'){
  input=release(s,p,input,dt)
  if(p.burn>0){
   if(p.ward>0||p.dash>0||input.shield&&p.shield<=0||input.dodge&&p.dodge<=0)p.burn=0
   else{
    const before=Math.ceil(p.burn*3);p.burn=Math.max(0,p.burn-dt)
    if(Math.ceil(p.burn*3)<before){
     p.hp=Math.max(0,p.hp-3);s.damageTaken+=3;emit(s,'player-hit',{amount:3,element:'ember'})
     if(!p.hp){s.phase='defeat';return s}
    }
   }
  }
 }
 flightStep(s,input,dt)
 const wasWind=p.slashWind;p.slashWind=Math.max(0,p.slashWind-dt);p.slash=Math.max(0,p.slash-dt);p.comboWindow=Math.max(0,p.comboWindow-dt);if(wasWind>0&&p.slashWind===0&&s.phase==='active')swordImpact(s)
 for(const key of ['fire','lightning','dodge','dash','invuln','slow','shield','ward','surge'])p[key]=Math.max(0,p[key]-dt)
 if(s.phase==='reward'){
  p.moving=0;s.delay=Math.max(0,s.delay-dt)
  if(s.delay===0){s.level++;spawnWave(s)}
  return s
 }
 if(input.shield&&p.shield<=0){
  p.shield=5;p.ward=2.25
  emit(s,'ward',{x:p.x,z:p.z,radius:1.55})
 }
 if(input.dodge)dodge(s,input)
 if(input.slash&&!p.altitude&&!p.landLock)swordStart(s)
 let x=clamp(input.x,-1,1),z=clamp(input.z,-1,1),mag=Math.hypot(x,z)
 if(mag>1){x/=mag;z/=mag;mag=1}
 if(p.dash>0){x=p.dx;z=p.dz;mag=1}
 else if(mag>.08){p.dx=x/mag;p.dz=z/mag}
 p.sprinting=!!input.sprint&&mag>.1&&p.stamina>4&&p.dash<=0&&p.slashWind<=0
 if(!p.altitude)p.stamina=clamp(p.stamina+(p.sprinting?-24:21)*dt,0,100)
 const targetSpeed=mag>.04?(p.altitude?8.45:p.speed)*(p.sprinting?1.42:1)*(p.slow>0?.64:1)*(p.slashWind>0?.62:1):0
 p.moveSpeed+=(targetSpeed-p.moveSpeed)*(1-Math.exp(-dt*11))
 if(p.altitude)fieldMotion(s,p,x,z,mag,dt)
 else if(mag>.04){if(p.slashWind<=0)p.yaw=Math.atan2(x,z);const v=p.dash>0?18.5:p.moveSpeed;Object.assign(p,constrainRift(p.x+x*v*dt,p.z+z*v*dt,.35,solidRift(s)))}
 p.moving=mag
 if(input.fire)cast(s,'fire')
 if(input.lightning)cast(s,'lightning')
 for(const e of s.enemies){
  if(!e.alive){e.death+=dt;continue}
  e.attackFlash=Math.max(0,e.attackFlash-dt);e.guard=Math.max(0,e.guard-dt);e.hit=Math.max(0,e.hit-dt); e.recover=Math.max(0,e.recover-dt);e.move=0
  if(e.push?.left>0){
   const step=Math.min(dt,e.push.left)*10*e.push.left/.19
   Object.assign(e,constrainRift(e.x+step*e.push.x,e.z+step*e.push.z,.5,solidRift(s)))
   e.push.left-=dt
  }
  const d=RIFT_TYPES[e.type],dist=len(e,p)
  e.yaw=Math.atan2(p.x-e.x,p.z-e.z)
  if(e.type==='sovereign'&&!e.target){
   e.lift=Math.max(0,(e.lift||0)-dt*7)
   if(p.caught>0)e.yaw=e.heading
  }
  if(e.target){
   if(e.type==='reaver'&&e.wind<.48){
    const step=Math.min(1,dt/Math.max(.02,e.wind))
    Object.assign(e,constrainRift(e.x+(e.target.x-e.x)*step,e.z+(e.target.z-e.z)*step,d.scale*.43,solidRift(s)))
    e.move=1
   }
   e.wind=Math.max(0,e.wind-dt)
   if(e.type==='sovereign')advanceDragon(s,e)
   if(e.wind===0){if(e.type==='reaver'&&len(e,e.target)>1.4){e.target=null;e.recover=d.recover;continue}enemyAttack(s,e,d);if(s.phase==='defeat')return s}
   continue
  }
  if(e.recover<=0&&dist<=d.range){e.target={x:p.x,z:p.z};e.wind=d.wind;if(e.type==='sovereign')planDragon(s,e,p);if(e.type==='prism'){e.guard=1.85;emit(s,'guard',{x:e.x,z:e.z,radius:2.9,element:e.type})}emit(s,'windup',{enemy:e.id,x:p.x,z:p.z,radius:d.radius,element:e.type});continue}
  if(dist>Math.max(1.05,d.range*.72)){
   const speed=d.speed*1.08*(1+.035*(s.level-1))
   const dx=(p.x-e.x)/Math.max(.001,dist),dz=(p.z-e.z)/Math.max(.001,dist)
   Object.assign(e,constrainRift(e.x+dx*speed*dt,e.z+dz*speed*dt,d.scale*.43,solidRift(s)));e.move=1
  }
 }
 // Simple pair separation prevents piled-up elemental silhouettes.
 const live=s.enemies.filter(e=>e.alive)
 for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
  const a=live[i],b=live[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),target=(RIFT_TYPES[a.type].scale+RIFT_TYPES[b.type].scale)*.51
  if(d<target&&d>.001){const off=(target-d)*.5;Object.assign(a,constrainRift(a.x-dx/d*off,a.z-dz/d*off,.4,solidRift(s)));Object.assign(b,constrainRift(b.x+dx/d*off,b.z+dz/d*off,.4,solidRift(s)))}
 }
 if(!live.length){
  s.cleared=s.level
  if(s.level===RIFT_LEVELS.length){s.phase='victory';say(s,'The Rift is sealed. You are victorious!',4);emit(s,'victory');return s}
  descend(p);s.phase='reward';s.delay=1.85;p.maxHp+=10;p.hp=Math.min(p.maxHp,p.hp+RIFT_CONTRACTS[s.contract].recovery);p.power+=.19;p.surge=p.shield=p.ward=p.fire=p.lightning=p.dodge=p.slash=p.slashWind=p.comboWindow=0;p.stamina=100
  say(s,'Level clear • +19% base spell power • +'+RIFT_CONTRACTS[s.contract].recovery+' HP',2.35);emit(s,'reward',{level:s.level})
 }
 return s
}
