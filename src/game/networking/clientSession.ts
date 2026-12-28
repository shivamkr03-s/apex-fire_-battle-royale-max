import {ArenaReconnectPolicy,ARENA_HANDSHAKE_MS} from './reconnect';
import type {Snapshot} from './arena';
import type {RankSummary,LeaderboardEntry} from './ranking';
export type ArenaClientStatus='connecting'|'syncing'|'connected'|'reconnecting'|'unavailable';
type Welcome={type:'welcome';id:string;token?:string;authenticated?:boolean;leaders:LeaderboardEntry[];rank:RankSummary;rejoined:boolean};
export type ClientMessage=Welcome|Snapshot|{type:'pong';time:number}|{type:'error';message:string}|{type:'left'|'rating';leaders:LeaderboardEntry[];rank:RankSummary};
type SocketLike=Pick<WebSocket,'readyState'|'send'|'close'|'onopen'|'onclose'|'onmessage'|'onerror'>;
type Timeouts={after:(fn:()=>void,ms:number)=>unknown;cancel:(id:unknown)=>void;repeat:(fn:()=>void,ms:number)=>unknown;stopRepeat:(id:unknown)=>void;now:()=>number};
const timers:Timeouts={after:(fn,ms)=>setTimeout(fn,ms),cancel:id=>clearTimeout(id as ReturnType<typeof setTimeout>),repeat:(fn,ms)=>setInterval(fn,ms),stopRepeat:id=>clearInterval(id as ReturnType<typeof setInterval>),now:()=>performance.now()};
export const ARENA_PING_MS=1800;
export const ARENA_SILENCE_MS=8000;
export function createGuestTokenStore(key:string,access:Array<()=>Pick<Storage,'getItem'|'setItem'>>){
 let memory:string|undefined;
 return {
  read(){if(memory)return memory;for(const get of access){try{const item=get().getItem(key);if(item)return memory=item;}catch{/* unavailable storage does not prevent play */}}return undefined;},
  write(token:string){memory=token;for(const get of access){try{get().setItem(key,token);}catch{/* memory is sufficient for this session */}}}
 };
}
interface Options{
 endpoint:string;identity:{name:string;hero:string;outfit:string};
 token:ReturnType<typeof createGuestTokenStore>;account?:boolean;
 onStatus:(status:ArenaClientStatus)=>void;onMessage:(msg:ClientMessage)=>void;
 socket?:(url:string)=>SocketLike;clock?:Timeouts;
}
export class ArenaClientSession{
 private readonly clock:Timeouts;
 private readonly policy=new ArenaReconnectPolicy();
 private socket:SocketLike|null=null;
 private retry:unknown;
 private deadline:unknown;
 private heartbeat:unknown;
 private stopped=true;
 private welcomed=false;
 private synced=false;
 private identity='';
 private lastMessage=0;
 private status:ArenaClientStatus='connecting';
 constructor(private readonly options:Options){this.clock=options.clock??timers;}
 get state(){return this.status;}
 private change(status:ArenaClientStatus){if(this.status===status)return;this.status=status;this.options.onStatus(status);}
 private clearDeadline(){if(this.deadline!==undefined)this.clock.cancel(this.deadline);this.deadline=undefined;}
 private retire(){this.clearDeadline();const s=this.socket;this.socket=null;this.welcomed=false;this.synced=false;if(s){s.onopen=s.onmessage=s.onclose=s.onerror=null;try{s.close();}catch{}}}
 private reconnect(){
  if(this.stopped)return;
  this.retire();
  const delay=this.policy.nextDelay();
  if(delay===null){this.change('unavailable');return;}
  this.change('reconnecting');this.retry=this.clock.after(()=>{this.retry=undefined;this.connect();},delay);
 }
 private raw(s:SocketLike,type:string,data:object={}){
  if(this.stopped||this.socket!==s||s.readyState!==1)return false;
  try{s.send(JSON.stringify({type,...data}));return true;}catch{this.reconnect();return false;}
 }
 send(type:string,data:object={}){
  const s=this.socket;if(!s||!this.welcomed||!this.synced||this.status!=='connected')return false;
  return this.raw(s,type,data);
 }
 private connect(){
  if(this.stopped)return;
  let s:SocketLike;
  try{s=(this.options.socket??(url=>new WebSocket(url)))(this.options.endpoint);}catch{this.reconnect();return;}
  this.socket=s;this.welcomed=false;this.synced=false;
  this.deadline=this.clock.after(()=>{if(this.socket===s)this.reconnect();},ARENA_HANDSHAKE_MS);
  s.onopen=()=>{this.raw(s,'hello',{...this.options.identity,...(this.options.account?{account:true}:{token:this.options.token.read()})});};
  s.onerror=()=>{if(this.socket===s)this.reconnect();};
  s.onclose=()=>{if(this.socket===s)this.reconnect();};
  s.onmessage=e=>{
   if(this.stopped||this.socket!==s)return;
   let msg:any;try{msg=JSON.parse(String(e.data));}catch{return;}
   if(!msg||typeof msg.type!=='string')return;
   if(msg.type==='authError'&&!this.welcomed&&this.options.account){
    // Authentication failed, so never downgrade to guest or retry the stale cookie.
    this.retire();this.change('unavailable');this.options.onMessage({type:'error',message:'Sign in again to restore your online account.'});return;
   }
   if(msg.type==='welcome'&&!this.welcomed){
    if(typeof msg.id!=='string'||!msg.id)return;
    if(this.options.account?msg.authenticated!==true:(msg.authenticated===true||typeof msg.token!=='string'||!msg.token))return;
    this.clearDeadline();this.welcomed=true;this.identity=msg.id;this.lastMessage=this.clock.now();
    if(!this.options.account)this.options.token.write(msg.token);
    this.options.onMessage({...msg,rejoined:msg.rejoined===true} as Welcome);
    if(msg.rejoined===true){
     this.change('syncing');
     this.deadline=this.clock.after(()=>{if(this.socket===s&&!this.synced)this.reconnect();},ARENA_HANDSHAKE_MS);
    }else{this.synced=true;this.policy.welcomed();this.change('connected');}
    return;
   }
   if(!this.welcomed)return;
   if(msg.type==='echo'&&typeof msg.time==='number'){this.lastMessage=this.clock.now();this.raw(s,'echo',{time:msg.time});return;}
   if(msg.type==='state'){
    if(!Array.isArray(msg.players)||!msg.players.some((p:{id?:unknown}|null)=>p?.id===this.identity)||!['waiting','playing','finished'].includes(msg.phase)||typeof msg.code!=='string')return;
    this.lastMessage=this.clock.now();this.options.onMessage(msg as Snapshot);
    if(!this.synced){this.clearDeadline();this.synced=true;this.policy.welcomed();this.change('connected');}
    return;
   }
   if(['pong','error','left','rating'].includes(msg.type)){
    this.lastMessage=this.clock.now();this.options.onMessage(msg as ClientMessage);
    if(msg.type==='left'&&!this.synced){this.clearDeadline();this.synced=true;this.policy.welcomed();this.change('connected');}
   }
  };
 }
 start(){
  this.stop(false);this.stopped=false;this.policy.welcomed();this.change('connecting');this.connect();
  this.heartbeat=this.clock.repeat(()=>{
   const s=this.socket;if(!s||!this.welcomed||this.stopped)return;
   if(this.clock.now()-this.lastMessage>=ARENA_SILENCE_MS){this.reconnect();return;}
   this.raw(s,'ping',{time:this.clock.now()});
  },ARENA_PING_MS);
 }
 stop(leave=true){
  const s=this.socket;
  if(leave&&s&&this.welcomed&&s.readyState===1){try{s.send(JSON.stringify({type:'leave'}));}catch{/* server grace period handles lost transport */}}
  this.stopped=true;
  if(this.retry!==undefined)this.clock.cancel(this.retry);this.retry=undefined;
  if(this.heartbeat!==undefined)this.clock.stopRepeat(this.heartbeat);this.heartbeat=undefined;
  this.retire();
 }
}
