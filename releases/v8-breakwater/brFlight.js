// Local Battle Royale only. Preserve the original landed drop state so the
// safe zone, firearm raycasts and bot perception still apply above the ground.
function brWingState(p){
 return p.brWing??={mode:'ground',time:0,cool:0,blend:0,bank:0,model:null}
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
 new v8().loadAsync('/web-assets/rift-pinions.glb').then(({scene:m})=>{
  if(g.disposed||g.player!==p||s!==p.brWing){ck(m);return}
  m.name='br-pinions'
  m.position.set(0,1.34,-.245);m.visible=false
  s.joints=[-1,1].map(sign=>{
   const side=sign>0?'R':'L'
   return {sign,wing:m.getObjectByName('Hinge'+side),fan:m.getObjectByName('Fan'+side)}
  })
  p.rig.root.add(m);s.model=m
 }).catch(()=>{s.loading=false})
}
function brToggleWing(g){
 const p=g.player
 if(!g.br||g.disposed||g.phase!=='active'||g.paused||g.overlay||!p?.alive||p.knocked||p.vehicleId||p.dropState!=='landed')return
 const s=brWingState(p)
 if(s.mode==='lift'){s.mode='land';s.time=0;return}
 if(s.mode!=='ground'||s.cool>0||!p.isGrounded||p.vaultTimer>0)return
 if(brClearance(g,p)<p.position.y+2.4){g.showBanner('Move into open sky',1.2);return}
 brLoadWings(g,p,s)
 s.mode='lift';s.time=10;s.takeoff=p.position.y;s.bank=0
 p.isGrounded=false;p.isCrouching=false;p.velocity.y=3
 g.healChannel=null;g.touchRun=false
 pM.playEquip()
}
function brWingStep(g,p,dt){
 if(!g.br||p.dropState!=='landed')return false
 const s=brWingState(p)
 if(s.mode==='ground'){
  s.cool=Math.max(0,s.cool-dt)
  s.blend=Math.max(0,s.blend-4*dt)
  return false
 }
 if(p.knocked){s.mode='land';s.time=0}
 if(s.mode==='lift'){
  s.time=Math.max(0,s.time-dt)
  if(!s.time)s.mode='land'
 }
 const pos=p.position,v=p.velocity,k=g.keys
 let forward=+k.has('KeyW')-k.has('KeyS')-g.touchMove.y
 let side=+k.has('KeyA')-k.has('KeyD')-g.touchMove.x
 const norm=Math.max(1,Math.hypot(forward,side))
 forward/=norm;side/=norm
 const sn=Math.sin(p.yaw),cs=Math.cos(p.yaw)
 const speed=p.knocked?0:p.isAiming?5.2:(k.has('ShiftLeft')||k.has('ShiftRight')||g.touchRun||g.touchMove.y<-.93)?16:11
 v.x=V.damp(v.x,(sn*forward+cs*side)*speed,7,dt)
 v.z=V.damp(v.z,(cs*forward-sn*side)*speed,7,dt)
 s.bank=V.damp(s.bank,-side*.26,8,dt)
 pos.x+=v.x*dt;pos.z+=v.z*dt
 p.isGrounded=false;p.isCrouching=false
 g.resolveWorldCollision(p)
 const terrain=g.world.groundHeightAt(pos.x,pos.z)
 // Don't climb indefinitely by hovering between rooftops. Follow the terrain,
 // cap the launch offset, and respect the underside of bridges.
 const floor=g.landing(p,pos.y)
 const ceiling=brClearance(g,p)
 const target=Math.min(ceiling,Math.max(terrain+11,Math.min(s.takeoff+8,terrain+17),floor+1.5))
 const vy=s.mode==='land'?-Math.min(10,3.2+3*Math.max(0,pos.y-floor)):V.clamp((target-pos.y)*3,-7,9)
 v.y=V.damp(v.y,vy,8,dt)
 pos.y+=v.y*dt
 if(pos.y>ceiling){pos.y=ceiling;v.y=Math.min(0,v.y)}
 if(pos.y<=floor){
  pos.y=floor;v.y=0
  if(s.mode==='land'){
   p.isGrounded=true;s.cool=16;s.mode='ground';s.time=0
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
 if(air&&!p.knocked){
  const rig=p.rig,f=s.blend
  const lean=f*Math.min(1,Math.hypot(p.velocity.x,p.velocity.z)/12)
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
 s.model.scale.setScalar(.14+spread)
 s.model.rotation.z=s.bank
 for(const {sign,wing,fan} of s.joints){
  wing.rotation.set(-.12,sign*(p.isAiming?.82:.28),sign*((p.isAiming?-.91:-.37)+.29*Math.sin(beat)),'YZX')
  fan.rotation.set(.06,sign*.14,sign*.19*Math.sin(beat-.65),'YZX')
 }
}
function brWingHud(g,p){
 if(!g.br||g.phase!=='active'||p.dropState!=='landed'||!p.alive||p.knocked||p.vehicleId)return null
 const s=brWingState(p)
 return {mode:s.mode,seconds:Math.ceil(s.time||s.cool),disabled:s.mode==='land'||s.cool>0||s.mode==='ground'&&(!p.isGrounded||p.vaultTimer>0)}
}
function brWingButton(hud,ref,mobile,hotkey){
 const w=hud.wing
 if(!w)return null
 const up=w.mode==='lift',label=up?'LAND':w.mode==='land'?'↓':w.seconds?'WAIT':'FLY'
 const slot=mobile?padStyle8('flight'):{left:'8%',top:'48%',width:60,height:60,opacity:.89}
 const charge=up?w.seconds/10:w.mode==='land'?0:1-w.seconds/16
 const color=up?'#ffc580':'#88e8ff'
 const activate=()=>{const game=ref.current;if(game&&!w.disabled){brToggleWing(game);buzz8();game.emitHud(true)}}
 return Q.jsxs('button',{type:'button',id:'brFlight',disabled:w.disabled,'aria-label':up?'Land':w.mode==='land'?'Landing':'Fly','aria-pressed':up,
  style:{...slot,position:'absolute',zIndex:36,pointerEvents:'auto',touchAction:'none',userSelect:'none',display:'grid',alignContent:'center',justifyItems:'center',borderRadius:'50%',border:'1px solid #fff6',color:'#fff',background:'radial-gradient(closest-side,#091523ec 92%,transparent 95%),conic-gradient('+color+' '+charge*100+'%,#34445280 0)',boxShadow:'0 2px 9px #0005',font:'bold '+Math.max(8,Math.min(12,slot.width*.2))+'px/1.06 system-ui',cursor:w.disabled?'default':'pointer'},
  onPointerDown:ev=>{ev.stopPropagation();if(ev.button===0){ev.preventDefault();activate()}},onClick:ev=>{ev.stopPropagation();if(ev.detail===0)activate()},
  children:[Q.jsx('svg',{viewBox:'0 0 40 17',width:'61%',height:Math.min(17,slot.width*.28),fill:color,children:Q.jsx('path',{d:'M0 1L15 4L20 11L25 4L40 1L36 6L27 8L34 8L30 12L25 12L20 17L15 12L10 12L6 8L13 8L4 6Z'})}),label+(w.seconds?' '+w.seconds:'')+(!mobile&&!w.seconds?' · '+hotkey:'')]})
}
