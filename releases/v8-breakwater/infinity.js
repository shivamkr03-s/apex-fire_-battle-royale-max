// Infinity. Audio assets are lazy and attached to the game's existing volume buses.
const infinitySound=(()=>{
 let bank=new Map(),track=null,scene='',generation=0
 function load(ctx,key){
  if(!bank.has(key))bank.set(key,fetch(key==='theme'?'/web-assets/infinity-theme.mp3':'/web-assets/infinity-foley.mp3').then(r=>{if(!r.ok)throw Error('Sound asset unavailable');return r.arrayBuffer()}).then(b=>ctx.decodeAudioData(b)).catch(()=>{bank.delete(key);return null}))
  return bank.get(key)
 }
 function play(engine,b,bus,gain,start=0,length=null,loop=false){
  const ctx=engine.ctx,n=ctx.createBufferSource(),g=ctx.createGain()
  n.buffer=b;n.loop=loop;g.gain.value=gain;n.connect(g);g.connect(bus)
  n.onended=()=>{n.disconnect();g.disconnect()}
  if(length)n.start(0,start,length);else n.start(0,start)
  return n
 }
 return {
  sync(e){
   let next=e.muted||e.masterVol<=0||e.musicVol<=0||document.hidden||e.ctx?.state!=='running'?'quiet':e.scene
   if(next===scene)return
   scene=next;let seq=++generation
   if(track){try{track.stop()}catch{}track=null}
   if(e.ctx&&next!=='quiet')load(e.ctx,'fx')
   if(next==='lobby')load(e.ctx,'theme').then(b=>{if(seq===generation&&b&&e.musicBus)track=play(e,b,e.musicBus,.76,0,null,true)})
  },
  fx(index,d=0){
   const e=pM
   if(d>68||!e.ctx||!e.sfxBus||document.hidden||e.muted||e.ctx.state!=='running')return
   const last=generation
   load(e.ctx,'fx').then(b=>{if(b&&generation===last)play(e,b,e.sfxBus,.39/(1+d*.07),index*3,2.89)})
  }
 }
})()

