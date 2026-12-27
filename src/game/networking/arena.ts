import { intercept } from '../physics/space';
import { resolveCircleObstacleCollision,type ObstacleBox } from '../rules';
import { WEAPONS, CHARACTERS, OUTFIT_BUNDLES } from '../catalog';
export const tick=1/25;
export const mapId='mill_yard';
export const loadout=[WEAPONS[0], WEAPONS.find(w=>w.id==='m500_seahorse')!];
export type Team='Amber'|'Cyan';
export type Commands={forward:number; side:number; yaw:number; pitch:number; fire:boolean; sprint:boolean; crouch:boolean; jump:boolean; slot:number; reload:boolean; aim:boolean; heal:boolean; seq:number};
export type Unit={hero?:string;outfit?:string;id:string;name:string;team:Team;x:number;y:number;z:number;yaw:number;pitch:number;hp:number;ammo:number[];reserve:number[];reload:number;slot:number;vy:number;shots:number;kills:number;damage:number;meds:number;healing:number;seq:number;crouch:boolean;aim:boolean};
export type Snapshot={type:'state';code:string;host:string;players:Unit[];phase:'waiting'|'playing'|'finished';winner?:Team;remaining:number;score:Record<Team,number>;round:number;countdown:number};
export const idleInput=(yaw=0):Commands=>({forward:0,side:0,yaw,pitch:0,fire:false,sprint:false,crouch:false,jump:false,reload:false,aim:false,heal:false,slot:0,seq:0});
export function validateInput(raw:Partial<Commands>) {
  if(!raw || ![raw.yaw,raw.pitch,raw.forward,raw.side,raw.seq].every(Number.isFinite) || !Number.isSafeInteger(raw.seq) || raw.seq!<0)return;
  const clamp=(v:number)=>Math.max(-1,Math.min(1,v));
  return {forward:clamp(raw.forward!),side:clamp(raw.side!),yaw:raw.yaw!%(Math.PI*2),pitch:clamp(raw.pitch!),
    seq:raw.seq!,fire:raw.fire===true,sprint:raw.sprint===true,crouch:raw.crouch===true,jump:raw.jump===true,heal:raw.heal===true,
    reload:raw.reload===true,slot:raw.slot===1?1:0,aim:raw.aim===true};
}
export function spawn(id:string,name:string,index:number):Unit {
  const sign=index%2?-1:1;
  return {id,name,team:sign>0?'Amber':'Cyan',x:[-4,4,-12,12][Math.floor(index/2)],y:0,z:sign*25,yaw:sign>0?Math.PI:0,pitch:0,hp:200,
    ammo:loadout.map(w=>w.magSize),reserve:loadout.map(w=>w.reserveAmmo),slot:0,reload:0,vy:0,shots:0,kills:0,damage:0,meds:2,healing:0,seq:0,crouch:false,aim:false};
}
export function move(p:Unit,c:Commands,obstacles:ObstacleBox[],dt=tick) {
  const speed=(c.crouch?2.8:c.sprint&&!c.aim?7.8:5.6)/Math.max(1,Math.hypot(c.forward,c.side));
  const sin=Math.sin(c.yaw),cos=Math.cos(c.yaw);
  const x=p.x+(sin*c.forward+cos*c.side)*speed*dt;
  const z=p.z+(cos*c.forward-sin*c.side)*speed*dt;
  const result=resolveCircleObstacleCollision(x,z,.46,obstacles,39,p.y);
  if(c.jump && p.y===0)p.vy=6.8;
  p.vy-=20*dt;
  p.y=Math.max(0,p.y+p.vy*dt);
  if(!p.y)p.vy=0;
  p.x=result.x;p.z=result.z;
  p.yaw=c.yaw;p.pitch=c.pitch;p.crouch=c.crouch;p.aim=c.aim;p.seq=c.seq;
}

