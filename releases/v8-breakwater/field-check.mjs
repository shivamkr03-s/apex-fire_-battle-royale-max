// Run like br-check.mjs with the static release on localhost:8080.
import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
const b=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
const p=await b.newPage({viewport:{width:800,height:410},hasTouch:true,isMobile:true})
const errors=[]; p.on('pageerror',e=>errors.push(String(e)))
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,140))})
const src=readFileSync('web-assets/infinity-'+JSON.parse(readFileSync('manifest.json')).buildId+'.js','utf8')
let test=src.replace('_.useState(e?`lobby`:`title`)','_.useState("playing")').replace('_.useState(bn)','_.useState(()=>({...bn(),graphicsPreset:"low",audioMuted:false,controlScheme:"touch"}))').replace('_.useState(ot)','_.useState(()=>({mode:"cs_ranked",map:"meridian_court"}))').replace('this.emitHud(!0),this.loop())}})()}flightRatio','this.emitHud(!0),window.sound=pM,window.game=this)}})()}flightRatio')
await p.route('**/infinity-*.js',r=>r.fulfill({contentType:'text/javascript',body:test}))
p.setDefaultTimeout(105000)
await p.goto('http://localhost:8080/',{waitUntil:'domcontentloaded'})
await p.waitForFunction(()=>window.game)
await p.evaluate(()=>{sound.muted=false;sound.ensureContext(true);sound.syncAmbience()})
await p.waitForFunction(()=>window.sound.fieldBank&&sound.ctx.state==='running')
console.log(await p.evaluate(()=>{
 const m=sound
 const reports=[]
 const play=AudioBufferSourceNode.prototype.start
 AudioBufferSourceNode.prototype.start=function(...args){reports.push([m.fieldBank.indexOf(this.buffer),this.playbackRate.value]);return play.apply(this,args)}
 for(const w of ['pistol','rifle','shotgun','smg','marksman','sniper'])m.playGunshot(w)
 if(reports.map(r=>r[0]).join()!=='0,1,2,1,1,2')throw Error('wrong gun samples')
 m.playReload()
 if(reports.length!==11)throw Error('reload')
 m.muted=true;m.playGunshot('pistol');m.muted=false
 if(reports.length!==11)throw Error('mute')
 AudioBufferSourceNode.prototype.start=play
 return [m.fieldBank.map(b=>b.duration),reports]
}))

console.log(await p.evaluate(()=>{const g=game,p=g.player;window.ticks=n=>{for(let i=0;i<n;i++){g.stepTime+=1/60;g.stepSimulation(1/60,g.stepTime);g.updateCamera(.016)}g.emitHud(true)};g.stepAi=()=>{};g.skipBuyPhase();ticks(20);g.keys.add('MouseLeft');ticks(1);g.renderer.render(g.scene,g.camera);return [g.phase,g.config.mode,g.fireBounce?.intensity,g.camera.position.toArray(),p.position.toArray()]}))
if(process.env.CAPTURE)await p.screenshot({path:'court.jpg',quality:90})
console.log(await p.evaluate(()=>{const g=game,p=g.player;g.keys.clear();const actor=g.combatants.find(c=>c.team!==p.team);g.applyDamage(p,actor,10,false,'test',actor.position);g.toggleAim();ticks(5);const a=g.camera.fov;g.toggleAim();g.shoulder=-1;ticks(20);return [actor.flinchAt,a,g.camera.fov,g.fieldView,g.fireBounce.intensity,g.dustPack?.cursor]}))
console.log(await p.evaluate(()=>{
const g=game,p=g.player,results=[]
for(const throttle of [0,.36,.7,1,0]){
 let steps=0,prev=p.lastFoot
 g.setTouchMove(0,-throttle)
 for(let j=0;j<60;j++){
  ticks(1)
  if(p.lastFoot!==prev){prev=p.lastFoot;steps++}
 }
 results.push([p.rig.human9.speed,steps,p.rig.stride])
}
if(results[0][1]!==0||results[1][1]<1||results[3][1]<=results[1][1]||results[4][0]>.05)throw Error('cadence')
return results
}))
if(errors.length)throw Error(errors.join(' '))
}finally{await b.close()}
