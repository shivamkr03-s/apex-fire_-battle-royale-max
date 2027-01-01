// Local Battle Royale only. Preserve the original landed drop state so the
// safe zone, firearm raycasts and bot perception still apply above the ground.
const brFlightScale=5,brCruise=110,brBoost=160
function brWingState(p){
 return p.brWing??={mode:'ground',blend:0,bank:0,model:null}
}
function brFlying(p){return !!p?.brWing&&p.brWing.mode!=='ground'}
function brClearance(g,p){
 const at=p.position
 let top=Infinity
 for(const b of g.nearby(p)){
  if(b.opened||b.hp<=0||b.maxY<=at.y+.15)continue
  if(at.x<b.minX-.44||at.x>b.maxX+.44||at.z<b.minZ-.44||at.z>b.maxZ+.44)continue
  if(b.minY!=null&&b.minY>=at.y+1.68)top=Math.min(top,b.minY-1.88)
 }
 return top
}
function brLoadWings(g,p,s){
 if(s.loading||s.model||!g.renderer)return
 s.loading=true
 new v8().loadAsync('/web-assets/kestrel-v1.glb').then(({scene:m})=>{
  if(g.disposed||g.player!==p||s!==p.brWing){ck(m);return}
  m.name='br-pinions'
  m.position.set(0,1.34,-.245);m.visible=false
  s.joints=[-1,1].map(sign=>{
   const side=sign>0?'R':'L'
   return {sign,wing:m.getObjectByName('Hinge'+side),fan:m.getObjectByName('Fan'+side)}
  })
  s.model=m;brPack(p,s,s.ride)
 }).catch(()=>{s.loading=false})
}
function brToggleWing(g){
 const p=g.player
 if(!g.br||g.disposed||g.phase!=='active'||g.paused||g.overlay||!p?.alive||p.knocked||p.dropState!=='landed')return
 const s=brWingState(p)
 if(s.mode==='lift'){s.mode='land';return}
 const ride=brMount(g,p)
 if(p.vehicleId&&!ride||s.mode!=='ground'||!ride&&(!p.isGrounded||p.vaultTimer>0))return
 if(ride){
  const q=ride.position,site=brRideSpace(g,ride,q.x,q.z,g.world.groundHeightAt(q.x,q.z))
  if(site.roof<q.y+2.4){g.showBanner('Move into open sky',1.2);return}
 }
 if(brClearance(g,p)<p.position.y+2.4){g.showBanner('Move into open sky',1.2);return}
 s.ride=ride;s.exit=false
 if(ride){ride.wingAir=true;p.isAiming=false}
 brPack(p,s,ride)
 brLoadWings(g,p,s)
 s.mode='lift';s.bank=0
 p.isGrounded=false;p.isCrouching=false;p.velocity.y=3*brFlightScale
 g.healChannel=null;g.touchRun=false
 pM.playEquip()
}
function brWingStep(g,p,dt){
 if(!g.br||p.dropState!=='landed')return false
 const s=brWingState(p)
 if(s.mode==='ground'){
  s.blend=Math.max(0,s.blend-4*dt)
  return false
 }
 // A flight ends on a landing command or knockdown, never on a timer.
 if(p.knocked)s.mode='land'
 if(s.ride)return brRideStep(g,p,s,dt)
 const pos=p.position,v=p.velocity,k=g.keys
 let forward=+k.has('KeyW')-k.has('KeyS')-g.touchMove.y
 let side=+k.has('KeyA')-k.has('KeyD')-g.touchMove.x
 const norm=Math.max(1,Math.hypot(forward,side))
 forward/=norm;side/=norm
 const sn=Math.sin(p.yaw),cs=Math.cos(p.yaw)
 const boost=k.has('ShiftLeft')||k.has('ShiftRight')||g.touchRun||g.touchMove.y<-.93
 const speed=p.knocked?0:(p.isAiming?52:boost?brBoost:brCruise)
 const response=forward||side?8:15
 v.x=V.damp(v.x,(sn*forward+cs*side)*speed,response,dt)
 v.z=V.damp(v.z,(cs*forward-sn*side)*speed,response,dt)
 s.bank=V.damp(s.bank,-side*.26,8,dt)
 // Limit each step to less than the collision radius, even at full boost.
 const steps=Math.max(1,Math.ceil(Math.hypot(v.x,v.z)*dt/.4))
 p.isGrounded=false;p.isCrouching=false
 for(let j=0;j<steps;j++){
  pos.x+=v.x*dt/steps;pos.z+=v.z*dt/steps
  g.resolveWorldCollision(p)
 }
 const terrain=g.world.groundHeightAt(pos.x,pos.z)
 const floor=g.landing(p,pos.y)
 const ceiling=brClearance(g,p)
 const target=Math.min(ceiling,Math.max(terrain+11*brFlightScale,floor+1.5))
 const vy=s.mode==='land'?-Math.min(10*brFlightScale,3.2+3*Math.max(0,pos.y-floor)):V.clamp((target-pos.y)*3,-7*brFlightScale,9*brFlightScale)
 v.y=V.damp(v.y,vy,8,dt)
 pos.y+=v.y*dt
 if(pos.y>ceiling){pos.y=ceiling;v.y=Math.min(0,v.y)}
 if(pos.y<=floor){
  pos.y=floor;v.y=0
  if(s.mode==='land'){
   p.isGrounded=true;s.mode='ground'
   const brake=Math.min(1,7.8/Math.max(.01,Math.hypot(v.x,v.z)))
   v.x*=brake;v.z*=brake
   p.pitch=Math.max(-.72,p.pitch)
   g.resolveWorldCollision(p)
  }
 }
 s.blend=V.damp(s.blend,s.mode==='ground'?0:1,7,dt)
 return true
}
function brWingPose(g,p,time){
 const s=p.brWing
 if(!s)return
 const air=brFlying(p)
 if(air&&!p.knocked&&!s.ride){
  const rig=p.rig,f=s.blend
  const lean=f*Math.min(1,Math.hypot(p.velocity.x,p.velocity.z)/brCruise)
  rig.hips.rotation.z=s.bank*f
  rig.hips.rotation.x=.22*lean
  rig.leftLeg.rotation.x=.35*lean-.18
  rig.rightLeg.rotation.x=.36*lean+.14
  rig.leftShin.rotation.x=.74+.12*Math.sin(time*3)
  rig.rightShin.rotation.x=.49
 }
 if(!s.model)return
 s.model.visible=air&&!p.knocked&&p.alive
 if(!s.model.visible)return
 const beat=time*(s.mode==='land'?2.8:5.8),spread=s.blend*(p.isAiming?.36:.68)
 s.model.scale.setScalar(s.ride?s.blend*(s.ride.type==="jeep"?1.6:1.08):.14+spread)
 s.model.rotation.z=s.ride?0:s.bank
 for(const {sign,wing,fan} of s.joints){
  wing.rotation.set(-.12,sign*(p.isAiming?.82:.28),sign*((s.ride?-.08:p.isAiming?-.91:-.37)+.29*Math.sin(beat)),'YZX')
  fan.rotation.set(.06,sign*.14,sign*.19*Math.sin(beat-.65),'YZX')
 }
}
function brWingHud(g,p){
 if(!g.br||g.phase!=='active'||p.dropState!=='landed'||!p.alive||p.knocked||p.vehicleId&&!brMount(g,p))return null
 const s=brWingState(p)
 return {mode:s.mode,disabled:s.mode==='land'||s.mode==='ground'&&!p.vehicleId&&(!p.isGrounded||p.vaultTimer>0)}
}
function brWingButton(hud,ref,mobile,hotkey){
 const w=hud.wing
 if(!w)return null
 const up=w.mode==='lift',label=up?'LAND':w.mode==='land'?'↓':'FLY'
 const slot=mobile?padStyle8('flight'):{left:'8%',top:'48%',width:60,height:60,opacity:.89}
 const color=w.disabled?'#778593':up?'#ffc580':'#88e8ff'
 const activate=()=>{const game=ref.current;if(game&&!w.disabled){brToggleWing(game);buzz8();game.emitHud(true)}}
 return Q.jsxs('button',{type:'button',id:'brFlight',disabled:w.disabled,'aria-label':up?'Land':w.mode==='land'?'Landing':'Fly','aria-pressed':up,
  style:{...slot,position:'absolute',zIndex:36,pointerEvents:'auto',touchAction:'none',userSelect:'none',display:'grid',alignContent:'center',justifyItems:'center',borderRadius:'50%',border:'1px solid #fff6',color:'#fff',background:'#091523ec',outline:'2px solid '+color,outlineOffset:'-2px',boxShadow:'0 2px 9px #0005',font:'bold '+Math.max(8,Math.min(12,slot.width*.2))+'px/1.06 system-ui',cursor:w.disabled?'default':'pointer'},
  onPointerDown:ev=>{ev.stopPropagation();if(ev.button===0){ev.preventDefault();activate()}},onClick:ev=>{ev.stopPropagation();if(ev.detail===0)activate()},
  children:[Q.jsx('svg',{viewBox:'0 0 40 17',width:'61%',height:Math.min(17,slot.width*.28),fill:color,children:Q.jsx('path',{d:'M0 1L15 4L20 11L25 4L40 1L36 6L27 8L34 8L30 12L25 12L20 17L15 12L10 12L6 8L13 8L4 6Z'})}),label+(!mobile&&w.mode!=='land'?' · '+hotkey:'')]})
}
// One pilot, one set of pinions. Leave ground steering to the original controller.
function brMount(g,p){
 if(!p.vehicleId)return null
 return g.world.vehicles.find(v=>v.id===p.vehicleId&&v.driverId===p.id&&v.health>0&&['jeep','moto','horse'].includes(v.type))
}
function brPack(p,s,mount){
 const m=s.model
 if(!m)return
 const base=mount?mount.group:p.rig.root
 if(m.parent!==base)base.add(m)
 const type=mount?.type
 m.position.set(0,type==='jeep'?1.68:type==='horse'?1.47:type==='moto'?.94:1.34,type==='jeep'?-.47:type==='horse'?-.51:type==='moto'?-.48:-.245)
}
function brRideSpace(g,v,x,z,base){
 let roof=Infinity,floor=base
 const radius=v.radius+.09
 for(const o of g.space.near(x,z,5)){
  if(o.opened||o.hp<=0)continue
  const dx=x-V.clamp(x,o.minX,o.maxX),dz=z-V.clamp(z,o.minZ,o.maxZ)
  if(dx*dx+dz*dz>radius*radius)continue
  if(o.minY>v.position.y+2.65)roof=Math.min(roof,o.minY-2.8)
  else floor=Math.max(floor,o.maxY)
 }
 return {floor,roof}
}
function brLandingSite(g,v,x,z){
 const y=g.world.groundHeightAt(x,z)
 if(Math.hypot(x,z)>g.world.arenaRadius-fleetRadius9(v))return false
 const site=brRideSpace(g,v,x,z,y)
 if(site.floor>y+.24||site.roof<y+.3)return false
 return fleetClear9(v,{x,y,z},g.world.vehicles)&&fleetClear9(v,{x,y,z},g.world.wildlifeFleet9)
}
function brReturnPack(p,s){
 const v=s.ride
 if(v){
  v.wingAir=false;v.speed=0;v.group.rotation.x=v.group.rotation.z=0
  s.ride=null
 }
 s.exit=false;s.bank=0
 brPack(p,s,null)
 if(s.model)s.model.visible=false
}
function brDetachRide(g,p){
 const s=p.brWing,v=s?.ride
 if(!v)return
 brReturnPack(p,s)
 v.wingFall=true;v.fallSpeed=0
 v.driverId=null;p.vehicleId=null;releaseBikeRider87(p)
 p.velocity.set(0,0,0);p.isGrounded=false;s.mode='land'
}
// Destroyed/unpiloted mounts fall separately from their pilots.
function brFallRide(g,v,dt){
 v.fallSpeed=Math.min(45,v.fallSpeed+32*dt)
 const q=v.position
 const floor=brRideSpace(g,v,q.x,q.z,g.world.groundHeightAt(q.x,q.z)).floor
 q.y=Math.max(floor,q.y-v.fallSpeed*dt)
 v.group.position.copy(q)
 if(q.y<=floor)v.wingFall=false
}
function brRideStep(g,p,s,dt){
 const v=s.ride,q=v.position,k=g.keys
 if(!v.health||v.driverId!==p.id||p.vehicleId!==v.id){brDetachRide(g,p);return true}
 const throttle=ct(+k.has('KeyW')-k.has('KeyS')-g.touchMove.y)
 const steer=ct(+k.has('KeyA')-k.has('KeyD')-g.touchMove.x)
 const boost=k.has('ShiftLeft')||k.has('ShiftRight')||g.touchMove.y<-.93
 const landing=s.mode==='land'
 const demand=landing?0:throttle*(throttle<0?38:boost?brBoost:brCruise)
 v.speed=V.damp(v.speed,demand,landing?12:throttle?5:9,dt)
 v.yaw+=steer*dt*1.87*(v.speed<-.5?-1:1)
 s.bank=V.damp(s.bank,-.31*steer*Math.min(1,Math.abs(v.speed)/35),6,dt)
 const steps=Math.max(1,Math.ceil(Math.abs(v.speed)*dt/.74))
 const stride=v.speed*dt/steps,dx=Math.sin(v.yaw)*stride,dz=Math.cos(v.yaw)*stride
 for(let j=0;j<steps&&Math.abs(stride)>.00001;j++){
  const x=q.x+dx,z=q.z+dz,ground=g.world.groundHeightAt(x,z)
  const {floor,roof}=brRideSpace(g,v,x,z,ground)
  if(Math.hypot(x,z)>g.world.arenaRadius-fleetRadius9(v)||floor>Math.max(ground+.25,q.y+.16)||roof<q.y||
    !fleetClear9(v,{x,y:q.y,z},g.world.vehicles)||!fleetClear9(v,{x,y:q.y,z},g.world.wildlifeFleet9)){
   v.speed=0;break
  }
  q.x=x;q.z=z
 }
 const ground=g.world.groundHeightAt(q.x,q.z)
 const {floor,roof}=brRideSpace(g,v,q.x,q.z,ground)
 if(landing&&!brLandingSite(g,v,q.x,q.z)){
  s.mode='lift';s.exit=false
  g.showBanner('Landing blocked · move to open ground',1.5)
 }
 const target=Math.min(roof,Math.max(ground+55,floor+2))
 const vy=s.mode==='land'?-Math.min(50,3.2+3*Math.max(0,q.y-ground)):V.clamp((target-q.y)*3,-35,45)
 p.velocity.y=V.damp(p.velocity.y,vy,8,dt)
 q.y=V.clamp(q.y+p.velocity.y*dt,Math.max(floor,ground),roof)
 if(q.y>=roof)p.velocity.y=Math.min(0,p.velocity.y)
 v.group.rotation.order='YXZ'
 v.group.rotation.z=s.bank
 v.group.rotation.x=V.damp(v.group.rotation.x,-.0024*p.velocity.y+.00052*v.speed,7,dt)
 p.position.copy(q);p.yaw=v.yaw
 s.blend=V.damp(s.blend,1,7,dt)
 if(s.mode==='land'&&q.y<=ground+.25){
  const exit=s.exit
  q.y=ground;p.position.copy(q);p.velocity.set(0,0,0)
  p.pitch=Math.max(-.72,p.pitch);p.isGrounded=true;s.mode='ground'
  brReturnPack(p,s)
  if(exit)g.dismount(p)
 }
 return true
}

