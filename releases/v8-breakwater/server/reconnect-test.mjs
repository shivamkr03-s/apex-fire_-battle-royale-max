// Real guest WebSocket integration test. This temporary server fixture copies
// exactly the server implementation and its vendored ws dependency; a tiny
// local client page avoids requiring the generated 45 MB offline game build.
// No production account, credential or database is used.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {mkdtempSync,rmSync,mkdirSync,cpSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {WebSocket} from './vendor/ws/wrapper.mjs'
const temp=mkdtempSync(join(tmpdir(),'af8-reconnect-'))
const dir=join(temp,'server'),port=35993,base='http://127.0.0.1:'+port
mkdirSync(join(dir,'public'),{recursive:true})
for(const f of ['start.mjs','arena.mjs','rules.mjs','field.mjs','fleet-collision9.mjs','br-balance87.mjs','google-auth.mjs','host-config.mjs','public-files.mjs','vendor'])cpSync(join(import.meta.dirname,f),join(dir,f),{recursive:true})
writeFileSync(join(dir,'public/index.html'),'<!doctype html><title>Server test fixture</title>')
const server=spawn(process.execPath,['start.mjs'],{cwd:dir,env:{...process.env,PORT:String(port),APEX_ORIGIN:base,APEX_DATA:join(temp,'data')},stdio:['ignore','pipe','inherit']})
const peers=[]
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const timeout=setTimeout(()=>{server.kill();for(const p of peers)p.terminate();process.exitCode=1;console.error('Reconnect test timed out')},39000)
async function until(check,label,ms=6500){
 const end=Date.now()+ms
 while(!await check()){
  assert(Date.now()<end,label)
  await pause(40)
 }
}
async function peer(token,expectWelcome=true){
 const ws=new WebSocket('ws://127.0.0.1:'+port+'/arena',{origin:base})
 const p={ws,send:(type,more={})=>ws.send(JSON.stringify({type,...more}))}
 peers.push(ws)
 ws.on('message',b=>{
  const m=JSON.parse(b)
  if(m.type==='welcome')p.welcome=m
  if(m.type==='state')p.state=m
  if(m.type==='authError')p.refused=true
  if(m.type==='pong')p.pong=m.time
  if(m.type==='left')p.state=null
  if(m.type==='echo')p.send('echo',{time:m.time})
 })
 await once(ws,'open');p.send('hello',{account:false,token})
 await until(()=>expectWelcome?p.welcome:p.refused,'hello response')
 return p
}
async function close(p){
 if(p.ws.readyState===WebSocket.CLOSED)return
 const closed=once(p.ws,'close');p.ws.close();await closed
}
const count=async()=>(await (await fetch(base+'/api/health')).json()).rooms
try{
 await once(server.stdout,'data')
 const a=await peer()
 a.send('quick')
 await until(()=>a.state?.phase==='waiting','first quick queue')
 const firstCode=a.state.code,id=a.welcome.id,token=a.welcome.token
 await close(a)
 await pause(120)
 const b=await peer()
 b.send('quick')
 await until(()=>b.state?.phase==='waiting','other player must not match disconnected host')
 assert.notEqual(b.state.code,firstCode)
 assert.equal(await count(),2)
 const resume=await peer(token)
 assert.equal(resume.welcome.rejoined,true)
 assert.equal(resume.welcome.id,id)
 await until(()=>resume.state?.phase==='playing'&&b.state?.phase==='playing'&&resume.state.code===b.state.code,'waiting queues failed to merge')
 assert.equal(resume.state.code,firstCode)
 assert.equal(resume.state.players.length,2)
 assert(resume.state.players.every(p=>p.connected))
 assert.equal(await count(),1)
 console.log('Disconnected waiting quick host reconnects; independent queue safely merges into original room')
 const duplicate=await peer(token,false)
 assert(duplicate.refused)
 resume.send('ping',{time:77})
 await until(()=>resume.pong===77,'existing socket lost after duplicate guest token attempt')
 console.log('Duplicate token refused, original live connection retained')
 await close(resume)
 await until(()=>b.state?.players.find(p=>p.id===id)?.connected===false,'match disconnect not published')
 const again=await peer(token)
 assert.equal(again.welcome.rejoined,true)
 await until(()=>again.state?.code===firstCode&&b.state?.players.find(p=>p.id===id)?.connected,'active room reconnect failed')
 assert.equal(again.state.players.length,2)
 console.log('Active room reconnect restores original player and match identity')
 again.send('leave');b.send('leave')
 await until(async()=>await count()===0,'explicit leave leaked room')
 await close(again);await close(b)
 const expired=await peer()
 expired.send('quick')
 await until(()=>expired.state?.phase==='waiting','expiry queue missing')
 const abandonedCode=expired.state.code
 await close(expired)
 await until(async()=>await count()===0,'abandoned room not cleaned after grace period',18000)
 const late=await peer(expired.welcome.token)
 assert.equal(late.welcome.id,expired.welcome.id)
 assert.equal(late.welcome.rejoined,false)
 late.send('quick')
 await until(()=>late.state?.phase==='waiting','late fresh queue missing')
 assert.notEqual(late.state.code,abandonedCode)
 late.send('leave')
 await until(async()=>await count()===0,'late queue leaked')
 console.log('15-second grace expiry frees abandoned room; late guest keeps identity but gets a fresh queue')
}finally{
 clearTimeout(timeout)
 for(const p of peers)p.terminate()
 if(server.exitCode===null){server.kill();await once(server,'exit')}
 rmSync(temp,{recursive:true,force:true})
}
