// V7 fixed-step simulation. Shares the client's movement and ray tests.
import {boxes,move,intercept,tick,guns} from './rules.mjs'
import {brCombatDamage87} from './br-balance87.mjs'
import {fleetSweep9} from './fleet-collision9.mjs'
import {infinityField,infinityFront,modes8,shop8,dist8,inside8,wall8,island8,BR_START_WALLS83,BR_WALL_CAP83} from './field.mjs'
export {tick}
function spawn(user,index,round){
 const team=index%2?'Cyan':'Amber',side=(index%2?-1:1)*(round%2?1:-1)
 const x=[-4,4,-12,12][index>>1], z=25*side
 return {id:user.id,name:user.name,team,x,y:0,z,yaw:side>0?Math.PI:0,pitch:0,hp:200,
  ammo:guns.map(w=>w.magSize),reserve:guns.map(w=>w.reserveAmmo),slot:0,reload:0,
  vy:0,shots:user.shots||0,kills:user.kills||0,damage:user.damage||0,meds:2,healing:0,seq:user.seq||0,crouch:false,aim:false}
}
const clamp=v=>Math.max(-1,Math.min(v,1))
const empty=p=>({seq:p.seq,slot:p.slot,yaw:p.yaw,pitch:p.pitch,side:0,forward:0})
function ray(shooter,players,old,cover){
 const gun=guns[shooter.slot],scale=shooter.aim?.2:.52
 const yaw=shooter.yaw+Math.sin(shooter.shots*7.63)*gun.spread*scale
 const pitch=shooter.pitch+Math.sin(shooter.shots*5.89)*gun.spread*scale
 const origin={x:shooter.x,y:shooter.y+(shooter.crouch?1.12:1.5),z:shooter.z}
 const dir={x:Math.sin(yaw)*Math.cos(pitch),z:Math.cos(yaw)*Math.cos(pitch),y:Math.sin(pitch)}
 const end={x:origin.x+dir.x*gun.range,y:origin.y+dir.y*gun.range,z:origin.z+dir.z*gun.range}
 let nearest=gun.range*intercept(origin,end,cover),victim,head=false
 for(const p of players){
  if(!p.hp||p.id===shooter.id)continue
  const pos=old?.find(h=>h.id===p.id)??p
  for(const [h,r] of [[1.59,.21],[1.17,.36],[.72,.34],[.32,.3]]){
   const x=pos.x-origin.x,y=pos.y+h*(pos.crouch?.74:1)-origin.y,z=pos.z-origin.z
   const d=x*dir.x+y*dir.y+z*dir.z,b=r*r-x*x-y*y-z*z+d*d
   if(d<0||b<0)continue
   const dist=Math.max(0,d-Math.sqrt(b))
   if(dist<nearest){victim=p;nearest=dist;head=h>1.5}
  }
 }
 const at={x:origin.x+dir.x*nearest,y:origin.y+dir.y*nearest,z:origin.z+dir.z*nearest}
 shooter.impact=at
 if(!victim){const ice=cover.find(o=>(o.kind==='ice'||o.kind==='crate')&&inside8(o,at.x,at.z,.01)&&at.y>=0&&at.y<o.maxY+.01);if(ice)return {ice,shooter}}
 if(victim&&victim.team!==shooter.team)return {shooter,victim,head,damage:Math.round(gun.damage*(head?1.85:1)*Math.max(.56,1-.35*nearest/gun.range))}
}
export class Match{
 constructor(code,host,quick=false,mode='duel'){
  if(quick||typeof mode!=='string'||!Object.hasOwn(modes8,mode))mode='duel'
  this.rule=modes8[mode];this.held=new Map;this.serial=0
  this.quick=quick
  this.s={type:'state',code,host,quick,mode,br:['solo','duo','squad'].includes(mode),walls:[],frame:0,events:[],buy:0,target:mode==='cs'?4:2,players:[],phase:'waiting',round:1,remaining:100,score:{Amber:0,Cyan:0},countdown:0}
  this.controls=new Map;this.history=[];this.timers=new Map;this.absent=new Set;this.created=Date.now()
 }
 join(user){
  const s=this.s
  if(s.phase!=='waiting'||s.players.length>=(this.quick?2:this.rule[2])||s.players.some(p=>p.id===user.id))return false
  const i=s.players.length;s.players.push({...spawn(user,i%8,s.round),team:this.team(i),ready:this.quick||s.host===user.id,connected:true});return true
 }
 start(host){
  const s=this.s
  if(s.phase!=='waiting'||s.host!==host||s.players.length<2||s.players.some(p=>!p.ready||!p.connected)||(s.br?(s.players.length<2*this.rule[1]||s.players.length%this.rule[1]):s.players.length%2||s.mode==='cs'&&s.players.length!==8))return false
  s.phase='playing';this.newRound();return true
 }
 team(i){return this.s.br?'Team '+(1+Math.floor(i/this.rule[1])):i%2?'Cyan':'Amber'}
 ready(id,v){const p=this.s.players.find(p=>p.id===id);if(p&&this.s.phase==='waiting'&&!this.quick)p.ready=v===true}
 reset(id){
  const s=this.s
  if(this.quick||s.phase!=='finished'||id!==s.host)return false
  const people=s.players.filter(p=>!this.absent.has(p.id))
  Object.assign(s,{phase:'waiting',round:1,players:[],score:{Amber:0,Cyan:0},winner:null,events:[],walls:[],frame:0})
  this.absent.clear()
  for(const p of people){this.join({id:p.id,name:p.name});s.players.at(-1).connected=p.connected}
  return true
 }
 newRound(){
  const s=this.s,cs=s.mode==='cs'
  this.controls.clear();this.history.length=0;this.timers.clear();this.held.clear()
  s.countdown=cs?12:3;s.buy=cs?9:0;s.remaining=s.br?180:100;s.walls=[];s.events=[]
  this.solid=boxes.slice()
  if(s.br){const world=island8();this.solid=world.boxes;infinityField(s,world);Object.assign(s,{loot:world.loot,vehicles:world.vehicles,plane:-84,zone:88})}
  this.solid.limit=s.br?88:39
  s.players=s.players.map((p,i)=>{
   const q={...spawn(p,i%8,s.round),team:this.team(i),connected:p.connected,ready:true,vest:0,walls:cs?0:2,meds:cs?0:2,rifle:!cs&&!s.br,cash:cs?Math.min(1900,(p.cash||0)+(s.round===1?900:1150)):0}
   if(!q.rifle){q.slot=1;q.ammo[0]=q.reserve[0]=0}
   if(s.br)Object.assign(q,{x:0,y:45,z:s.plane,yaw:0,air:'plane',walls:BR_START_WALLS83,meds:1,car:null})
   if(this.absent.has(p.id))q.hp=0
   return q
  })
 }
 equip(p,item){
  if(item==='rifle'){p.rifle=true;p.ammo[0]=guns[0].magSize;p.reserve[0]=guns[0].reserveAmmo;p.slot=0;p.reload=0}
  if(item==='vest')p.vest=80
  if(item==='kit')p.meds=Math.min(4,p.meds+1)
  if(item==='wall')p.walls=Math.min(this.s.br?BR_WALL_CAP83:4,p.walls+1)
 }
 exit(p){const v=this.s.vehicles?.find(v=>v.driver===p.id);if(v){v.speed=0;v.driver=null}p.car=null}
 action(id,m){
  const s=this.s,p=s.players.find(p=>p.id===id)
  if(!p?.hp||p.down||s.phase!=='playing')return 'Unavailable'
  if(m.type==='buy'){
   const item=m.item
   if(!s.buy||typeof item!=='string'||!Object.hasOwn(shop8,item))return 'Shop closed'
   const cost=shop8[item][1]
   if(p.cash<cost)return 'Insufficient credits'
   if(item==='rifle'&&p.rifle||item==='vest'&&p.vest||item==='kit'&&p.meds>=3||item==='wall'&&p.walls>=3)return 'Already equipped'
   p.cash-=cost;this.equip(p,item);return
  }
  if(s.countdown)return 'Wait for start'
  if(m.type==='drop'&&p.air==='plane'){p.air='fall';return}
  if(m.type==='drop'&&p.air==='fall'){p.air='chute';return}
  if(p.air)return 'Land first'
  if(m.type==='use'&&s.br){
   if(p.car){this.exit(p);return}
   const mate=s.players.find(q=>q.team===p.team&&q.down&&q.hp&&dist8(q,p)<3)
   if(mate){p.help=mate.id;p.revive=3;return}
   if(!s.supply.open&&!s.supply.height&&dist8(p,s.supply)<3.5){
    this.equip(p,'rifle');this.equip(p,'vest');this.equip(p,'kit')
    p.ammo[0]=guns[0].magSize;p.reserve[0]=guns[0].reserveAmmo
    p.reload=0;s.supply.open=true;s.supply.by=id;return
   }
   // Look for the nearest usable pickup. A full wall inventory should
   // not consume a scarce pickup or block another nearby item.
   let pick=-1,nearest=3.5,fullWall=false
   for(let i=0;i<s.loot.length;i++){
    const q=s.loot[i],distance=dist8(q,p)
    if(distance>=3.5)continue
    if(q.type==='kit'&&p.meds>=4||q.type==='vest'&&p.vest>=80)continue
    if(q.type==='wall'&&p.walls>=BR_WALL_CAP83){fullWall=true;continue}
    if(distance<nearest){pick=i;nearest=distance}
   }
   if(pick>=0){this.equip(p,s.loot.splice(pick,1)[0].type);return}
   const v=s.vehicles.find(q=>!q.driver&&dist8(q,p)<4)
   if(v){v.driver=id;p.car=v.id;p.healing=p.reload=0;return}
   return fullWall?'Wall inventory full':'Move closer'
  }
  if(m.type==='wall'){
   if(!p.walls||p.y>.2||p.car)return 'Wall unavailable'
   const w=wall8(p,'Ice'+(++this.serial)),end={x:(w.minX+w.maxX)/2,y:1,z:(w.minZ+w.maxZ)/2}
   if(Math.hypot(end.x,end.z)>this.solid.limit-2.4||intercept({...p,y:1},end,this.solid,.3)<1||
   this.solid.some(o=>o.minX<w.maxX&&o.maxX>w.minX&&o.minZ<w.maxZ&&o.maxZ>w.minZ)||s.players.some(q=>q.hp&&inside8(w,q.x,q.z,.6))||s.vehicles?.some(v=>inside8(w,v.x,v.z,1.6)))return 'Position blocked'
   s.walls.push(w);this.solid.push(w);p.walls--;return
  }
  return 'Unavailable'
 }
 extra(p,c){
  const s=this.s
  if(p.air){
   if(p.air==='plane'){p.z=s.plane;if(s.plane>=83||c.jump)p.air='fall'}
   else{
    if(p.y<13||c.jump)p.air='chute'
    const k=tick*(p.air==='fall'?11:6)/Math.max(1,Math.hypot(c.side,c.forward))
    p.x+=k*(Math.sin(c.yaw)*c.forward+Math.cos(c.yaw)*c.side)
    p.z+=k*(Math.cos(c.yaw)*c.forward-Math.sin(c.yaw)*c.side)
    p.y-=tick*(p.air==='fall'?9:4)
    const scale=Math.max(1,Math.hypot(p.x,p.z)/86);p.x/=scale;p.z/=scale
    if(p.y<=0){p.air=null;p.vy=p.y=0;move(p,{...c,side:0,forward:0,jump:false},this.solid)}
   }
   p.yaw=c.yaw;p.pitch=c.pitch;p.seq=c.seq;c.jump=false;return true
  }
  if(Math.hypot(p.x-s.zx,p.z-s.zz)>s.zone){p.burn=(p.burn||0)+tick;if(p.burn>=1){p.burn=0;p.hp=Math.max(0,p.hp-12);p.healing=0;if(!p.hp){this.exit(p);return true}}}
  if(p.down){p.seq=c.seq;p.down=Math.max(0,p.down-tick);if(!p.down)p.hp=0;return true}
  if(p.car){
   const v=s.vehicles[p.car-1]
   v.speed+=.09*(c.forward*17-v.speed);v.yaw+=Math.min(.07,Math.abs(v.speed)*.014)*c.side*Math.sign(v.speed)
   const x=v.x+Math.sin(v.yaw)*v.speed*tick,z=v.z+Math.cos(v.yaw)*v.speed*tick
   const contact=fleetSweep9(v,v,{x,z},s.vehicles)
   if(Math.hypot(contact.x,contact.z)>85||this.solid.some(o=>inside8(o,contact.x,contact.z,1.6)))v.speed*= -.3
   else {v.x=contact.x;v.z=contact.z;if(contact.hit)v.speed=0}
   Object.assign(p,{x:v.x,z:v.z,yaw:v.yaw,pitch:c.pitch,seq:c.seq,y:0});return true
  }
  if(p.revive){
   const q=s.players.find(q=>q.id===p.help)
   if(!q?.hp||!q.down||dist8(p,q)>3||c.fire||Math.hypot(c.side,c.forward)>.13)p.revive=0
   else{p.seq=c.seq;p.revive=Math.max(0,p.revive-tick);if(!p.revive){q.down=0;q.hp=80}return true}
  }
 }


