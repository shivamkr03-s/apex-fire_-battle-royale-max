import {Match} from './arena.mjs'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {WebSocket} from './vendor/ws/wrapper.mjs'
import {spawn} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const temp=mkdtempSync(join(tmpdir(),'af7-'))
const port=35992,base='http://127.0.0.1:'+port
const server=spawn(process.execPath,['start.mjs'],{cwd:import.meta.dirname,env:{...process.env,PORT:port,APEX_ORIGIN:base,APEX_DATA:temp,APEX_PROFILE:'1'},stdio:['ignore','pipe','inherit']})
const cmd=(seq,yaw,fire=false)=>({seq,forward:0,side:0,pitch:0,yaw,fire,aim:true,slot:0})
const timer=setTimeout(()=>{server.kill();process.exitCode=1;console.error('Server test timeout')},90000)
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

 server.stdout.on('data',piece=>process.stdout.write(piece))
 for(const [mode,n] of [['cs',8],['solo',50]]) {
  const host=await player();host.post('create',{mode});await until(()=>host.s)
  const all=[host,...await Promise.all(Array.from({length:n-1},()=>player()))]
  for(const p of all.slice(1))p.post('join',{code:host.s.code})
  await until(()=>all.every(p=>p.s?.players.length===n))
  for(const p of all.slice(1))p.post('ready',{value:true})
  await until(()=>host.s.players.every(p=>p.ready))
  host.post('start'); await until(()=>all.every(p=>p.s.phase==='playing'))
  if(mode==='cs'){
   for(const p of all)p.post('buy',{item:'rifle'})
   await until(()=>all.every(p=>p.s.players.every(q=>q.rifle&&q.cash===300)))
  }
  await until(()=>all.every(p=>!p.s.countdown),23000)
  if(mode==='solo')for(const p of all)p.post('drop')
  for(let i=1;i<=(n===50?245:40);i++){
   all.forEach((p,j)=>p.post('input',{input:{seq:i,forward:n===50?.85:0,side:0,pitch:0,yaw:n===50?j*.42:Math.PI,fire:n===8&&j%2===0,slot:n===8?0:1}}))
   await new Promise(r=>setTimeout(r,40))
  }
  console.log(mode,n,Math.min(...all.map(p=>p.s.frame)),Math.max(...all.map(p=>p.s.frame)),host.s.score)
  assert(all.every(p=>p.s.players.length===n&&p.s.players.every(q=>!q.air)))
  for(const p of all){p.post('leave');p.ws.close()}
 }
 console.log('8 CS clients and 50 BR clients passed')
}finally{
 clearTimeout(timer)
 for(const peer of peers)peer.terminate()
 if(server.exitCode===null){server.kill();await once(server,'exit')}
 rmSync(temp,{recursive:true,force:true})
}
