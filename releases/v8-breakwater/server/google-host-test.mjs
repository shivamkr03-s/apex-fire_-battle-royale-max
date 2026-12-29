import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {request} from 'node:http'
const port=35998,origin='https://example.apex-game.test',host=new URL(origin).host
const data=mkdtempSync(join(tmpdir(),'apex-google-host-'))
const run=async(configured)=>{
 const env={...process.env,PORT:String(port),APEX_ORIGIN:origin,APEX_DATA:data,APEX_BIND:'127.0.0.1'}
 delete env.RAILWAY_ENVIRONMENT_ID;delete env.RAILWAY_PUBLIC_DOMAIN;delete env.APEX_GOOGLE_CLIENT_ID;delete env.APEX_GOOGLE_CLIENT_SECRET;delete env.APEX_GOOGLE_REDIRECT_URI
 if(configured)Object.assign(env,{APEX_GOOGLE_CLIENT_ID:'test-only.apps.googleusercontent.com',APEX_GOOGLE_CLIENT_SECRET:'test-only-no-real-key'})
 const p=spawn(process.execPath,['start.mjs'],{cwd:import.meta.dirname,env,stdio:['ignore','pipe','inherit']})
 try{
  await Promise.race([once(p.stdout,'data'),once(p,'exit').then(()=>{throw Error('Host failed to start')})])
  function http(path,{method='GET',from=origin,cookie='',body}={}){
   return new Promise((resolve,reject)=>{
    const payload=body===undefined?null:JSON.stringify(body)
    const req=request({hostname:'127.0.0.1',port,path,method,headers:{host,origin:from,cookie,...(payload?{'content-type':'application/json','content-length':Buffer.byteLength(payload)}:{})}},res=>{
     const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>{const text=Buffer.concat(chunks).toString();resolve({status:res.statusCode,headers:res.headers,body:text?JSON.parse(text):null})})
    });req.on('error',reject);req.end(payload)
   })
  }
  const session=await http('/api/auth/session');assert.equal(session.body.googleAvailable,configured)
  const cross=await http('/api/auth/google/start',{method:'POST',from:'https://wrong.example',body:{}});assert.equal(cross.status,403)
  const start=await http('/api/auth/google/start',{method:'POST',body:{}})
  if(!configured){assert.equal(start.status,503);return}
  assert.equal(start.status,200)
  const url=new URL(start.body.url);assert.equal(url.origin,'https://accounts.google.com');assert.equal(url.searchParams.get('scope'),'openid')
  const cookie=start.headers['set-cookie'][0];assert.match(cookie,/Secure; SameSite=Lax/)
  const callback=await http('/api/auth/google/callback?state='+url.searchParams.get('state')+'&code=do-not-exchange-without-cookie')
  assert.equal(callback.status,303);assert.equal(callback.headers.location,'/#account-google-failed');assert.match(callback.headers['set-cookie'][0],/Max-Age=0/)
  assert.equal((await http('/api/auth/session')).body.account,null)
 }finally{const exit=once(p,'exit');p.kill();await exit}
}
try{await run(false);await run(true);console.log('Actual local HTTPS-host API: disabled/ready option, fixed-origin start, Google URL, cookie, cross-origin rejection, forged callback failure pass (no external Google token exchange).')}
finally{rmSync(data,{recursive:true,force:true})}
