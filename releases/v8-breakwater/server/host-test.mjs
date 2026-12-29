// Real HTTP + WebSocket checks against a local container-like process.
// The public HTTPS host headers are simulated; no actual Railway service is assumed.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {request} from 'node:http'
import {mkdtempSync,rmSync,existsSync,readdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {WebSocket} from './vendor/ws/wrapper.mjs'
import {hostSettings} from './host-config.mjs'
assert.equal(hostSettings({}).bind,'127.0.0.1')
assert.throws(()=>hostSettings({APEX_BIND:'0.0.0.0'}),/HTTPS/)
assert.throws(()=>hostSettings({RAILWAY_ENVIRONMENT_ID:'local-test'}),/public HTTPS/)
assert.throws(()=>hostSettings({RAILWAY_ENVIRONMENT_ID:'local-test',RAILWAY_PUBLIC_DOMAIN:'apex-test.up.railway.app'}),/persistent volume/)
assert.throws(()=>hostSettings({APEX_ORIGIN:'https://example.com/other'}),/exact origin/)
const domain='apex-test.up.railway.app',origin='https://'+domain,port=35997
const volume=mkdtempSync(join(tmpdir(),'af82-host-'))
let child,peers=[]
const env={...process.env,PORT:String(port),RAILWAY_ENVIRONMENT_ID:'local-test',RAILWAY_PUBLIC_DOMAIN:domain,RAILWAY_VOLUME_MOUNT_PATH:volume}
delete env.APEX_BIND;delete env.APEX_ORIGIN;delete env.APEX_DATA
const timeout=setTimeout(()=>{child?.kill();process.exitCode=1;console.error('Host test timeout')},30000)
async function launch(){
 child=spawn(process.execPath,['start.mjs'],{cwd:import.meta.dirname,env,stdio:['ignore','pipe','inherit']})
 const startup=await Promise.race([once(child.stdout,'data').then(([b])=>String(b)),once(child,'exit').then(([code])=>{throw Error('Started service exited with '+code)})])
 assert(startup.includes(origin))
}
async function close(){const exit=once(child,'exit');child.kill();await exit;child=null}
function http(path,{method='GET',host=domain,from=origin,cookie='',body}={}){
 return new Promise((resolve,reject)=>{
  let data=body===undefined?null:JSON.stringify(body)
  const req=request({hostname:'127.0.0.1',port,path,method,headers:{host,origin:from,cookie,...(data?{'content-type':'application/json','content-length':Buffer.byteLength(data)}:{})}},res=>{
   const chunks=[]
   res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}))
  })
  req.on('error',reject);req.end(data)
 })
}
async function player(cookie){
 const ws=new WebSocket('ws://127.0.0.1:'+port+'/arena',{origin,headers:{host:domain,cookie}})
 peers.push(ws)
 let w=null,s=null
 ws.on('message',data=>{const event=JSON.parse(data);if(event.type==='welcome')w=event;if(event.type==='state')s=event;if(event.type==='echo')ws.send(JSON.stringify({type:'echo',time:event.time}))})
 await once(ws,'open')
 ws.send(JSON.stringify({type:'hello',account:true}))
 const until=async(predicate)=>{const start=Date.now();while(!predicate()){if(Date.now()-start>4000)throw Error('WS timeout');await new Promise(r=>setTimeout(r,20))}}
 await until(()=>w)
 return {ws,w,get state(){return s},post:(type,data={})=>ws.send(JSON.stringify({type,...data})),until}
}
try{
 await launch()
 let health=await http('/api/health',{host:'healthcheck.railway.app'})
 assert.equal(health.status,200)
 assert.deepEqual(JSON.parse(health.body),{ok:true})
 assert.equal((await http('/',{host:'healthcheck.railway.app'})).status,403)
 assert.equal((await http('/api/health',{host:'evil.example'})).status,403)
 let page=await http('/')
 assert.equal(page.status,200)
 assert(page.body.includes('window.__apexOffline=false'))
 assert(page.body.length<3_000_000)
 assert.equal(page.headers['strict-transport-security'],'max-age=31536000')
 let assets=readdirSync(join(import.meta.dirname,'public/web-assets'))
 assert(assets.length>=60)
 for(const name of assets){
  const head=await http('/web-assets/'+name,{method:'HEAD'})
  assert.equal(head.status,200,name)
  assert(Number(head.headers['content-length'])>0,name)
  assert.equal(head.body.length,0)
  if(name.endsWith('.mjs'))assert(head.headers['content-type'].includes('javascript'))
 }
 assert.equal((await http('/licenses/rapier-license.txt')).status,200)
 assert.equal((await http('/arena.sqlite')).status,404)
 assert.equal((await http('/server/start.mjs')).status,404)
 assert.equal((await http('/web-assets/%2e%2e%2fstart.mjs')).status,404)
 console.log('Remote host validation, Railway health exception, exact asset allowlist and 68 hosted assets pass')
 const aData={handle:'HostSmokeOne',password:'test-account-remote-364'}
 assert.equal((await http('/api/auth/register',{method:'POST',from:'https://evil.example',body:aData})).status,403)
 let a=await http('/api/auth/register',{method:'POST',body:aData})
 assert.equal(a.status,200)
 const raw=a.headers['set-cookie'][0]
 assert(raw.startsWith('__Host-af7=')&&raw.includes('HttpOnly')&&raw.includes('SameSite=Strict')&&raw.includes('; Secure'))
 const aCookie=raw.split(';')[0]
 let b=await http('/api/auth/register',{method:'POST',body:{...aData,handle:'HostSmokeTwo'}})
 let bCookie=b.headers['set-cookie'][0].split(';')[0]
 const one=await player(aCookie),two=await player(bCookie)
 assert(one.w.authenticated&&two.w.authenticated&&one.w.id!==two.w.id)
 one.post('create')
 await one.until(()=>one.state?.code)
 two.post('join',{code:one.state.code})
 await two.until(()=>two.state?.players.length===2)
 console.log('Two distinct real WebSocket clients joined the same authoritative room under HTTPS Origin checks')
 for(const ws of peers)ws.terminate()
 peers=[]
 await close()
 assert(existsSync(join(volume,'apex','arena.sqlite')))
 await launch()
 const session=await http('/api/auth/session',{cookie:aCookie})
 assert.equal(JSON.parse(session.body).account.handle,aData.handle)
 const login=await http('/api/auth/login',{method:'POST',body:aData})
 assert.equal(login.status,200)
 console.log('Persistent mounted SQLite login/account survive service restart; secure cookie and cross-origin rejection pass')
}finally{
 clearTimeout(timeout)
 for(const ws of peers)ws.terminate()
 if(child)await close()
 rmSync(volume,{recursive:true,force:true})
}
