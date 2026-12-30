// Node 24+ single-process host. Only the public client is served.
import {createServer} from 'node:http'
import {createReadStream,statSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {promisify} from 'node:util'
import {randomBytes,createHash,scrypt,timingSafeEqual} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {WebSocketServer} from './vendor/ws/wrapper.mjs'
import {Match,tick} from './arena.mjs'
import {hostSettings} from './host-config.mjs'
import {publicFiles,servePublic} from './public-files.mjs'
import {googleConfig,googleProvider,createGoogleFlow,googleAccount} from './google-auth.mjs'

const {port,base,bind,data,railway}=hostSettings()
const secure=base.protocol==='https:', key=secure?'__Host-af7':'af7'
const root=new URL('public/',import.meta.url),page=new URL('index.html',root),size=statSync(page).size
const files=publicFiles(root)
mkdirSync(data,{recursive:true,mode:0o700})
const db=new DatabaseSync(join(data,'arena.sqlite'))
db.exec(`
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,handle TEXT UNIQUE COLLATE NOCASE,salt BLOB,verifier BLOB,wins INTEGER DEFAULT 0,matches INTEGER DEFAULT 0,kills INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS logins(digest TEXT PRIMARY KEY,id TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS google_identities(subject TEXT PRIMARY KEY,account_id TEXT UNIQUE NOT NULL REFERENCES accounts(id));
`)
const sql=s=>db.prepare(s)
const id=()=>randomBytes(16).toString('base64url')
const digest=s=>createHash('sha256').update(s).digest('hex')
const derive=promisify(scrypt),kdf=(pass,salt)=>derive(pass,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024})
const sessions=new Map,rooms=new Map,guests=new Map,limits=new Map
const TTL=7*86400000,REJOIN_GRACE_MS=15000
const googleCfg=googleConfig(process.env,base)
const google=googleCfg?createGoogleFlow(googleCfg,await googleProvider(googleCfg)):null
const grant=req=>digest((req.headers.cookie||'').split(/; */).find(k=>k.startsWith(key+'='))?.slice(key.length+1)||'')
const current=req=>sql('SELECT a.id,a.handle,l.expires FROM accounts a JOIN logins l ON a.id=l.id WHERE l.digest=? AND l.expires>?').get(grant(req),Date.now())
function revoke(req){
 const hash=grant(req)
 sql('DELETE FROM logins WHERE digest=?').run(hash)
 for(const user of sessions.values())if(user.grant===hash){leave(user);user.ws?.close(1000);user.ws=null;user.gone=Date.now()}
}
function allow(k,count){
 const time=Date.now()
 if(!limits.has(k)||limits.get(k).until<=time)limits.set(k,{until:time+60000,n:0})
 return ++limits.get(k).n<=count
}
const valid=(req)=>req.headers.host===base.host&&req.headers.origin===base.origin
let busy=0
function sessionCookie(res,value,age){res.appendHeader('Set-Cookie',key+'='+value+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+(secure?'; Secure':''))}
function signIn(req,res,a){
 revoke(req)
 const secret=randomBytes(32).toString('base64url')
 sql('INSERT INTO logins VALUES(?,?,?)').run(digest(secret),a.id,Date.now()+TTL)
 sessionCookie(res,secret,TTL/1000)
}
async function auth(req,res,method,reply){
 const success=a=>reply(200,{available:true,googleAvailable:!!google,account:a?{id:a.id,handle:a.handle}:null})
 if(method==='google/callback'&&req.method==='GET'){
  if(!google)return reply(503,{error:'Google sign-in is not configured.'})
  res.appendHeader('Set-Cookie',google.clearCookie())
  let ok=false
  if(allow('google-callback/'+req.socket.remoteAddress,45)){
   try{
    const subject=await google.finish(new URL(req.url,base).searchParams,req.headers.cookie)
    const account=googleAccount(db,subject,id)
    signIn(req,res,account);ok=true
   }catch{}
  }
  res.writeHead(303,{Location:ok?'/#account-google':'/#account-google-failed'});return res.end()
 }
 if(method==='session'&&req.method==='GET')return success(current(req))
 if(req.method!=='POST'||!valid(req)||req.headers['content-type']?.split(';')[0]!=='application/json')return reply(403,{error:'Request refused.'})
 if(method==='logout'){revoke(req);sessionCookie(res,'',0);return success(null)}
 if(method==='google/start'){
  if(!google)return reply(503,{error:'Google sign-in is not configured.'})
  if(current(req))return reply(409,{error:'Sign out before changing accounts.'})
  if(!allow('google-start/'+req.socket.remoteAddress,30))return reply(429,{error:'Please wait and retry.'})
  try{const flow=google.start();res.appendHeader('Set-Cookie',flow.cookie);return reply(200,{url:flow.url})}catch{return reply(429,{error:'Please wait and retry.'})}
 }
 if(!['register','login'].includes(method))return reply(404,{error:'Unknown action.'})
 const ip=req.socket.remoteAddress
 if(!allow('auth/'+ip,36)||busy>=4)return reply(429,{error:'Please wait and retry.'})
 let body='',params
 try{
  for await(const b of req){body+=b;if(body.length>2048)throw Error()}
  params=JSON.parse(body)
 }catch{return reply(400,{error:'Invalid form.'})}
 const {handle,password}=params??{}
 if(typeof handle!=='string'||!/^[a-z0-9_]{3,20}$/i.test(handle)||typeof password!=='string'||password.length<10||password.length>128)
  return reply(400,{error:'Use 3–20 letters, digits or underscores and a password of 10–128 characters.'})
 if(!allow('user/'+handle.toLowerCase(),10))return reply(429,{error:'Try again in one minute.'})
 busy++
 try{
  let a=sql('SELECT * FROM accounts WHERE handle=?').get(handle)
  const salt=a?.salt??randomBytes(16),verifier=await kdf(password,salt)
  if(method==='register'){
   const uid=id()
   if(!sql('INSERT OR IGNORE INTO accounts(id,handle,salt,verifier) VALUES(?,?,?,?)').run(uid,handle,salt,verifier).changes)
    return reply(409,{error:'Choose another player handle.'})
   a={id:uid,handle}
  }else if(!a||!a.verifier||a.verifier.length!==verifier.length||!timingSafeEqual(a.verifier,verifier))return reply(401,{error:'Check your handle and password.'})
  signIn(req,res,a)
  success(a)
 }finally{busy--}
}
const server=createServer({requestTimeout:15000,headersTimeout:10000,keepAliveTimeout:5000},async(req,res)=>{
 const reply=(code,obj)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(obj))}
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 const path=req.url.split('?')[0]
 // Railway uses this special host for startup health checks. It grants no
 // access to assets, account APIs or WebSocket upgrades.
 if(railway&&req.headers.host==='healthcheck.railway.app'&&path==='/api/health'&&req.method==='GET')
  return reply(200,{ok:true})
 if(req.headers.host!==base.host)return reply(403,{error:'Wrong address.'})
 if(secure)res.setHeader('Strict-Transport-Security','max-age=31536000')
 try{
  if(path.startsWith('/api/auth/'))return await auth(req,res,path.slice(10),reply)
  if(path==='/api/health')return reply(200,{ok:true,rooms:rooms.size})
  if(path==='/api/profile'){
   const a=current(req)
   return reply(200,{profile:a?sql('SELECT handle,wins,kills,matches FROM accounts WHERE id=?').get(a.id):null})
  }
  if((path==='/'||path==='/index.html')&&['GET','HEAD'].includes(req.method)){
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':size})
   if(req.method==='HEAD')return res.end()
   createReadStream(page).on('error',()=>res.destroy()).pipe(res);return
  }
  if(servePublic(req,res,files,path))return
  reply(404,{error:'Unavailable'})
 }catch{if(!res.headersSent)reply(500,{error:'Please retry.'})}
})
const ws=new WebSocketServer({noServer:true,maxPayload:2048,perMessageDeflate:false})
const leaders=()=>sql('SELECT handle name,wins,matches,kills FROM accounts WHERE matches>0 ORDER BY wins DESC,kills DESC LIMIT 10').all()
const send=(peer,msg)=>{if(peer?.readyState===1&&peer.bufferedAmount<65536)peer.send(JSON.stringify(msg))}
const connected=user=>user?.ws?.readyState===1
function availableQuick(room){
 const p=room.s.players[0],user=sessions.get(p?.id)
 return room.quick&&room.s.phase==='waiting'&&room.s.players.length===1&&p.connected&&user?.room===room&&connected(user)
}
function waitingQuick(){
 // Map iteration order preserves the oldest eligible waiting room.
 return [...rooms.values()].find(availableQuick)
}
function recoverQuick(room){
 if(!room||!availableQuick(room))return room
 const matches=[...rooms.values()].filter(availableQuick)
 if(matches.length<2)return room
 // Only single-player, connected, waiting rooms participate. Preserve the
 // older room code and transfer the other waiting player, without touching
 // private rooms, active matches, account credentials or progression.
 const other=matches.find(r=>r!==room)
 const [target,source]=matches.indexOf(room)<matches.indexOf(other)?[room,other]:[other,room]
 const mover=sessions.get(source.s.players[0].id)
 if(!target.join(mover))return room
 leave(mover);mover.room=target
 target.start(target.s.host)
 return target
}
function leave(u){
 const room=u.room
 if(!room)return
 u.room=null;room.leave(u.id)
 if(!room.s.players.some(p=>sessions.get(p.id)?.room===room)){
  rooms.delete(room.s.code)
 }
}
function markConnected(u,on){const p=u.room?.s.players.find(p=>p.id===u.id);if(p)p.connected=on}
function publish(room){
 // Share one encoded UTF-8 buffer across all peers. Maintain text-frame compatibility.
 const body=Buffer.from(JSON.stringify(room.s))
 for(const p of room.s.players){
  const user=sessions.get(p.id)
  if(user?.room===room&&user.ws?.readyState===1&&user.ws.bufferedAmount<98304)user.ws.send(body,{binary:false})
 }
}
function save(s){
 db.exec('BEGIN IMMEDIATE')
 try{
  const update=sql('UPDATE accounts SET wins=wins+?, matches=matches+1,kills=kills+? WHERE id=?')
  for(const p of s.players)update.run(Number(s.winner===p.team),p.kills,p.id)
  db.exec('COMMIT')
 }catch(err){db.exec('ROLLBACK');console.error('Match result could not be saved.')}
}
server.on('upgrade',(req,socket,head)=>{
 if(req.url!=='/arena'||!valid(req)||ws.clients.size>=128||!allow('socket/'+req.socket.remoteAddress,140))return socket.destroy()
 ws.handleUpgrade(req,socket,head,peer=>{
  let u,stamp=Date.now(),messages=0
  const hello=setTimeout(()=>{if(!u)peer.terminate()},8000)
  const fail=message=>send(peer,{type:'error',message})
  peer.on('error',()=>peer.terminate())
  peer.on('close',()=>{
   clearTimeout(hello)
   if(u?.ws===peer){
    u.ws=null;u.gone=Date.now()
    u.room?.controls.delete(u.id);u.room?.held.delete(u.id);markConnected(u,false)
   }
  })
  peer.on('message',(data,binary)=>{
   const now=Date.now()
   if(binary)return peer.close(1003)
   if(now-stamp>=1000){stamp=now;messages=0}
   if(++messages>95)return peer.close(1008)
   let m
   try{m=JSON.parse(data.toString())}catch{return fail('Invalid message.')}
   if(typeof m?.type!=='string')return
   if(!u&&m.type==='hello'){
    let uid,name,token,login
    if(m.account===true){
     login=current(req)
     if(!login){send(peer,{type:'authError'});peer.close();return}
     uid=login.id;name=login.handle
    }else{
     token=typeof m.token==='string'&&guests.get(digest(m.token))?.until>now?m.token:randomBytes(32).toString('hex')
     const hash=digest(token)
     uid=guests.get(hash)?.id||id()
     guests.set(hash,{id:uid,until:now+86400000})
     name='Guest '+uid.slice(0,5)
    }
    let previous=sessions.get(uid)
    if(connected(previous)){send(peer,{type:'authError'});peer.close(1008);return}
    if(previous&&!previous.ws&&now-previous.gone>REJOIN_GRACE_MS){leave(previous);sessions.delete(uid);previous=null}
    // A closing socket can still have queued input before its close event.
    // Clear old transient controls before the replacement takes ownership.
    if(previous?.ws){previous.room?.controls.delete(uid);previous.room?.held.delete(uid)}
    u=previous||{id:uid,name,rtt:0}
    Object.assign(u,{ws:peer,last:now,grant:login?grant(req):null,expires:login?.expires||Infinity})
    sessions.set(uid,u);markConnected(u,true)
    send(peer,{type:'welcome',authenticated:!!login,token,id:uid,leaders:leaders(),rejoined:!!u.room})
    if(u.room){
     const room=recoverQuick(u.room)
     publish(room)
    }
    return
   }
   if(!u||u.ws!==peer)return
   const uid=u.id
   if(u.expires<=now){peer.close();return}
   u.last=now
   if(m.type==='ping'){send(peer,{type:'pong',time:m.time});return}
   if(m.type==='echo'&&u.ping===m.time&&u.ping){u.rtt=Math.min(240,now-u.ping);u.ping=null;return}
   if(m.type==='leave'){leave(u);send(peer,{type:'left',leaders:leaders()});return}
   if(!u.room&&['quick','create','join'].includes(m.type)){
    if(!allow('room/'+uid,24))return fail('Please wait before joining again.')
    let room=m.type==='quick'?waitingQuick():m.type==='join'?rooms.get(String(m.code).toUpperCase()):null
    if(m.type==='join'&&(!room||room.quick))return fail('Check the private room code.')
    if(!room){
     if(rooms.size>=64)return fail('Server is busy.')
     let code;do{code=randomBytes(3).toString('hex').toUpperCase()}while(rooms.has(code))
     room=new Match(code,uid,m.type==='quick',m.mode);rooms.set(code,room)
    }
    if(!room.join(u))return fail('Room is full or playing.')
    u.room=room
    if(room.quick&&room.s.players.length===2)room.start(room.s.host)
    publish(room);return
   }
   if(u.room&&m.type==='ready'){u.room.ready(uid,m.value);publish(u.room);return}
   if(u.room&&m.type==='rematch'){
    if(!u.room.reset(uid))return fail('Only the host can restart.')
    publish(u.room);return
   }
   if(u.room&&['buy','use','drop','wall'].includes(m.type)){
    if(!allow('action/'+uid,180))return fail('Slow down.')
    const reason=u.room.action(uid,m);if(reason)fail(reason);return
   }
   if(m.type==='blur'&&u.room){u.room.controls.delete(uid);u.room.held.delete(uid);return}
   if(m.type==='start'&&u.room&&!u.room.quick){
    if(!u.room.s.players.every(p=>connected(sessions.get(p.id)))||!u.room.start(uid))return fail('Check team size and ready status.')
    publish(u.room)
   }
   if(m.type==='input'&&u.room)u.room.submit(uid,m.input,u.rtt)
  })
 })
})
let frame=0;const measured=[]
setInterval(()=>{
 const began=performance.now();frame++;const now=Date.now()
 for(const [id,u] of sessions){
  if(!u.ws&&now-u.gone>REJOIN_GRACE_MS){leave(u);sessions.delete(id)}
  if(!u.ws)continue
  if(u.expires<now||now-u.last>11500){u.ws.terminate();continue}
  if(frame%50===0){u.ping=now;send(u.ws,{type:'echo',time:now})}
 }
 for(const room of rooms.values()){
  const run=room.s.phase==='playing'
  if(run){
   room.step()
   if(room.s.phase==='finished'&&room.quick)save(room.s)
  }
  // Simulation stays at 25 Hz. Allow two ticks per snapshot in busy BR rooms.
  if(run?(room.s.phase==='finished'||room.s.players.length<=24||room.s.frame%2===0):frame%12===0)publish(room)
 }
 if(process.env.APEX_PROFILE==='1'){
  measured.push(performance.now()-began)
  if(measured.length>=125){
   measured.sort((a,b)=>a-b)
   console.log(JSON.stringify({clients:ws.clients.size,p50:measured[62],p95:measured[118],p99:measured[123],rssMB:process.memoryUsage().rss/1048576}))
   measured.length=0
  }
 }
 if(frame%1500===0){
  sql('DELETE FROM logins WHERE expires<?').run(now)
  for(const [k,v] of limits)if(v.until<=now)limits.delete(k)
  for(const [k,v] of guests)if(v.until<=now)guests.delete(k)
 }
},tick*1000)
server.listen(port,bind,()=>console.log('Apex Fire V9   '+base.origin+'   •   Ctrl+C to stop'))
export {server}
