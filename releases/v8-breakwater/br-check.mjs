// Run with Playwright from the static site root served on localhost:8080.
// Inject a headless match only in the test browser. Freeze bots after jump
// so damage can't interrupt the flight duration and input regression checks.
import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
try{
const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,500))})
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,180))})
const manifest=JSON.parse(readFileSync('manifest.json'))
const src=readFileSync('web-assets/infinity-'+manifest.buildId+'.js','utf8')
const test=src.split('y.createRoot(document.getElementById(`root`))')[0]+ `
const profile=we(),prefs={...bn(),graphicsPreset:'low',controlScheme:'touch',audioMuted:true,autoFire:false}
const target=y.createRoot(document.getElementById("root"))
let eng
function make(mode='br_casual'){
 const conf={...prefs,mode,mapId:mode.startsWith('br_')?'suryagarh':'campus',brSquadMode:'solo',allies:[],playerName:profile.name,characterId:profile.equippedCharacterId,outfitId:profile.equippedOutfitId,primaryWeaponId:profile.equippedWeaponId,barrierSkinId:profile.equippedBarrierSkinId,evoLevel:7,onHudUpdate:h=>window.hud=h,onMatchFinished:()=>{}}
 eng=new tI(null,conf)
 window.game=eng
 window.player=eng.player
 window.refresh=()=>{eng.emitHud(true);target.render(Q.jsx(TW,{hud:window.hud,engineRef:{current:eng},settings:prefs,onUpdateSettings:()=>{},defaultHudLayout:fn,isPaused:false,onTogglePause:()=>{},onReturnLobby:()=>{},onPlayAgain:()=>{},profile}))}
 window.tick=n=>{for(let i=0;i<n;i++){eng.stepTime+=1/60;eng.stepSimulation(1/60,eng.stepTime)}refresh()}
 window.load=()=>{eng.renderer={};brLoadWings(eng,eng.player,brWingState(eng.player));eng.renderer=null}
 window.fly=()=>brToggleWing(eng)
 window.addEventListener('keydown',eng.onKeyDown)
 window.addEventListener('keyup',eng.onKeyUp)
 refresh()
}
window.make=make;make()
`
await p.route('**/infinity-*.js',r=>r.fulfill({contentType:'text/javascript',body:test}))
await p.goto('http://localhost:8080/')
p.setDefaultTimeout(12000)
const ev=fn=>p.evaluate(fn)
await p.waitForFunction(()=>window.player)
console.log('before',await ev(()=>[game.phase,player.dropState,game.config.mode,player.position.toArray()]))
await ev(()=>{fly();if(player.brWing?.mode==='lift')throw Error('plane');tick(250);game.triggerJump();game.stepAi=()=>{};fly();if(player.brWing?.mode==='lift')throw Error('drop');for(let j=0;j<1000&&game.phase!=='active';j++)tick(1);load()})
console.log('landed',await ev(()=>[game.phase,player.dropState,player.position.toArray(),hud.wing]))
await p.waitForSelector('#brFlight')
await p.waitForFunction(()=>window.player.brWing?.model)
await ev(()=>{
 const g=game,p=player,near=g.nearby
 const {x,y,z}=p.position
 for(const [prop,val] of [['vehicleId','jeep'],['knocked',true],['vaultTimer',.3],['isGrounded',false],['alive',false]]){
  const prev=p[prop];p[prop]=val;fly();p[prop]=prev
  if(p.brWing.mode!=='ground')throw Error(prop)
 }
 g.nearby=()=>[{minX:x-2,maxX:x+2,minZ:z-2,maxZ:z+2,minY:y+3,maxY:y+3.3}]
 fly()
 if(player.brWing.mode!=='ground')throw Error('ceiling')
 g.nearby=near
})
console.log('PASS vehicle, knocked, vault, jump, death, ceiling restrictions')
await p.locator('#brFlight').tap()
console.log('pressed',await ev(()=>[player.brWing.mode,game.overlay,game.bannerText]))
await ev(()=>{game.setTouchMove(0,-1);tick(100);if(Math.abs(Math.hypot(player.velocity.x,player.velocity.z)-80)>.01)throw Error('boost speed')})
console.log('air',await ev(()=>[player.brWing.mode,player.brWing.model.visible,player.position.toArray(),hud.wing]))
assert(await ev(()=>player.brWing.mode==='lift'&&player.brWing.model.visible&&!player.isGrounded))
await ev(()=>{game.setTouchMove(0,0);const ammo=player.ammo[player.activeSlot];game.setTouchFire(true);tick(4);game.setTouchFire(false);if(ammo===player.ammo[player.activeSlot])throw Error('fire');game.triggerCrouch();if(player.isCrouching)throw Error('crouch');game.triggerInteract();if(player.vehicleId)throw Error('vehicle')})
await ev(()=>tick(1800))
const height=await ev(()=>player.position.y-game.world.groundHeightAt(player.position.x,player.position.z))
assert(Math.abs(height-55)<.1,'hover altitude '+height)
console.log('PASS 80 m/s flight boost and 55m terrain-relative hover',height)
assert(await ev(()=>player.brWing.mode==='lift'&&player.brWing.model.visible&&!player.isGrounded&&!hud.wing.disabled))
assert.equal(await p.locator('#brFlight').innerText(),'LAND')
await p.locator('#brFlight').tap()
await ev(()=>{for(let i=0;i<240&&!player.isGrounded;i++)tick(1)})
assert(await ev(()=>player.isGrounded&&player.brWing.mode==='ground'&&!hud.wing.disabled))
await p.keyboard.press('t')
assert(await ev(()=>player.brWing.mode==='lift'))
await ev(()=>tick(660))
await p.keyboard.down('w')
await ev(()=>tick(90))
await p.keyboard.up('w')
assert(await ev(()=>Math.abs(Math.hypot(player.velocity.x,player.velocity.z)-55)<.01))
await ev(()=>{player.isAiming=true;game.setTouchMove(0,-1);tick(90)})
assert(await ev(()=>Math.abs(Math.hypot(player.velocity.x,player.velocity.z)-26)<.01))
await ev(()=>{player.isAiming=false;game.setTouchMove(0,0);tick(60)})
console.log('PASS 55 m/s cruise, 26 m/s while aiming')
assert(await ev(()=>player.brWing.mode==='lift'&&!player.isGrounded))
await p.keyboard.press('t')
await ev(()=>{for(let i=0;i<240&&!player.isGrounded;i++)tick(1)})
await p.locator('#brFlight').tap()
assert(await ev(()=>player.brWing.mode==='lift'))
console.log('PASS 30s continuous flight, touch steer/fire, manual landing, immediate relaunch by keyboard and touch')
await ev(()=>{
 const p=player,g=game
 tick(75)
 if(!p.brWing.model.visible)throw Error('relaunch')
 p.knocked=true;p.knockedTimer=14;tick(180)
 if(!p.isGrounded||p.brWing.model.visible)throw Error('knockdown did not land')
 p.knocked=false;g.config.mode='cs_ranked';fly();refresh()
 if(p.brWing.mode!=='ground')throw Error('CS launched')
})
console.log('PASS forced landing on knockdown')
await p.waitForSelector('#brFlight',{state:'detached'})
assert(!await ev(()=>hud.wing))
assert.deepEqual(errors,[])
console.log('CS hidden, no page errors')
}finally{await b.close()}
