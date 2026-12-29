import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const port=35981,base='http://127.0.0.1:'+port
const temp=mkdtempSync(join(tmpdir(),'apex-rift-host-'))
const srv=spawn(process.execPath,['server/start.mjs'],{cwd:import.meta.dirname,env:{...process.env,PORT:String(port),APEX_ORIGIN:base,APEX_DATA:temp},stdio:['ignore','pipe','inherit']})
try{
 await Promise.race([once(srv.stdout,'data'),once(srv,'exit').then(()=>{throw Error('server exited')})])
 const paths=['monster-rift.html','web-assets/monster-rift.mjs','web-assets/phantom-studio-07c3fe85b3ed8e65.glb','web-assets/fort-stone-diff-a0850353c69b7868.jpg','web-assets/fort-stone-normal-eef2387b3956c2d1.jpg','web-assets/fort-stone-rough-f4dd3817ad144142.jpg','web-assets/ph-rock-face-lod-2a3bc71889a831a9.glb']
 for(const path of paths){
  const r=await fetch(base+'/'+path);assert.equal(r.status,200,path);assert.deepEqual(Buffer.from(await r.arrayBuffer()),readFileSync(join(import.meta.dirname,path)),path)
 }
 assert.equal((await fetch(base+'/rift-rules.mjs')).status,404)
 const home=await (await fetch(base+'/')).text();assert(home.includes('Monster Rift • Solo PvE')&&home.includes('/monster-rift.html'))
 console.log('Actual local online host: new route, all seven exact same-origin runtime files, title/ lobby entry and source-file isolation pass')
}finally{const exit=once(srv,'exit');srv.kill();await exit;rmSync(temp,{recursive:true,force:true})}
