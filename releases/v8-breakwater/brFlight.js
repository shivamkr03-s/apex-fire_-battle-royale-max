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
 s.mode='lift';s.bank=0;s.height=55;s.axis=0;s.up=s.down=null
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
 if(s.mode==='lift')flightAxis(g,s,p,dt)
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
 const target=Math.min(ceiling,Math.max(terrain+s.height,floor+1.5))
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
 return {mode:s.mode,alt:Math.round(p.position.y-g.world.groundHeightAt(p.position.x,p.position.z)),disabled:s.mode==='land'||s.mode==='ground'&&!p.vehicleId&&(!p.isGrounded||p.vaultTimer>0)}
}
function brWingButton(hud,ref,mobile,hotkey){
 const w=hud.wing
 if(!w)return null
 const up=w.mode==='lift',label=up?'LAND':w.mode==='land'?'↓':'FLY'
 const slot=mobile?padStyle8('flight'):{left:'8%',top:'48%',width:60,height:60,opacity:.89}
 const color=w.disabled?'#778593':up?'#ffc580':'#88e8ff'
 const activate=()=>{const game=ref.current;if(game&&!w.disabled){brToggleWing(game);buzz8();game.emitHud(true)}}
 const main=Q.jsxs('button',{type:'button',id:'brFlight',disabled:w.disabled,'aria-label':up?'Land':w.mode==='land'?'Landing':'Fly','aria-pressed':up,
  style:{...slot,position:'absolute',zIndex:36,pointerEvents:'auto',touchAction:'none',userSelect:'none',display:'grid',alignContent:'center',justifyItems:'center',borderRadius:'50%',border:'1px solid #fff6',color:'#fff',background:'#091523ec',outline:'2px solid '+color,outlineOffset:'-2px',boxShadow:'0 2px 9px #0005',font:'bold '+Math.max(8,Math.min(12,slot.width*.2))+'px/1.06 system-ui',cursor:w.disabled?'default':'pointer'},
  onPointerDown:ev=>{ev.stopPropagation();if(ev.button===0){ev.preventDefault();activate()}},onClick:ev=>{ev.stopPropagation();if(ev.detail===0)activate()},
  children:[Q.jsx('svg',{viewBox:'0 0 40 17',width:'61%',height:Math.min(17,slot.width*.28),fill:color,children:Q.jsx('path',{d:'M0 1L15 4L20 11L25 4L40 1L36 6L27 8L34 8L30 12L25 12L20 17L15 12L10 12L6 8L13 8L4 6Z'})}),label+(!mobile&&w.mode!=='land'?' · '+hotkey:'')]})
 if(!up)return main
 return Q.jsxs(Q.Fragment,{children:[main,Q.jsx('span',{style:{position:'absolute',left:mobile?slot.left+slot.width/2:'8%',top:mobile?slot.top+slot.height+3:'calc(48% + 62px)',transform:'translateX(-50%)',zIndex:38,background:'#08151bd9',color:'#bcf1ff',padding:'2px 5px',borderRadius:4,font:'bold 10px system-ui',pointerEvents:'none'},children:w.alt+' m'+(mobile?'':' · Space ↑ C ↓')})]})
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
 const target=Math.min(roof,Math.max(ground+s.height,floor+2))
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
 const target=eye.clone().addScaledVector(dir,ride?34:24)
 // Continue the final canopy pose briefly, with collision still active.
 const approach=g.approach
 if(approach){
  approach.age+=dt
  if(aim||ride||air>.01||approach.age>=.42)g.approach=null
  else{
   const fade=1-V.smoothstep(approach.age,0,.42)
   boom.lerp(approach.arm.clone().add(p.position),fade)
   target.lerp(approach.focus.clone().add(p.position),fade)
  }
 }
 const safe=xj(eye,boom,g.nearby(p,14),.21)
 const len=safe<1?Math.max(0,safe-.025):1
 state.clear=Math.min(len,V.damp(state.clear,len,8,dt))
 boom.lerp(eye,1-state.clear)
 boom.y=Math.max(boom.y,g.world.groundHeightAt(boom.x,boom.z)+.28)
 if(!ride&&boom.distanceTo(eye)<.68)p.rig.root.visible=false
 cam.position.copy(boom)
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
 m.userData.life=.39;m.userData.push=.24;m.userData.drift=Math.sin(a.cursor*7)*.6
 m.quaternion.copy(g.camera.quaternion);m.scale.setScalar(.22);m.visible=true;m.material.opacity=.43
}
function fieldFX(g,dt){
 if(g.fireBounce)g.fireBounce.intensity*=Math.exp(-dt*24)
 if(!g.dustPack)return
 for(const m of g.dustPack.pieces)if(m.visible){
  const a=m.userData;a.life-=dt
  if(a.life<=0){m.visible=false;continue}
  m.material.opacity=1.2*a.life;m.position.y+=dt*.89;m.position.x+=a.drift*dt
  m.position.z+=a.push*dt;m.scale.setScalar(.26+(.39-a.life)*3.2)
  m.quaternion.copy(g.camera.quaternion)
 }
}
function closeFieldFX(g){
 g.fieldMap?.dispose()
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
function flightAxis(g,s,p,dt){
 const up=g.keys.has('Space')||s.up!=null,down=g.keys.has('KeyC')||g.keys.has('ControlLeft')||s.down!=null
 const drive=Number(up)-Number(down)
 if(drive){
  const measured=p.position.y-g.world.groundHeightAt(p.position.x,p.position.z)
  if(drive!==s.axis)s.height=measured+drive*2
  s.height=V.clamp(s.height+drive*25*dt,4,55)
 }
 s.axis=drive
}
function heightPad(ref,up,style){
 const key=up?'up':'down'
 const end=ev=>{
  const s=ref.current?.player?.brWing
  if(s?.[key]===ev.pointerId)s[key]=null
  ev.stopPropagation()
 }
 return Q.jsx("button",{type:"button",id:"flight-"+key,'aria-label':up?'Ascend':'Descend',
  className:up?'hud-action hud-jump absolute bottom-44 right-4 w-12 h-12':'hud-action hud-crouch absolute bottom-28 right-36 w-12 h-12',
  style:{...style,zIndex:39,pointerEvents:'auto',color:'#dbfbff',touchAction:'none',background:'#0b2032ce',border:'1px solid #9eeaffaa',font:'bold 11px system-ui'},
  onPointerDown:ev=>{
   ev.preventDefault();ev.stopPropagation()
   const g=ref.current,s=g?.player?.brWing
   if(!s||s.mode!=='lift'||ev.button!==0)return
   ev.currentTarget.setPointerCapture(ev.pointerId);s[key]=ev.pointerId
   flightAxis(g,s,g.player,0)
  },onPointerUp:end,onLostPointerCapture:end,onPointerCancel:end,
  children:up?'▲ UP':'▼ DN'})
}
// Correct the planted sole in world space, easing out before toe-off.
// Reject stale anchors on teleports, resets and quick direction reversals.
function plantFoot(rig,side,x,z,foot,speed,phase,human){
 if(!human)return [x,z]
 const key=side>0?'plantedL':'plantedR'
 if(!foot.stance||speed<.075){human[key]=null;return [x,z]}
 const r=rig.root,p=r.position,c=Math.cos(r.rotation.y),s=Math.sin(r.rotation.y)
 const wx=p.x+c*x+s*z,wz=p.z-s*x+c*z
 let a=human[key]
 const cycle=(phase/(2*Math.PI)+(side<0?.5:0))%1
 if(!a||cycle<a.cycle||Math.hypot(a.x-wx,a.z-wz)>.26)a=human[key]={x:wx,z:wz}
 a.cycle=cycle
 const dx=a.x-wx,dz=a.z-wz
 const weight=(1-fieldSmooth9((cycle/foot.duty-.76)/.24))*Math.min(.96,.135/Math.max(.001,Math.hypot(dx,dz)))
 return [x+(dx*c-dz*s)*weight,z+(dx*s+dz*c)*weight]
}
function travelStance(p,t,dt){
 const r=p.rig
 if(!p.isGrounded||p.vehicleId||p.knocked||p.vaultTimer>0||p.dropState!=='landed'){
  r.airTime=(r.airTime||0)+dt
  r.runYaw=0
  if(r.human9)r.human9.plantedL=r.human9.plantedR=null
  return
 }
 if(r.airTime>.16)r.touchdown=t
 r.airTime=0
 const speed=Math.hypot(p.velocity.x,p.velocity.z)
 const forward=Math.sin(p.yaw)*p.velocity.x+Math.cos(p.yaw)*p.velocity.z
 const strafe=Math.cos(p.yaw)*p.velocity.x-Math.sin(p.yaw)*p.velocity.z
 const yaw=p.isAiming||p.fireKick>.06?0:Math.atan2(strafe,Math.abs(forward)+.8)*Math.sign(forward||1)
 r.runYaw=V.damp(r.runYaw||0,V.clamp(yaw,-.66,.66)*V.smoothstep(speed,.45,3),14,dt)
}
function resetClashBots(g){
 if(g.config.mode!=='cs_ranked'&&g.config.mode!=='cs_casual')return
 for(const actor of g.combatants)if(!actor.isPlayer&&actor.team!==g.player.team)actor.hp=actor.maxHp=200
}
// Weathered terrain and contact shading share one sampler per map.
function vistaAtlas(g){
 const cv=document.createElement('canvas'),size=512
 cv.width=cv.height=size
 const ctx=cv.getContext('2d')
 let seed=31415
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 ctx.fillStyle='#808080';ctx.fillRect(0,0,size,size)
 for(let n=4;n<=512;n*=2){
  const c=document.createElement('canvas');c.width=c.height=n
  const b=c.getContext('2d'),d=b.createImageData(n,n)
  for(let i=0;i<d.data.length;i+=4){
   d.data[i]=d.data[i+1]=d.data[i+2]=random()*255;d.data[i+3]=255
  }
  b.putImageData(d,0,0)
  ctx.globalAlpha=n===4?.88:n===512?.18:.28
  ctx.drawImage(c,0,0,512,512)
 }
 if(!g.br){
  const k=256/g.world.arenaRadius
  for(const o of g.world.obstacles){
   if(o.destructible||o.minY>.4||o.maxY<.2)continue
   const w=o.maxX-o.minX,d=o.maxZ-o.minZ
   if(w*d>220)continue
   ctx.fillStyle='#000';ctx.globalAlpha=.65;ctx.shadowColor='#000';ctx.shadowBlur=7
   ctx.fillRect(256+o.minX*k,256+o.minZ*k,w*k,d*k)
   ctx.shadowBlur=3;ctx.globalAlpha=.22
   ctx.fillRect(256+(o.minX-.18*o.maxY)*k,256+(o.minZ-.15*o.maxY)*k,w*k,d*k)
  }
 }
 const tex=new am(cv);tex.wrapS=tex.wrapT=1000;tex.flipY=false;tex.needsUpdate=true
 return tex
}
function groundFinish(g,mat,atlas){
 const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey()
 mat.customProgramCacheKey=()=>key+'-vista-'+g.world.arenaRadius
 mat.onBeforeCompile=function(s,r){
  prev.call(this,s,r)
  s.uniforms.fieldAtlas={value:atlas}
  s.vertexShader='varying vec3 vVista;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vVista=(modelMatrix*vec4(transformed,1.)).xyz;')
  const field=g.br?
  'float hills=texture2D(fieldAtlas,land*.0024).r; float grain=texture2D(fieldAtlas,land*.052).r; float pasture=smoothstep(.39,.71,hills*.74+grain*.26); vec3 soil=mix(vec3(.056,.124,.063),vec3(.25,.224,.102),pasture); float coast=smoothstep(.88,.98,length(land)/'+g.world.arenaRadius.toFixed(1)+'); soil=mix(soil,vec3(.57,.426,.25),coast); diffuseColor.rgb=mix(diffuseColor.rgb*1.35,soil*(.38+grain*1.32),.55); diffuseColor.rgb*=.57+.84*texture2D(fieldAtlas,land*.008).r;':
  'vec2 pavement=land*vec2(.74,1.54);pavement.x+=mod(floor(pavement.y),2.)*.5;vec2 fc=abs(fract(pavement)-.5);float joint=1.-smoothstep(.47,.50,max(fc.x,fc.y));float ao=texture2D(fieldAtlas,land/'+(2*g.world.arenaRadius).toFixed(1)+'+.5).r;float chip=texture2D(fieldAtlas,land*.061).r;diffuseColor.rgb*=clamp(.29+1.45*ao,.31,1.34)*(.66+.74*chip)*mix(.53,1.,joint);'
  s.fragmentShader='varying vec3 vVista;uniform sampler2D fieldAtlas;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n {vec2 land=vVista.xz;'+field+'}\n')
 }
 mat.needsUpdate=true
}
function installVista(g){
 if(!g.renderer)return
 const seen=new Set(),atlas=g.fieldMap=vistaAtlas(g)
 for(const m of g.world.group.children){
  if(!m.isMesh||!m.material?.isMeshStandardMaterial||seen.has(m.material))continue
  const a=m.geometry?.parameters||{}
  if(m.userData.flightTerrainLow||m.userData.flightTerrainFull||a.outerRadius>=115||(!g.br&&((a.width>50&&a.depth>50)||a.radiusTop>38))){
   groundFinish(g,m.material,atlas);seen.add(m.material)
  }
 }
 g.renderer.domElement.dataset.groundFinish=seen.size
 // Add distant silhouettes outside the movement radius.
 g.vistaReady=new v8().loadAsync('/web-assets/vista-v1.glb').then(({scene:asset})=>{
  if(g.disposed){ck(asset);return}
  const terrain=asset.getObjectByName('Escarpment')
  if(!terrain)return
  const r=g.world.arenaRadius*(g.br?1.17:1.68)
  terrain.scale.set(r,g.br?r*.38:r*.68,r)
  terrain.material.side=2;terrain.material.color.setHex(g.br?0xb7c5cf:0xd6cdc0)
  terrain.position.y=g.br?-9:-1
  g.world.group.add(terrain);ck(asset)
  g.renderer.domElement.dataset.vista='ridge'
 }).catch(()=>{})
 if(!g.br||!g.dropPlane)return
 const plane=g.dropPlane.group
 const cv=document.createElement('canvas');cv.width=cv.height=64
 const ctx=cv.getContext('2d'),gr=ctx.createRadialGradient(32,32,0,32,32,32)
 gr.addColorStop(0,'#fff');gr.addColorStop(.18,'#ffffffcd');gr.addColorStop(.46,'#ffffff35');gr.addColorStop(1,'#ffffff00')
 ctx.fillStyle=gr;ctx.fillRect(0,0,64,64)
 const beam=new am(cv);beam.needsUpdate=true
 g.navLights=[]
 for(const side of [-1,1]){
  const lamp=new J(new Eg(1,1),new yd({map:beam,color:side<0?0xff4033:0x71ffbf,transparent:true,blending:2,depthWrite:false,toneMapped:false,side:2}))
  lamp.position.set(side*11.81,.77,-.64);plane.add(lamp);g.navLights.push(lamp)
  const wake=new J(new Eg(.31,15),new yd({map:beam,transparent:true,opacity:.36,side:2,depthWrite:false}))
  wake.rotation.x=-Math.PI/2;wake.position.set(side*11.61,.75,-7.98);plane.add(wake)
 }
 const fill=new v0(0xffdfae,400,24,2);fill.position.set(-3,8,-4);plane.add(fill);g.deckGlow=fill
 const dust=document.createElement('canvas');dust.width=256;dust.height=128
 const c=dust.getContext('2d')
 for(let i=0;i<64;i++){
  const x=128+Math.sin(i*1.718)*82,y=64+Math.sin(i*1.26)*22,r=22+12*Math.cos(i*8)
  const grad=c.createRadialGradient(x,y,1,x,y,r)
  grad.addColorStop(0,'#fff7e76b');grad.addColorStop(1,'#fff7e700')
  c.fillStyle=grad;c.fillRect(0,0,256,128)
 }
 const fog=new am(dust);fog.needsUpdate=true
 const mist=g.shelf=new rp(new Eg(1,1),new yd({map:fog,opacity:.27,transparent:true,depthWrite:false,side:2}),36)
 const pose=new wc()
 for(let i=0;i<36;i++){
  const a=2.4*i,d=145+19*i
  pose.position.set(d*Math.sin(a),95+Math.sin(4*i)*32,d*Math.cos(a))
  pose.scale.set(110+58*Math.sin(3*i),45,1)
  pose.rotation.set(-1.12,i*.91,0,'YXZ');pose.updateMatrix();mist.setMatrixAt(i,pose.matrix)
 }
 mist.name='Coastal inversion';g.world.group.add(mist)
}
function airPass(g){
 if(!g.navLights)return
 const p=g.dropPlane.group,t=g.stepTime
 p.rotation.order='YXZ';p.rotation.z=.048*Math.sin(t*.62)
 for(const lamp of g.navLights){
  lamp.quaternion.copy(p.quaternion).invert().multiply(g.camera.quaternion)
  lamp.scale.setScalar(.8+1.48*Math.pow(Math.max(0,Math.sin(t*5)),18))
 }
 const h=g.player.position.y-g.world.groundHeightAt(g.player.position.x,g.player.position.z)
 g.shelf.material.opacity=.32*V.smoothstep(h,92,175)
 g.shelf.visible=h>92;g.shelf.rotation.y=t*.003
 g.deckGlow.intensity=g.player.dropState==='in_plane'?480:0
}
function touchdownPlume(g){
 if(!g.renderer)return
 if(g.shelf)g.shelf.visible=false
 const p=g.player
 for(let j=0;j<6;j++){
  const a=j*1.047
  fieldPuff(g,p.position.clone().add(new U(.27*Math.sin(a),.08,.27*Math.cos(a))),false)
  if(g.dustPack){
   const d=g.dustPack,m=d.pieces[(d.cursor-1)%d.pieces.length]
   m.userData.drift=2*Math.sin(a);m.userData.push=2*Math.cos(a)
  }
 }
}