// Lifted canvas parachute with suspension ropes. Built once, re-used on each drop.
function infinityCanopy(scale=1){
 const g=new G(),shell=new J(new um(.56,1.9,.72,32,1,true),new X({color:0xe16c30,roughness:.91,side:2}))
 g.add(shell)
 const cap=new J(new um(.56,.56,.05,24),new X({color:0x253944,roughness:.82}));cap.position.y=.355;g.add(cap)
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6
  const x=1.89*Math.sin(a),z=1.89*Math.cos(a)
  const start=new U(x,-.36,z),end=new U(x*.08,-2.02,z*.08)
  for(const [s,e,width] of [[start,end,.011],[start,new U(x*.3,.36,z*.3),.026]]){
   const dir=e.clone().sub(s),mesh=new J(new um(width,width,dir.length(),4),new X({color:0x273338}))
   mesh.position.copy(s).lerp(e,.5);mesh.quaternion.setFromUnitVectors(new U(0,1,0),dir.normalize());g.add(mesh)
  }
 }
 g.scale.setScalar(scale);return g
}
// Signal drop shared between the local island and the authoritative Kestrel match.
function infinityCargo(scene){
 const node=new G(),b=new x9()
 b.box(0,.53,0,1.38,1.03,1.12,0x245267)
 for(let d of [-1,1]){
  b.box(.45*d,.57,0,.114,1.08,1.16,0xe19c4c)
  b.box(0,.55,d*.592,.42,.31,.035,0xe2ded1)
  b.box(0,.55,d*.615,.25,.07,.021,0x943525)
  b.box(0,.55,d*.618,.07,.22,.021,0x943525)
  b.box(0,.53+.5*d,0,1.46,.096,1.21,0x162435)
 }
 node.add(b.build('Infinity rescue cache',new X({roughness:.6,metalness:.32}),true))
 const canopy=infinityCanopy(1.42);canopy.position.y=3.82;node.add(canopy)
 const smoke=new rp(new Tg(1,1),new yd({transparent:true,opacity:.17,depthWrite:false,color:0xff632d}),12),o=new wc()
 smoke.frustumCulled=false;node.add(smoke);scene.add(node);node.visible=false
 let flying=false,landed=false
 return (v,time,dist)=>{
  node.visible=!!v&&!v.open&&v.height<44
  if(!node.visible)return
  node.position.set(v.x,(v.y||0)+v.height,v.z)
  canopy.visible=v.height>.06
  if(!flying&&canopy.visible){infinitySound.fx(2,dist);flying=true}
  if(!landed&&!canopy.visible){landed=true;infinitySound.fx(0,dist)}
  node.rotation.y=v.height>0?Math.sin(time*.002)*.2:0
  smoke.visible=!canopy.visible
  if(!smoke.visible)return
  for(let i=0;i<12;i++){
   const a=(i/12+time*.00021)%1
   o.position.set(-.5+a*2.3+Math.sin(a*12+time*.002)*a*.46,1+a*7.2,Math.cos(a*13+time*.001)*.36)
   o.scale.setScalar(.19+Math.sin(a*2.8)*.59);o.updateMatrix();smoke.setMatrixAt(i,o.matrix)
  }
  smoke.instanceMatrix.needsUpdate=true
 }
}
// Pick a verified, reachable loot position outside building footprints. Remain on
// the game's existing loot path, so auto-pickup and backpack checks agree.
function infinityRescue(game){
 if(!game.br||!['suryagarh','ember_coast'].includes(game.config.mapId))return null
 const crate=infinityCargo(game.scene),player=game.player
 let start=null,drop=null,pick=null,complete=false
 const host=game.container,tip=document.createElement('div')
 tip.className='infSignal';tip.hidden=true;host.append(tip)
 return {tick(){
  if(!player||!player.alive||player.dropState!=='landed'||complete){tip.hidden=true;return}
  const at=player.position
  if(start===null){
   start=game.stepTime
   const targets=game.world.lootSpots.filter(q=>q.position&&q.position.distanceTo(at)>13&&q.position.distanceTo(at)<160)
   targets.sort((a,b)=>Math.abs(a.position.distanceTo(at)-46)-Math.abs(b.position.distanceTo(at)-46))
   const target=targets.find(q=>!game.world.obstacles.some(o=>inside8(o,q.position.x,q.position.z,1.2)))||targets[0]
   if(!target){complete=true;return}
   drop={x:target.position.x,z:target.position.z,y:target.position.y,height:44,open:false}
  }
  const sec=game.stepTime-start
  if(sec<4||!drop)return
  const dist=dist8(at,drop)
  drop.height=Math.max(0,43.9-(sec-4)*4.7)
  if(drop.height===0&&!pick){
   game.spawnPickup(new U(drop.x,drop.y,drop.z),'supply_drop','Infinity cache · Blue Draco','ak47_blue_draco')
   pick=game.world.lootSpots.at(-1)
   pick.rarity='mythic'
  }
  drop.open=!!pick?.collected
  crate(drop,game.stepTime*1000,dist)
  const bearing=(Math.atan2(drop.x-at.x,drop.z-at.z)-player.yaw)
  const side=Math.sin(bearing),dir=Math.cos(bearing)<-.68?'Behind':Math.abs(side)<.2?'Ahead':side>0?'Left':'Right'
  if(drop.open){complete=true;infinitySound.fx(0);tip.hidden=true;return}
  tip.hidden=!!game.paused||player.isAiming||dist>250
  const str=(drop.height?'Incoming':'Supply')+'  ·  '+dir+'  '+Math.round(dist)+' m'
  if(tip.textContent!==str)tip.textContent=str
 },dispose(){tip.remove()}}
}
// Bounded chip system shared by ice and breakable transport cases.
function infinitySplinters(scene){
 const bits=new rp(new Y(1,1,1),new X({roughness:.73}),48),o=new wc(),color=new K()
 const particles=Array.from({length:48},()=>({ttl:0}));let idx=0
 bits.frustumCulled=false;scene.add(bits);bits.visible=false
 return {burst(x,z,ice){
  for(let j=0;j<18;j++){
   const a=j*2.4,v=1.6+Math.random()*3
   Object.assign(particles[idx++%48],{x,y:.44+Math.random()*1.1,z,dx:v*Math.sin(a),dy:2+Math.random()*3,dz:v*Math.cos(a),ttl:.68+Math.random()*.58,ice})
  }
 },tick(dt){
  let count=0
  for(const q of particles){
   if((q.ttl-=dt)<=0)continue
   q.x+=dt*q.dx;q.z+=dt*q.dz;q.dy-=dt*15;q.y+=dt*q.dy
   if(q.y<.05){q.y=.05;q.dy*=-.24;q.dx*=.56;q.dz*=.56}
   o.position.set(q.x,q.y,q.z);o.scale.set(.06,.19,.054).multiplyScalar(Math.min(1,q.ttl*5))
   o.rotation.set(q.ttl*q.dx*2,q.ttl*4,q.dy);o.updateMatrix()
   bits.setMatrixAt(count,o.matrix);bits.setColorAt(count++,color.setHex(q.ice?0xa7e1f2:0xc69152))
  }
  bits.count=count;bits.visible=!!count
  if(count){bits.instanceMatrix.needsUpdate=true;bits.instanceColor.needsUpdate=true}
 }}
}

