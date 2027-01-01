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
const profile=we(),prefs={...bn(),graphicsPreset:'low',controlScheme:'touch',vehicleControlMode:'split',audioMuted:true,autoFire:false}
const target=y.createRoot(document.getElementById("root"))
let eng
function make(mode='br_casual'){
 const conf={...prefs,mode,mapId:mode.startsWith('br_')?'suryagarh':'campus',brSquadMode:'solo',allies:[],playerName:profile.name,characterId:profile.equippedCharacterId,outfitId:profile.equippedOutfitId,primaryWeaponId:profile.equippedWeaponId,barrierSkinId:profile.equippedBarrierSkinId,evoLevel:7,onHudUpdate:h=>window.hud=h,onMatchFinished:()=>{}}
 eng=new tI(null,conf)
 window.game=eng
 window.player=eng.player
 const ref={current:eng};window.refresh=()=>{eng.emitHud(true);target.render(Q.jsx(TW,{hud:window.hud,engineRef:ref,settings:prefs,onUpdateSettings:()=>{},defaultHudLayout:fn,isPaused:false,onTogglePause:()=>{},onReturnLobby:()=>{},onPlayAgain:()=>{},profile}))}
 window.tick=n=>{for(let i=0;i<n;i++){eng.stepTime+=1/60;eng.stepSimulation(1/60,eng.stepTime);if(i%3===0)eng.updateCamera(.05)}refresh()}
 window.load=()=>{eng.renderer={};brLoadWings(eng,eng.player,brWingState(eng.player));eng.renderer=null}
 window.fly=()=>brToggleWing(eng)
 window.addEventListener('keydown',eng.onKeyDown)
 window.addEventListener('keyup',eng.onKeyUp)
 refresh()
}
window.testHorse=trailMount;window.testSite=brLandingSite;window.make=make;make()
`
await p.route('**/infinity-*.js',r=>r.fulfill({contentType:'text/javascript',body:test}))
await p.goto('http://localhost:8080/')
p.setDefaultTimeout(12000)
const ev=fn=>p.evaluate(fn)
await p.waitForFunction(()=>window.player)
async function altitude(){
 const dn=p.locator('#flight-down')
 console.log('height keys',await p.locator('[id^=flight-]').count())
 const box=await dn.boundingBox({timeout:2200})
 const touch=await p.context().newCDPSession(p)
 console.log('descend pad',box)
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2,id:7}]})
 await ev(()=>tick(47))
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 await touch.detach()
 await ev(()=>tick(115))
 console.log('height',await ev(()=>[hud.wing.alt,player.brWing.height,player.brWing.axis]))
 assert(await ev(()=>hud.wing.alt<40&&hud.wing.alt>25&&Math.abs(hud.wing.alt-player.brWing.height)<1))
 await p.keyboard.down('Space')
 await ev(()=>tick(70))
 await p.keyboard.up('Space')
 await ev(()=>tick(130))
 assert(await ev(()=>hud.wing.alt===55))
}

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
await ev(()=>{
 game.container=document.body;game.trailMount=window.testHorse(game)
})
await p.waitForFunction(()=>{game.trailMount.tick(1/60);return game.world.vehicles.some(v=>v.type==='horse')},null,{timeout:30000})
for(const type of ['moto','jeep','horse']){
 const launch=await p.evaluate(type=>{
  const v=game.world.vehicles.find(v=>v.type===type),pos=player.position
  if(!v)throw Error('No '+type)
  window.ride=v
  let found=false
  for(let i=0;i<60;i++){
   const x=pos.x+6+i,z=pos.z+3,y=game.world.groundHeightAt(x,z)
   if(!window.testSite(game,v,x,z))continue
   v.position.set(x,y,z);v.group.position.copy(v.position);pos.set(x+1,y,z);v.yaw=0
   found=true;break
  }
  if(!found)throw Error('no test site')
  game.triggerInteract();tick(2)
  return [player.vehicleId,v.id,hud.wing]
 },type)
 console.log('mounted',type,launch)
 assert.equal(launch[0],launch[1])
 await p.locator('#brFlight').tap()
 await ev(()=>tick(230))
 const air=await ev(()=>[player.brWing.mode,player.brWing.model.parent===ride.group,ride.position.y-game.world.groundHeightAt(ride.position.x,ride.position.z),player.rig.root.visible,ride.position.distanceTo(player.position)])
 console.log('air',type,air)
 assert(air[0]==='lift'&&air[1]&&air[2]>54&&air[4]<.001&&(type==='jeep'||air[3]))
 await altitude()
 const throttle=p.getByRole('button',{name:'Accelerate'})
 const box=await throttle.boundingBox()
 const touch=await p.context().newCDPSession(p)
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2,id:3}]})
 await ev(()=>tick(95))
 assert(await ev(()=>ride.speed>150&&ride.position.distanceTo(player.position)<.001))
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 await touch.detach()
 await ev(()=>{tick(75);if(!testSite(game,ride,ride.position.x,ride.position.z)){game.setTouchMove(0,-.2);for(let i=0;i<360;i++){tick(1);if(testSite(game,ride,ride.position.x,ride.position.z))break}game.setTouchMove(0,0)}})
 await p.keyboard.press('t')
 await ev(()=>tick(225))
 console.log('touchdown',await ev(()=>[player.brWing.mode,game.bannerText,ride.speed,player.vehicleId]))
 assert(await ev(()=>player.brWing.mode==='ground'&&player.vehicleId===ride.id&&!ride.wingAir&&Math.abs(ride.position.y-game.world.groundHeightAt(ride.position.x,ride.position.z))<.01))
 await ev(()=>{game.setTouchMove(0,-1);tick(6);game.setTouchMove(0,0);game.triggerInteract();tick(2)})
 console.log('exit',await ev(()=>[player.vehicleId,ride.driverId,player.rig.root.visible,game.bannerText]))
 assert(await ev(()=>!player.vehicleId&&!ride.driverId&&player.rig.root.visible))
 console.log('PASS',type,'fly, throttle, land, drive and exit')
}

await p.locator('#brFlight').tap()
console.log('pressed',await ev(()=>[player.brWing.mode,game.overlay,game.bannerText]))
await ev(()=>{game.setTouchMove(0,-1);tick(100);if(Math.abs(Math.hypot(player.velocity.x,player.velocity.z)-160)>.01)throw Error('boost speed')})
console.log('air',await ev(()=>[player.brWing.mode,player.brWing.model.visible,player.position.toArray(),hud.wing]))
assert(await ev(()=>player.brWing.mode==='lift'&&player.brWing.model.visible&&!player.isGrounded))
await ev(()=>{game.setTouchMove(0,0);const ammo=player.ammo[player.activeSlot];game.setTouchFire(true);tick(4);game.setTouchFire(false);if(ammo===player.ammo[player.activeSlot])throw Error('fire');game.triggerCrouch();if(player.isCrouching)throw Error('crouch');game.triggerInteract();if(player.vehicleId)throw Error('vehicle')})
await ev(()=>tick(1800))
await altitude()
const height=await ev(()=>player.position.y-game.world.groundHeightAt(player.position.x,player.position.z))
assert(Math.abs(height-55)<.1,'hover altitude '+height)
console.log('PASS 160 m/s flight boost and 55m terrain-relative hover',height)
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
assert(await ev(()=>Math.abs(Math.hypot(player.velocity.x,player.velocity.z)-110)<.01))
await ev(()=>{player.isAiming=true;game.setTouchMove(0,-1);tick(90)})
assert(await ev(()=>Math.abs(Math.hypot(player.velocity.x,player.velocity.z)-52)<.01))
await ev(()=>{player.isAiming=false;game.setTouchMove(0,0);tick(60)})
console.log('PASS 110 m/s cruise, 52 m/s while aiming')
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
for(const m of ['cs_ranked','cs_casual']){
 console.log(m,await p.evaluate(m=>{
  make(m)
  let runs=[]
  for(let j=1;j<=3;j++){
   game.round=j;game.spawnRoundCombatants()
   const bots=game.combatants.filter(b=>b.team!==game.player.team)
   if(bots.length!==4||bots.some(b=>b.hp!==200||b.maxHp!==200))throw Error('CS health')
   game.applyDamage(game.player,bots[0],50,false,'test',bots[0].position)
   const pop=game.damagePopups.at(-1)
   if(bots[0].hp!==171||pop.value!==29||pop.plate!==21)throw Error('armour')
   runs.push(bots.map(b=>b.hp))
  }
  return runs
 },m))
}
}finally{await b.close()}