 leave(id){
  const s=this.s
  this.controls.delete(id)
  if(s.phase==='waiting'){s.players=s.players.filter(p=>p.id!==id);s.players.forEach((p,i)=>p.team=this.team(i))}
  else{this.absent.add(id);const p=s.players.find(q=>q.id===id);if(p){this.exit(p);p.hp=0;p.connected=false}}
  if(s.host===id){const next=s.players.find(p=>!this.absent.has(p.id));s.host=next?.id;if(next)next.ready=true}
 }
 submit(id,c,delay=0){
  const s=this.s,p=s.players.find(q=>q.id===id),last=this.controls.get(id)
  if(s.phase!=='playing'||!p?.hp||!c||![c.forward,c.side,c.yaw,c.pitch].every(Number.isFinite)||!Number.isSafeInteger(c.seq)||c.seq<=Math.max(p.seq,last?.seq??-1))return false
  const safe={forward:clamp(c.forward),side:clamp(c.side),yaw:c.yaw%(2*Math.PI),pitch:clamp(c.pitch),slot:c.slot===1||!p.rifle?1:0,seq:c.seq,lag:Math.min(3,Math.max(0,Math.round(delay/80))),time:performance.now()}
  for(const action of ['aim','crouch','sprint','fire','jump','heal','reload'])safe[action]=c[action]===true
  if(!s.countdown){
   for(const a of ['jump','reload','heal'])safe[a]||=last?.[a]===true
   safe.press=safe.fire&&!this.held.get(id)||last?.press===true;this.held.set(id,safe.fire)
  }
  this.controls.set(id,safe);return true
 }
 step(){
  const s=this.s
  if(s.phase!=='playing')return
  s.frame++;if(s.countdown>0){
   s.countdown=Math.max(0,s.countdown-tick)
   s.buy=Math.max(0,s.countdown-3);if(!s.countdown)this.controls.clear()
   return
  }
  s.remaining=Math.max(0,s.remaining-tick)
  if(s.br){s.plane=Math.min(84,s.plane+tick*13);infinityFront(s)}
  const fire=[],now=performance.now()
  for(const p of s.players){
   if(p.hp<=0)continue
   let c=this.controls.get(p.id)
   if(!c||now-c.time>320){this.controls.delete(p.id);c=empty(p)}
   if(s.br&&this.extra(p,c))continue
   move(p,c,this.solid)
   p.crouch=!!p.crouch;p.aim=!!p.aim
   let cooldown=Math.max(0,(this.timers.get(p.id)||0)-tick)
   const gun=guns[p.slot]
   if(c.slot!==p.slot){p.slot=c.slot;p.reload=0;p.healing=0;cooldown=.25}
   else if(p.reload>0){
    p.reload=Math.max(0,p.reload-tick)
    if(!p.reload){const n=Math.min(gun.magSize-p.ammo[p.slot],p.reserve[p.slot]);p.ammo[p.slot]+=n;p.reserve[p.slot]-=n}
   }else if(p.healing>0){
    p.healing=Math.max(0,p.healing-tick)
    if(!p.healing){p.meds--;p.hp=Math.min(200,p.hp+100)}
   }else if(c.heal&&p.hp<200&&p.meds)p.healing=2.8
   else if((c.reload||!p.ammo[p.slot])&&p.ammo[p.slot]<gun.magSize&&p.reserve[p.slot])p.reload=gun.reloadTime
   else if((c.fire&&p.slot===0||c.press)&&p.ammo[p.slot]&&!cooldown){
    fire.push([p,c.lag]);cooldown=1/gun.fireRate
   }
   this.timers.set(p.id,cooldown);c.jump=c.reload=c.heal=c.press=false
  }
  // Resolve every ray before changing health, including reciprocal kills.
  const hits=[]
  for(const [p,lag] of fire){
   const shot=ray(p,s.players.filter(q=>!q.air),lag?this.history.at(-lag):null,this.solid)
   if(shot)hits.push(shot)
   p.ammo[p.slot]--;p.shots++
  }
  for(const {shooter,victim,damage:baseDamage,ice,head} of hits){
   if(ice){
    const prev=ice.hp
    ice.hp-=guns[shooter.slot].damage
    if(ice.kind==='crate'&&prev>0&&ice.hp<=0){
      s.broken.push(ice.id)
      s.loot.push({x:(ice.minX+ice.maxX)/2,z:(ice.minZ+ice.maxZ)/2,type:s.broken.length%2?'kit':'vest'})
    }
    continue
   }
   if(!victim.hp)continue
   const damage=brCombatDamage87(baseDamage,s.br)
   const armor=Math.min(victim.vest,Math.floor(damage*.45));victim.vest-=armor
   const amount=Math.min(victim.hp,damage-armor)
   victim.hp-=amount;shooter.damage+=amount;victim.healing=victim.revive=0
   if(!victim.hp){this.exit(victim)
    if(s.br&&!victim.down&&s.players.some(q=>q.team===victim.team&&q.hp&&!q.down)){victim.hp=50;victim.down=14}
    else shooter.kills++
   }
   s.events.push({from:shooter.id,to:victim.id,n:amount,head,fracture:armor>0&&victim.vest===0,ko:!victim.hp,id:++this.serial,at:s.frame})
   if(s.events.length>12)s.events.shift()
  }
  if(s.walls.some(w=>w.hp<=0)||s.br&&s.broken.length&&this.solid.some(o=>o.hp<=0)){s.walls=s.walls.filter(w=>w.hp>0);this.solid=this.solid.filter(o=>o.hp===undefined||o.hp>0);this.solid.limit=s.br?88:39}
  this.history.push(s.players.map(({id,x,y,z,crouch})=>({id,x,y,z,crouch})))
  if(this.history.length>3)this.history.shift()
  if(s.br){
   const teams=new Set(s.players.filter(p=>p.hp&&!p.down).map(p=>p.team))
   for(const p of s.players)if(!teams.has(p.team))p.hp=0
   if(teams.size<2||!s.remaining){s.winner=teams.size===1?[...teams][0]:'Draw';s.phase='finished'}
   return
  }
  const hp=team=>s.players.filter(p=>p.team===team).reduce((acc,p)=>acc+p.hp,0)
  const a=hp('Amber'),b=hp('Cyan')
  if(a&&b&&s.remaining>0)return
  const win=a===b?null:a>b?'Amber':'Cyan'
  if(win&&++s.score[win]===s.target){s.winner=win;s.phase='finished';return}
  if(s.round>=9){s.phase='finished';s.winner=s.score.Amber===s.score.Cyan?'Draw':s.score.Amber>s.score.Cyan?'Amber':'Cyan';return}
  s.round++;this.newRound()
 }
}
