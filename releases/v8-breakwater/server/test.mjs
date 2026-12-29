import {Match} from './arena.mjs'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {WebSocket} from './vendor/ws/wrapper.mjs'
import {spawn} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const temp=mkdtempSync(join(tmpdir(),'af7-'))
const port=35991,base='http://127.0.0.1:'+port
const server=spawn(process.execPath,['start.mjs'],{cwd:import.meta.dirname,env:{...process.env,PORT:port,APEX_ORIGIN:base,APEX_DATA:temp},stdio:['ignore','pipe','inherit']})
const cmd=(seq,yaw,fire=false)=>({seq,forward:0,side:0,pitch:0,yaw,fire,aim:true,slot:0})
const timer=setTimeout(()=>{server.kill();process.exitCode=1;console.error('Server test timeout')},23000)
const peers=[]
try{
 await once(server.stdout,'data')
 async function auth(method,body,cookie=''){
  const r=await fetch(base+'/api/auth/'+method,{method:body?'POST':'GET',headers:{origin:base,'content-type':'application/json',cookie},body:body?JSON.stringify(body):undefined})
  return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}
 }
 const account={handle:'V7TestPlayer',password:'local-only-example-364'}
 let me=await auth('register',account)
 assert.equal(me.status,200)
 assert.equal((await auth('session',null,me.cookie)).body.account.handle,account.handle)
 assert.equal((await auth('register',account)).status,409)
 assert.equal((await auth('login',{...account,password:'wrong-pass-test'})).status,401)
 await auth('logout',{},me.cookie)
 assert.equal((await auth('session',null,me.cookie)).body.account,null)
 me=await auth('login',account)
 assert.equal(me.status,200)
 console.log('Registration, duplicate, wrong password, sign-in, session and logout passed')
 async function player(cookie='',token=null){
  const ws=new WebSocket('ws://127.0.0.1:'+port+'/arena',{origin:base,headers:{cookie}})
  const obj={ws,post:(type,more={})=>ws.send(JSON.stringify({type,...more}))}
  peers.push(ws)
  ws.on('message',buf=>{
   const x=JSON.parse(buf)
   if(x.type==='state')obj.s=x
   if(x.type==='welcome')obj.w=x
   if(x.type==='echo')obj.post('echo',{time:x.time})
   if(x.type==='left')obj.s=null
   if(x.type==='error')obj.error=x.message
  })
  await once(ws,'open')
  obj.post('hello',{account:!!cookie,token})
  await until(()=>obj.w)
  return obj
 }
 async function until(test,ms=6000){
  const start=Date.now()
  while(!test()){
   if(Date.now()-start>ms)throw Error('Timed out '+test)
   await new Promise(resolve=>setTimeout(resolve,20))
  }
 }
 const a=await player(me.cookie)
 const b=await player((await auth('register',{...account,handle:'V7TestPlayer2'})).cookie)
 assert(a.w.authenticated&&b.w.authenticated&&a.w.id!==b.w.id)
 a.post('create');await until(()=>a.s)
 const code=a.s.code
 b.post('join',{code});await until(()=>a.s.players.length===2&&b.s)
 b.post('start');await until(()=>b.error)
 assert.equal(a.s.phase,'waiting')
 b.post('ready',{value:true});await until(()=>a.s.players.every(p=>p.ready))
 a.post('start');await until(()=>a.s.phase==='playing'&&!a.s.countdown)
 a.post('input',{input:{...cmd(1,Math.PI,true),damage:9999,hp:500}})
 await until(()=>b.s.players[0].shots>=1)
 assert(b.s.players[1].hp>0&&b.s.players[1].hp<200)
 const prev=b.s.players[1].hp
 console.log('Two independent accounts joined, host start and server damage passed',prev)
 a.ws.close();await once(a.ws,'close')
 const ar=await player(me.cookie)
 assert.equal(ar.w.rejoined,true)
 await until(()=>ar.s?.code===code)
 assert.equal(ar.s.players[0].id,a.w.id)
 ar.post('leave');b.post('leave')
 await until(()=>!ar.s&&!b.s)
 const all=await Promise.all(Array.from({length:9},()=>player()))
 const [first,...rest]=all
 first.post('create');await until(()=>first.s)
 for(const u of rest.slice(0,7))u.post('join',{code:first.s.code})
 await until(()=>first.s.players.length===8)
 rest[7].post('join',{code:first.s.code})
 await until(()=>rest[7].error)
 for(const u of rest.slice(0,7))u.post('ready',{value:true})
 await until(()=>first.s.players.every(p=>p.ready))
 first.post('start');await until(()=>all.slice(0,8).every(u=>u.s?.phase==='playing'))
 assert.equal(first.s.players.filter(p=>p.team==='Amber').length,4)
 console.log('Resume, eight WebSocket clients, host-only start, even 4v4 and full-room refusal passed')
 ar.post('quick');b.post('quick')
 await until(()=>ar.s?.phase==='playing'&&b.s?.code===ar.s.code)
 console.log('Quick duel passed')
 const match=new Match('TEST','A')
 for(const id of ['A','B']){match.join({id,name:id});match.ready(id,true)}
 match.start('A');match.s.countdown=0
 for(const p of match.s.players)p.hp=1
 assert(match.submit('A',cmd(1,Math.PI,true)))
 assert(!match.submit('A',cmd(1,0)))
 assert(!match.submit('A',cmd(0,0)))
 assert(match.submit('B',cmd(1,0,true)))
 match.step()
 assert.equal(match.s.round,2)
 assert.deepEqual(match.s.score,{Amber:0,Cyan:0})
 match.s.countdown=0
 const [h,k]=match.s.players
 h.x=k.x=-8
 match.submit('A',cmd(2,0,true));match.step()
 assert.equal(k.hp,200)
 assert.equal(h.ammo[0],29)
 match.submit('A',cmd(3,0,true));match.step()
 assert.equal(h.ammo[0],29)
 h.x=k.x=-4
 for(let i=4;i<320&&match.s.phase==='playing';i++){
   match.submit('A',cmd(i,match.s.players[0].z>0?Math.PI:0,true));match.step()
 }
 assert.equal(match.s.winner,'Amber')
 console.log('Reciprocal kills, draws, shot spacing, blocked hits, stale inputs and round result passed')
}finally{
 clearTimeout(timer)
 for(const peer of peers)peer.terminate()
 if(server.exitCode===null){server.kill();await once(server,'exit')}
 rmSync(temp,{recursive:true,force:true})
}