// Use the same line-of-sight query as the reticle. Wall compression is
// immediate, extension and shoulder changes are damped in game time.
function fieldView(g,p,dt){
 const cam=g.camera,air=p.brWing?.blend||0,ride=!!p.vehicleId,aim=p.isAiming&&!ride
 const moving=Math.min(1,Math.hypot(p.velocity.x,p.velocity.z)/7.8)
 const amount=g.config.shake??1
 const state=g.fieldView??={side:g.shoulder,clear:1,crouch:0,ads:0,phase:0}
 state.side=V.damp(state.side,g.shoulder,13,dt)
 state.ads=V.damp(state.ads,aim?1:0,17,dt)
 state.crouch=V.damp(state.crouch,p.isCrouching&&!ride?1:0,16,dt)
 state.phase=p.rig.stride
 const ads=state.ads,yaw=p.yaw,pitch=p.pitch
 const bob=p.isGrounded&&!ride?amount*moving*(1-ads)*.019:0
 const lift=ride?1.92+air*.5:1.54-.42*state.crouch+.38*air*(1-ads)
 const eye=new U(p.position.x,p.position.y+lift+Math.sin(state.phase*2)*bob,p.position.z)
 const dir=new U(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
 const offset=ride?0:state.side*(.79-.27*ads+.49*air*(1-ads))
 const reach=ride?6.18+air*3.18:2.43-.86*ads+air*(1-ads)*3.05
 const boom=eye.clone().addScaledVector(dir,-reach)
 boom.x-=Math.cos(yaw)*offset;boom.z+=Math.sin(yaw)*offset
 boom.y+=ride?.91+air*.65:.38-.22*ads+air*(1-ads)*.68
 const safe=xj(eye,boom,g.nearby(p,14),.21)
 const len=safe<1?Math.max(0,safe-.025):1
 state.clear=Math.min(len,V.damp(state.clear,len,8,dt))
 boom.lerp(eye,1-state.clear)
 boom.y=Math.max(boom.y,g.world.groundHeightAt(boom.x,boom.z)+.28)
 if(!ride&&boom.distanceTo(eye)<.68)p.rig.root.visible=false
 cam.position.copy(boom)
 const target=eye.clone().addScaledVector(dir,ride?34:24)
 cam.lookAt(target)
 const kick=p.fireKick||0
 cam.rotateZ((Math.cos(state.phase)*bob*.16+(ride?0.022:0.036)*(p.brWing?.bank||0)*air)*amount)
 if(!ride)cam.rotateX(kick*kick*(aim?.0025:.006)*amount)
}
function fieldLight(g){
 if(!g.renderer)return
 const l=new v0(0xffb15a,0,4.6,2)
 l.name='Muzzle bounce';g.scene.add(l)
 g.fireBounce=l
}
function fieldShot(g,p,kind,origin,dir){
 if(!g.fireBounce||kind==='melee'||(!p.isPlayer&&p.position.distanceTo(g.player.position)>28))return
 const light=g.fireBounce
 if(!p.isPlayer&&light.intensity>1)return
 light.position.copy(origin).addScaledVector(dir,.98)
 light.position.y-=.14
 light.intensity=kind==='shotgun'?13:kind==='sniper'?11:7
}
function fieldPuff(g,point,ice){
 if(!g.renderer||point.distanceTo(g.player.position)>58)return
 if(!g.dustPack){
  const cv=document.createElement('canvas');cv.width=cv.height=64
  const c=cv.getContext('2d')
  for(let i=0;i<28;i++){
   const x=30+Math.sin(i*71)*15,y=30+Math.cos(i*49)*13
   const glow=c.createRadialGradient(x,y,0,x,y,16)
   glow.addColorStop(0,'rgba(255,255,255,.44)');glow.addColorStop(1,'rgba(255,255,255,0)')
   c.fillStyle=glow;c.fillRect(0,0,64,64)
  }
  const geo=new Eg(1,1),map=new am(cv);map.needsUpdate=true
  const pieces=Array.from({length:g.isSoftwareGl||g.config.graphicsPreset==='low'?6:14},()=>{
   const m=new J(geo,new yd({transparent:true,depthWrite:false,map,opacity:0}))
   m.visible=false;m.name='Contact dust';g.scene.add(m)
   return m
  })
  g.dustPack={pieces,cursor:0,map,geo}
 }
 const a=g.dustPack,m=a.pieces[a.cursor++%a.pieces.length]
 m.position.copy(point);m.material.color.set(ice?0xaee4ee:0xd1b697)
 m.userData.life=.39;m.userData.drift=Math.sin(a.cursor*7)*.6
 m.quaternion.copy(g.camera.quaternion);m.scale.setScalar(.22);m.visible=true;m.material.opacity=.43
}
function fieldFX(g,dt){
 if(g.fireBounce)g.fireBounce.intensity*=Math.exp(-dt*24)
 if(!g.dustPack)return
 for(const m of g.dustPack.pieces)if(m.visible){
  const a=m.userData;a.life-=dt
  if(a.life<=0){m.visible=false;continue}
  m.material.opacity=1.2*a.life;m.position.y+=dt*.89;m.position.x+=a.drift*dt
  m.position.z+=.24*dt;m.scale.setScalar(.26+(.39-a.life)*3.2)
  m.quaternion.copy(g.camera.quaternion)
 }
}
function closeFieldFX(g){
 if(g.fireBounce)g.fireBounce.removeFromParent()
 if(!g.dustPack)return
 for(const m of g.dustPack.pieces){m.removeFromParent();m.material.dispose()}
 g.dustPack.map.dispose();g.dustPack.geo.dispose();g.dustPack=null
}


// Three original AI-generated one-shots in a gapless mono atlas. The original
// generated cues stay available until the audio device has decoded the bank.
const fieldVoices={pistol:[0,1.04],smg:[1,1.19],rifle:[1,1],marksman:[1,.89],shotgun:[2,1],sniper:[2,.85]}
function fieldPreload(engine){
 const ctx=engine.ctx
 if(!ctx||engine.muted||engine.fieldBank||engine.fieldRequest||engine.fieldRetry>performance.now())return
 engine.fieldRequest=fetch('/web-assets/field-foley-v1.wav').then(r=>{
  if(!r.ok)throw Error('SFX unavailable')
  return r.arrayBuffer()
 }).then(b=>ctx.decodeAudioData(b)).then(source=>{
  const data=source.getChannelData(0),sr=source.sampleRate
  engine.fieldBank=[[0,.83],[.83,1.68],[1.68,3.06]].map(([start,end])=>{
   const pcm=data.subarray(Math.round(sr*start),Math.round(sr*end))
   const sound=ctx.createBuffer(1,pcm.length,sr)
   sound.getChannelData(0).set(pcm);return sound
  })
 }).catch(()=>{engine.fieldRetry=performance.now()+15000}).finally(()=>{engine.fieldRequest=null})
}
function fieldReload(engine,ctx){
 if(!engine.noiseBuffer||!engine.sfxBus)return false
 // Magazine seat and bolt travel. Stagger narrow resonances over a dry knock.
 for(const [delay,freq,len,amp] of [[0,1250,.044,.21],[.045,410,.07,.29],[.31,3680,.045,.19],[.36,730,.09,.36],[.385,2180,.064,.23]]){
  const src=ctx.createBufferSource(),eq=ctx.createBiquadFilter(),gain=ctx.createGain(),t=ctx.currentTime+delay
  src.buffer=engine.noiseBuffer;eq.type='bandpass';eq.frequency.value=freq;eq.Q.value=2
  gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(amp,t+.002)
  gain.gain.exponentialRampToValueAtTime(.0001,t+len)
  src.connect(eq).connect(gain).connect(engine.sfxBus)
  engine.track(src,[eq,gain],engine.actionVoices)
  src.start(t,.06+delay,len+.003)
 }
 return true
}
function fieldPace(g,p,nominal){
 if(!p.isGrounded||p.vehicleId||p.knocked||p.vaultTimer>0||p.dropState!=='landed'){
  p.footTrack=null;return nominal
 }
 const t=g.stepTime,x=p.position.x,z=p.position.z
 const f=p.footTrack??={t,x,z}
 const dt=t-f.t,d=Math.hypot(x-f.x,z-f.z)
 f.x=x;f.z=z;f.t=t
 return dt>0&&dt<.1?Math.min(nominal,d/(5.5*dt)):nominal
}
function fieldHeel(g,p){
 const f=p.footTrack
 if(!f||!p.alive||!p.isGrounded||g.phase!=='active')return
 const side=p.rig.stride>=Math.PI
 if(side!==f.side&&f.side!==undefined&&p.rig.human9?.speed>.48&&g.stepTime-(p.lastFoot??-1)>.15){
  footFoley(pM,g.config.mapId,p.position.y,p.rig.human9.speed>6.2)
  p.lastFoot=g.stepTime
 }
 f.side=side
}