// Original transport, coordinated with the actual server flight and exit position.
function infinityTransport(){
 const g=new G(),frame=new x9()
 const body=new X({roughness:.55,metalness:.46,color:0x7c8992})
 function tube(z,len,r1,r2,mat){
  const m=new J(new um(r1,r2,len,24),mat);m.rotation.x=Math.PI/2;m.position.z=z;g.add(m);return m
 }
 tube(.35,9.6,1.46,1.49,body);tube(-6,3.2,1.49,.55,body).position.y=.38
 tube(5.85,1.44,.98,1.46,body);tube(6.91,.7,.21,1,new X({roughness:.33,color:0x2e424f}))
 const trim=0xd7954a,grey=0x5c6b76,dark=0x253440
 for(const side of [-1,1]){
  for(let i=0;i<16;i++)frame.box(side*(1+i*.62),.99,.62-i*.1,.64,.32-i*.009,4.4-i*.168,grey)
  frame.box(10.56*side,1.05,-1,.16,.52,1.9,trim)
  for(let j=0;j<8;j++)frame.box(side*1.43,.25,3.6-j*.96,.12,.39,.39,dark)
  for(let z of [3.7,7.2]){
   const motor=tube(1.12,3.96,.79,.61,body);motor.position.x=side*z
   const front=tube(3.115,.12,.71,.71,new X({color:dark}));front.position.x=side*z
   const hub=tube(-.92,.22,.47,.53,new X({color:dark}));hub.position.x=side*z
   frame.box(side*z,.01,3.21,.3,.3,.23,trim)
  }
  frame.box(side*1.92,1.16,-6.72,3.94,.19,1.7,grey)
  frame.box(side*.5,1.07,5.57,.89,.26,1.17,dark)
  frame.box(side*3.72,1.22,-6.72,.23,.3,1.76,trim)
 }
 for(let j=0;j<12;j++)frame.box(0,1+j*.26,-5.94-j*.121,.31,.27,2.48-j*.11,j===11?trim:grey)
 g.add(frame.build('Cairn • transport',new X({roughness:.61,metalness:.41}),true));return g
}
function infinityJeep(scene,index){
 const g=new G(),b=new x9(),wheels=[]
 const paint=[0x49554c,0x936343,0x526479,0x6a634d][index%4],iron=0x253137,frame=0x1a252a
 b.box(0,.73,0,1.92,.62,3.9,paint);b.box(0,.42,0,1.49,.35,3.18,iron)
 b.box(0,1.05,1.27,1.91,.17,1.35,paint);b.box(0,1.43,.02,1.76,.78,1.56,0x203747)
 b.box(0,1.88,0,1.96,.16,1.86,paint)
 if(index%2)b.box(0,1.34,-1.28,1.81,.84,1.09,paint)
 else b.box(0,1.05,-1.34,1.7,.05,1.23,iron)
 for(let j=-3;j<=3;j++)b.box(j*.136,.87,1.98,.085,.32,.09,frame)
 for(const d of [-1,1]){
  b.box(.92*d,.4,0,.16,.14,3.44,frame)
  b.box(.9*d,1.09,-1.36,.14,.38,1.21,paint)
  b.box(.81*d,.8,-1.96,.21,.25,.12,0xd85739)
  b.box(.72*d,.91,1.98,.33,.22,.14,0xffedbb)
  b.box(1.06*d,1.48,.64,.28,.17,.14,iron)
  b.box(0,.58,2*d,2.1,.19,.23,frame)
  b.box(.68*d,2.03,0,.09,.105,1.85,frame)
  for(const z of [-1,1]){
   b.box(.88*d,1.46,z*.77,.13,.86,.13,paint)
   b.box(.96*d,1,z*1.25,.39,.15,1.25,iron)
   const tire=new G(),rim=new x9()
   for(const [w,r,c] of [[.39,.45,0x1b2222],[.414,.255,0x737878],[.433,.115,frame]]){
    const m=new J(new um(r,r,w,16),new X({color:c,roughness:.78}));m.rotation.z=Math.PI/2;tire.add(m)
   }
   rim.box(.217*d,0,0,.015,.416,.037,frame)
   rim.box(.217*d,0,0,.015,.037,.416,frame)
   tire.add(rim.build('wheel hub',new X({roughness:.67})));tire.position.set(1*d,.46,z*1.25);g.add(tire);wheels.push(tire)
  }
 }
 g.add(b.build('Rake • field truck',new X({metalness:.34,roughness:.59}),true))
 vehicleVariant87(g,'jeep',index);scene.add(g)
 let last=0,angle=0
 return (v,time)=>{
  const dt=Math.min(.1,(time-last)/1000);last=time
  const turn=Math.max(-.36,Math.min(.36,(v.yaw-g.rotation.y)*5))
  g.position.set(v.x,.025*Math.cos(time*.016)*Math.min(1,Math.abs(v.speed)*.1),v.z)
  g.rotation.y=v.yaw;angle+=v.speed*dt/.45
  for(const t of wheels){t.rotation.x=angle;if(t.position.z>0)t.rotation.y=turn}
 }
}

