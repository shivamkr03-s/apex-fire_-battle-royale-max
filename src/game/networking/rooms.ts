import type {Server,IncomingMessage} from 'node:http';
import {randomBytes,createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {CanvasTexture} from 'three';
import {Arena,mapId,tick} from './arena';
import {createRankingStore} from './ranking';
import type {AccountAuthority} from './accounts';
import {allowArenaOrigin,boundedPeerLimit,parseAllowedOrigins} from './endpoint';
import {buildCombatWorld} from '../three/worldBuilder';

interface Peer {
  readyState:number;
  bufferedAmount:number;
  send(message:string):void;
  close():void;
  on(event:string,callback:(message:Buffer)=>void):void;
}
interface Session {hero?:string;outfit?:string;peer?:Peer;id:string;name:string;room?:Arena;last:number;latency:number;token?:string;accountSession?:string}
interface Hub {
  handleUpgrade(req:IncomingMessage,socket:unknown,head:Buffer,done:(peer:Peer)=>void):void;
}
const {WebSocketServer}=createRequire(import.meta.url)('ws') as {WebSocketServer:new(options:{noServer:boolean;maxPayload:number})=>Hub};
const random=(n:number)=>randomBytes(n).toString('hex');
const hash=(token:string)=>createHash('sha256').update(token).digest('hex');
function send(peer:Peer|undefined,msg:unknown){
  if(peer?.readyState===1 && peer.bufferedAmount<65536)peer.send(JSON.stringify(msg));
}

export function installRooms(server:Server,dbPath:string,options:{allowedOrigins?:string;maxConnections?:number;accounts?:AccountAuthority}={}) {
  const db=new DatabaseSync(dbPath);
  const ranking=createRankingStore(db);
  const ws=new WebSocketServer({noServer:true,maxPayload:1024});
  const sessions=new Map<string,Session>(),rooms=new Map<string,Arena>();
  const peers=new Set<Peer>();const maxPeers=boundedPeerLimit(options.maxConnections),allowedOrigins=parseAllowedOrigins(options.allowedOrigins);
  const empty=new CanvasTexture({} as HTMLCanvasElement);
  const world=buildCombatWorld(mapId,{bumpNoise:empty,cobble:empty,wood:empty,water:empty,grass:empty,sandstone:empty,tarmac:empty,contactShadow:empty,dispose:()=>{}});
  const boxes=world.obstacles.map(({mesh,...o})=>o);
  let queue:Arena|undefined;
  const matchMeta=new WeakMap<Arena,{id:string;ranked:boolean}>();
  const leaderboard=ranking.leaders;
  function leave(user:Session) {
    const room=user.room;
    if(!room)return;
    user.room=undefined;
    const s=room.state;
    room.release(user.id);
    if(s.phase==='waiting'){
      s.players=s.players.filter(p=>p.id!==user.id);
      if(s.host===user.id)s.host=s.players[0]?.id??'';
    }else if (s.phase==='playing'){
      const p=s.players.find(p=>p.id===user.id);
      if(p)p.hp=0;
    }
    if(!s.players.some(p=>sessions.get(p.id)?.room===room)){
      rooms.delete(s.code);
      if(queue===room)queue=undefined;
    }
  }
  function revokeAccount(value:string){
    for(const user of sessions.values())if(user.accountSession===value){
      leave(user);user.peer?.close();user.peer=undefined;sessions.delete(user.id);
    }
  }
  const unsubscribe=options.accounts?.onRevoke(revokeAccount);
  server.on('upgrade',(req,socket,head)=>{
    if(req.url!=='/arena')return;
    if(!allowArenaOrigin(req.headers.origin,req.headers.host,allowedOrigins)||peers.size>=maxPeers){socket.destroy();return;}
    ws.handleUpgrade(req,socket,head,peer=>{
      peers.add(peer);
      let user:Session|undefined;
      let stamp=Date.now(),count=0;
      const timeout=setTimeout(()=>{if(!user)peer.close();},8000);
      peer.on('error',()=>peer.close());
      peer.on('close',()=>{
        peers.delete(peer);clearTimeout(timeout);
        if(user?.peer===peer){
          user.peer=undefined;
          user.room?.release(user.id);
          user.last=Date.now();
        }
      });
      peer.on('message',bytes=>{
        if(Date.now()-stamp>=1000){count=0;stamp=Date.now();}
        if(++count>95){peer.close();return;}
        try{
          const m=JSON.parse(bytes.toString());
          if(m?.type==='hello' && !user){
            let id:string,name:string,token:string|undefined,accountSession:string|undefined;
            if(m.account===true){
              const account=options.accounts?.authenticate(req);
              if(!account){send(peer,{type:'authError',message:'Sign in again to restore your online account.'});peer.close();return;}
              id='account:'+account.id;name=account.handle;accountSession=account.digest;
              // Account players have a server-generated opaque placeholder digest.
              // It is never issued to the client and guest lookup excludes them.
              db.prepare('INSERT OR IGNORE INTO players(id,digest,name) VALUES(?,?,?)').run(id,hash(random(32)),name);
              db.prepare('UPDATE players SET name=? WHERE id=?').run(name,id);
            }else{
              const guestToken=typeof m.token==='string'?m.token:'';token=guestToken;
              const row=db.prepare("SELECT id FROM players WHERE digest=? AND substr(id,1,8)!='account:'").get(hash(guestToken));
              id=String(row?.id??random(8));
              name=String(m.name??'').trim().slice(0,20)||'Guest '+id.slice(0,4);
              if(!row){
                token=random(32);
                db.prepare('INSERT INTO players(id,digest,name) VALUES(?,?,?)').run(id,hash(token),name);
              }else db.prepare('UPDATE players SET name=? WHERE id=?').run(name,id);
            }
            user=sessions.get(id)??{id,name,token,last:Date.now(),latency:0};
            user.accountSession=accountSession;user.token=token;
            const old=user.peer;
            user.hero=typeof m.hero==='string'?m.hero.slice(0,48):undefined;
            user.outfit=typeof m.outfit==='string'?m.outfit.slice(0,48):undefined;
            user.peer=peer;user.name=name;sessions.set(id,user);
            old?.close();
            send(peer,{type:'welcome',...(accountSession?{authenticated:true}:{token}),id,leaders:leaderboard(),rank:ranking.profile(id),rejoined:!!user.room});
            return;
          }
          if(!user || user.peer!==peer)return;
          user.last=Date.now();
          if(m.type==='ping')send(peer,{type:'pong',time:m.time});
          if(m.type==='leave'){leave(user);send(peer,{type:'left',leaders:leaderboard(),rank:ranking.profile(user.id)});return;}
          if(!user.room && ['create','join','quick'].includes(m.type)){
            let room=m.type==='quick'?queue:rooms.get(String(m.code).toUpperCase());
            if(m.type==='create'||(!room && m.type==='quick')){
              if(rooms.size>=64)return send(peer,{type:'error',message:'Room limit reached'});
              let code=random(3).toUpperCase();
              while(rooms.has(code))code=random(3).toUpperCase();
              room=new Arena(code,user.id,boxes);
              rooms.set(code,room);
              matchMeta.set(room,{id:random(16),ranked:m.type==='quick'});
              if(m.type==='quick')queue=room;
            }
            if(m.type==='join'&&room&&matchMeta.get(room)?.ranked)return send(peer,{type:'error',message:'Ranked duels use quick matchmaking only'});
            if(!room || !room.join(user.id,user.name,user.hero,user.outfit))return send(peer,{type:'error',message:'Room missing, in progress or full'});
            user.room=room;
            if(room===queue && room.state.players.length===2){room.start(room.state.host);queue=undefined;}
            return;
          }
          if(m.type==='start' && user.room?.state.players.every(p=>sessions.get(p.id)?.peer))user.room.start(user.id);
          if(m.type==='input')user.room?.submit(user.id,m.input,user.latency);
          if(m.type==='echo' && Number.isSafeInteger(m.time))user.latency=Math.max(0,Math.min(240,Date.now()-m.time));
        }catch{send(peer,{type:'error',message:'Invalid message'});}
      });
    });
  });
  let frame=0;
  const interval=setInterval(()=>{
    frame++;
    for(const user of sessions.values()){
      if(frame%50===0&&user.accountSession&&!options.accounts?.active(user.accountSession)){revokeAccount(user.accountSession);continue;}
      if(!user.peer && Date.now()-user.last>15000){leave(user);sessions.delete(user.id);}
      else if(user.peer && Date.now()-user.last>10000)user.peer.close();
      else if(user.peer && Date.now()-user.last>600)user.room?.release(user.id);
      if(frame%50===0)send(user.peer,{type:'echo',time:Date.now()});
    }
    for (const room of rooms.values()){
      const s=room.state;
      const active=s.phase==='playing';
      if(active){
        for(const p of s.players)if(sessions.get(p.id)?.room!==room)p.hp=0;
        room.step();
        if(s.winner) {
          const meta=matchMeta.get(room);
          if(meta&&ranking.record(meta.id,meta.ranked,s.players.map(p=>({id:p.id,won:p.team===s.winner,kills:p.kills})))){
            const leaders=leaderboard();
            for(const p of s.players)send(sessions.get(p.id)?.peer,{type:'rating',rank:ranking.profile(p.id),leaders});
          }
        }
      }
      if(active || frame%6===0)for(const p of s.players){
        const user=sessions.get(p.id);
        if(user?.room===room)send(user.peer,s);
      }
    }
  },tick*1000);
  server.on('close',()=>{unsubscribe?.();clearInterval(interval);for(const peer of peers)peer.close();peers.clear();db.close();});
  return ()=>({ok:true,playersOnline:[...sessions.values()].filter(u=>u.peer).length,rooms:rooms.size});
}