export class Arena {
  state:Snapshot;
  private input=new Map<string,Commands>();
  private cooldown=new Map<string,number>();
  private history:Unit[][]=[];
  private lag=new Map<string,number>();
  constructor(code:string,host:string,private boxes:ObstacleBox[]) {
    this.state={type:'state',code,host,phase:'waiting',players:[],remaining:100,score:{Amber:0,Cyan:0},round:1,countdown:0};
  }
  join(id:string,name:string,hero?:string,outfit?:string) {
    const {players,phase}=this.state;
    if(phase!=='waiting'||players.length>=8||players.some(p=>p.id===id))return false;
    players.push({...spawn(id,name,players.length),hero:CHARACTERS.find(h=>h.id===hero)?.id,outfit:OUTFIT_BUNDLES.find(o=>o.id===outfit)?.id});
    return true;
  }
  start(id:string) {
    if(this.state.host!==id || this.state.players.length<2 || this.state.phase!=='waiting')return false;
    this.state.players=this.state.players.map((p,i)=>({...spawn(p.id,p.name,i),hero:p.hero,outfit:p.outfit}));
    this.state.phase='playing';
    this.state.countdown=2;
    return true;
  }
  submit(id:string,raw:Partial<Commands>,latency=0) {
    const c=validateInput(raw);
    if(!c || c.seq<=(this.input.get(id)?.seq??-1) || !this.state.players.some(p=>p.id===id))return false;
    this.input.set(id,c);
    this.lag.set(id,Math.min(3,Math.max(0,Math.round(latency/80))));
    return true;
  }
  release(id:string){this.input.delete(id);}
  private shoot(p:Unit) {
    const gun=loadout[p.slot];
    const origin={x:p.x,y:p.y+(p.crouch?1.12:1.5),z:p.z};
    const scale=p.aim?.35:1;
    const yaw=p.yaw+Math.sin(p.shots*7.63)*gun.spread*scale*.35;
    const pitch=p.pitch+Math.sin(p.shots*5.89)*gun.spread*scale*.35;
    const dir={x:Math.sin(yaw)*Math.cos(pitch),z:Math.cos(yaw)*Math.cos(pitch),y:Math.sin(pitch)};
    const end={x:p.x+dir.x*gun.range,z:p.z+dir.z*gun.range,y:origin.y+dir.y*gun.range};
    let distance=gun.range*intercept(origin,end,this.boxes);
    let victim:Unit|undefined,head=false;
    const previous=this.history.at(-1-(this.lag.get(p.id)??0));
    for(const enemy of this.state.players){
      if(enemy.hp<=0 || enemy.team===p.team)continue;
      const pos=previous?.find(h=>h.id===enemy.id)??enemy;
      for(const [height,radius] of [[1.59,.21],[1.17,.36],[.72,.34],[.32,.3]]){
        const dx=pos.x-origin.x,dz=pos.z-origin.z,dy=pos.y+height*(pos.crouch?.74:1)-origin.y;
        const along=dx*dir.x+dy*dir.y+dz*dir.z;
        const h=radius**2-dx*dx-dy*dy-dz*dz+along**2;
        if(h<0 || along<0)continue;
        const d=along-Math.sqrt(h);
        if(d<distance){distance=d;victim=enemy;head=height>1.5;}
      }
    }
    p.ammo[p.slot]--;p.shots++;
    this.cooldown.set(p.id,1/gun.fireRate);
    if(victim){
      const dmg=Math.min(victim.hp,Math.round(gun.damage*(head?1.85:1)*Math.max(.56,1-distance/gun.range*.35)));
      victim.hp-=dmg;p.damage+=dmg;
      victim.healing=0;
      if(!victim.hp)p.kills++;
    }
  }
  step(){
    const s=this.state;
    if(s.phase!=='playing')return;
    if(s.countdown>0){s.countdown=Math.max(0,s.countdown-tick);return;}
    s.remaining=Math.max(0,s.remaining-tick);
    this.history.push(s.players.map(p=>({...p})));
    if(this.history.length>4)this.history.shift();
    for(const p of s.players){
      if(!p.hp)continue;
      const c=this.input.get(p.id)??idleInput(p.yaw);
      move(p,c,this.boxes);
      c.jump=false;
      const cool=Math.max(0,(this.cooldown.get(p.id)??0)-tick);
      this.cooldown.set(p.id,cool);
      if(p.slot!==c.slot){p.slot=c.slot;p.reload=0;this.cooldown.set(p.id,.25);continue;}
      const i=p.slot,gun=loadout[i];
      if(p.reload>0){
        p.reload=Math.max(0,p.reload-tick);
        if(!p.reload){
          const amount=Math.min(gun.magSize-p.ammo[i],p.reserve[i]);
          p.reserve[i]-=amount;p.ammo[i]+=amount;
        }
      }else if(p.healing>0){
        p.healing=Math.max(0,p.healing-tick);
        if(!p.healing){p.meds--;p.hp=Math.min(200,p.hp+100);}
      }else if(c.heal && p.meds && p.hp<200)p.healing=2.8;
      else if((c.reload||!p.ammo[i]) && p.ammo[i]<gun.magSize && p.reserve[i])p.reload=gun.reloadTime;
      else if(c.fire && p.ammo[i] && !cool)this.shoot(p);
      c.heal=c.reload=false;
    }
    const hp=(team:Team)=>s.players.reduce((v,p)=>v+(p.team===team?p.hp:0),0);
    const a=hp('Amber'),b=hp('Cyan');
    if(!a||!b||s.remaining<=0){
      const win:Team=a===b?(s.round%2?'Amber':'Cyan'):a>b?'Amber':'Cyan';
      if(++s.score[win]>=2){s.winner=win;s.phase='finished';return;}
      s.round++;s.countdown=3;s.remaining=100;
      this.history=[];this.cooldown.clear();this.input.clear();
      s.players=s.players.map((p,i)=>({...spawn(p.id,p.name,i),hero:p.hero,outfit:p.outfit,kills:p.kills,damage:p.damage,shots:p.shots,seq:p.seq}));
    }
  }
}