// Camera preferences are local. They never modify server spread or aim direction.
const infinityPrefs={scope:1,distance:3.15}
try{
 const pref=JSON.parse(localStorage.getItem('infinityCamera')||'{}')
 if([1,2,4].includes(pref.scope))infinityPrefs.scope=pref.scope
 if([2.6,3.15,4].includes(pref.distance))infinityPrefs.distance=pref.distance
}catch{}
function infinitySet(key,opts){
 infinityPrefs[key]=opts[(opts.indexOf(infinityPrefs[key])+1)%opts.length]
 try{localStorage.setItem('infinityCamera',JSON.stringify(infinityPrefs))}catch{}
}
function infinityProfile({account}){
 const [stats,show]=_.useState(null)
 _.useEffect(()=>{
  if(!account)return
  let live=true
  fetch('/api/profile',{cache:'no-store',credentials:'same-origin'}).then(r=>r.ok?r.json():null).then(d=>{if(live&&d?.profile)show(d.profile)}).catch(()=>{})
  return ()=>{live=false}
 },[account])
 return account&&stats?_.createElement('small',{className:'infStats'},'Quick duel   ·   '+stats.matches+' played   ·   '+stats.wins+' wins   ·   '+stats.kills+' KO'):null
}
// An orthographic tactical map using the shared obstacle list, including permanent damage.
function infinityRadar({g,me}){
 const H=_.createElement,ref=_.useRef(null),[full,open]=_.useState(false),[pin,mark]=_.useState(null)
 const blocks=_.useMemo(()=>island8().boxes,[])
 _.useEffect(()=>{
  const key=e=>{if(e.code==='KeyM'&&!e.repeat)open(on=>!on);if(e.code==='Escape')open(false)}
  window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)
 },[])
 _.useEffect(()=>{
  const canvas=ref.current;if(!canvas)return
  const t=canvas.getContext('2d'),size=canvas.width
  const X=x=>100-x,Z=z=>100-z
  function disc(x,z,r,c,line=false){
   t.beginPath();t.arc(X(x),Z(z),r,0,Math.PI*2)
   if(line){t.strokeStyle=c;t.stroke()}else{t.fillStyle=c;t.fill()}
  }
  t.setTransform(size/200,0,0,size/200,0,0)
  t.fillStyle='#103849';t.fillRect(0,0,200,200)
  disc(0,0,91,'#93876a');disc(0,0,85,'#455644')
  t.lineWidth=full?1.65:2.1
  disc(0,0,54,'#a39a84',true)
  t.save();t.translate(100,100);t.strokeStyle='#a39a84'
  for(let i=0;i<4;i++){t.beginPath();t.moveTo(0,-74);t.lineTo(0,74);t.stroke();t.rotate(Math.PI/4)}
  t.restore()
  for(const b of blocks){
   if(g.broken?.includes(b.id))continue
   t.fillStyle=b.kind==='tree'?'#243f33':b.kind==='crate'?'#ac784e':'#ced2cd'
   t.fillRect(X(b.maxX),Z(b.maxZ),b.maxX-b.minX,b.maxZ-b.minZ)
  }
  for(const v of g.vehicles)disc(v.x,v.z,full?1.34:1.8,'white')
  t.beginPath();t.rect(0,0,200,200);t.arc(X(g.zx),Z(g.zz),g.zone,0,Math.PI*2);t.fillStyle='rgba(47,112,177,.38)';t.fill('evenodd')
  t.lineWidth=full?.65:1.7;disc(g.zx,g.zz,g.zone,'#a6f5ff',true)
  if(me.air==='plane'){t.setLineDash([2,2]);t.strokeStyle='#ffcd79';t.beginPath();t.moveTo(100,184);t.lineTo(100,16);t.stroke();t.setLineDash([])}
  if(full){
   t.font='bold 5px system-ui';t.textAlign='center';t.shadowColor='#101c22';t.shadowBlur=4;t.fillStyle='white'
   for(const [label,x,z] of [['Breakwater',0,67],['Turbines',-52,8],['Exchange',0,-20],['Harbor',52,-5],['South pier',2,-66]])t.fillText(label,X(x),Z(z))
   t.shadowBlur=0
  }
  if(!g.supply.open&&g.supply.height<44){disc(g.supply.x,g.supply.z,4,'#ff7341');disc(g.supply.x,g.supply.z,2,'#ffffff')}
  for(const p of g.players)if(p.hp&&p.team===me.team&&p.id!==me.id)disc(p.x,p.z,3,'#5afde6')
  if(pin){disc(pin.x,pin.z,4,'#fff',true);disc(pin.x,pin.z,2,'#ffbe34')}
  t.translate(X(me.x),Z(me.z));t.rotate(-me.yaw)
  t.beginPath();t.moveTo(0,-6);t.lineTo(-4,5);t.lineTo(0,3);t.lineTo(4,5);t.closePath();t.fillStyle='#ffc568';t.fill();t.strokeStyle='#171e2d';t.lineWidth=.7;t.stroke()
 },[g.frame,full,pin])
 const point=e=>{
  if(!full){open(true);return}
  const r=ref.current.getBoundingClientRect(),q={x:100-(e.clientX-r.left)*200/r.width,z:100-(e.clientY-r.top)*200/r.height}
  if(Math.hypot(q.x,q.z)<89)mark(q)
 }
 return H('div',{className:full?'infMap infFull':'infMap'},
  full&&H('strong',null,'KESTREL KEY'),
  H('button',{onClick:point,'aria-label':full?'Set waypoint':'Tactical map'},H('canvas',{width:full?768:192,height:full?768:192,ref})),
  H('small',null,(g.zoneStage%2?'Closing ':'Zone ')+g.change+'s'+(pin?' · '+Math.round(dist8(me,pin))+'m':'')),
  full&&H('div',{},H('button',{onClick:()=>mark(null)},'Clear pin'),H('button',{onClick:()=>open(false)},'Close')))
}
