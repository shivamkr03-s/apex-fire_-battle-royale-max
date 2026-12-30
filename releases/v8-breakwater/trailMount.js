// Local field transport. Server rooms retain their independent authoritative fleet.
function trailSpawn(world,player,angle=0){
 const radius=world.arenaRadius||92
 for(const d of [6.4,9,12,15,19,24,30,39,48,62]){
  for(let i=0;i<16;i++){
   const theta=(d>12?Math.atan2(-player.x,-player.z):angle+.22)+(i%2?-1:1)*Math.ceil(i/2)*Math.PI/8
   const x=player.x+Math.sin(theta)*d,z=player.z+Math.cos(theta)*d
   const y=horseGround87(world,x,z)
   if(y==null||Math.hypot(x,z)>radius-4||Math.abs(player.y-y)>2.3)continue
   if(!horseClear87(world.obstacles,x,z,y,1.8)||!fleetClear9({type:'horse'},{x,y,z},[...world.vehicles,...(world.wildlifeFleet9??[])],.65))continue
   if([[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>Math.abs((horseGround87(world,x+a,z+b)??-500)-y)>.32))continue
   return {x,y,z,yaw:theta+1.22}
  }
 }
 return null
}
function trailStride(speed){
 const a=Math.abs(speed),weight=V.smoothstep(a,0,1.3)
 return {weight,rate:Math.sign(speed)*(.52+Math.min(1.48,a*.34)+V.smoothstep(a,4,11)*.97),gait:a<.24?'Stand':a<3?'Walk':a<7?'Trot':'Gallop'}
}
function trailDrive(speed,input,dt){
 // A light rein pull controls backing. Releasing the stick eases to a halt.
 const goal=input<0?2.2*input:11*input
 return V.damp(speed,goal,input<0?3.9:1.75,dt)
}
function trailStepSound(speed){
 if(typeof pM==='undefined'||!pM.ctx||!pM.sfxBus||pM.muted||pM.ctx.state!=='running')return
 const ctx=pM.ctx,t=ctx.currentTime
 for(const [delay,f,h] of [[0,164,.095],[.042,415,.04]]){
  const o=ctx.createOscillator(),g=ctx.createGain()
  o.type='triangle';o.frequency.setValueAtTime(f+speed*1.4,t+delay)
  o.frequency.exponentialRampToValueAtTime(f*.49,t+delay+.052)
  g.gain.setValueAtTime(.0001,t);g.gain.setValueAtTime(h,t+delay+.002)
  g.gain.exponentialRampToValueAtTime(.0001,t+delay+.079)
  o.connect(g).connect(pM.sfxBus);o.start(t+delay);o.stop(t+delay+.087)
  o.onended=()=>{o.disconnect();g.disconnect()}
 }
}
function trailSaddle(){
 const parts=new tS(16)
 const leather=0x48291b,strap=0x251d19,wool=0x373f39,bronze=0xba8951
 parts.oval(wool,0,1.465,-.167,.357,.105,.388)
 parts.oval(leather,0,1.519,-.18,.31,.088,.31)
 parts.oval(strap,0,1.57,-.39,.262,.096,.082)
 parts.oval(leather,0,1.57,.061,.25,.106,.09)
 for(let s of [-1,1]){
  parts.pad(wool,.298*s,1.311,-.162,.069,.348,.7,.13*s)
  parts.pad(leather,.336*s,1.25,-.4,.146,.25,.23,.09*s)
  parts.pad(strap,.342*s,1.298,-.396,.16,.066,.24)
  parts.pad(bronze,.424*s,1.288,-.4,.012,.056,.043)
  parts.pad(leather,.336*s,1.138,.003,.035,.66,.054)
  parts.pad(bronze,.345*s,.817,.036,.102,.025,.151)
 }
 const root=new G(),m=parts.mesh(root,.72,.09);m.castShadow=true;m.receiveShadow=true
 return root
}
function trailMount(game){
 if(!game.br&&game.config.mode!=='training')return null
 const world=game.world,screen=game.renderer?.domElement,hero=game.player
 const hint=document.createElement('div')
 hint.className='trail-tag';hint.hidden=true
 game.container.appendChild(hint)
 const marker=new U()
 let disposed=false,mount=null,idle,walk,mixer,saddle,loaded=null,next=0,lastHoof=-1
 new v8().setMeshoptDecoder(y5).loadAsync(horseAsset87).then(g=>{
  if(disposed){ck(g.scene);return}
  loaded=g
 }).catch(()=>{if(screen&&!disposed)screen.dataset.trailMount='unavailable'})
 function spawn(where){
  const mesh=loaded.scene,group=new G()
  const box=new xl().setFromObject(mesh,true),center=box.getCenter(new U()),scale=2.10/box.getSize(new U()).y
  mesh.scale.setScalar(scale);mesh.position.set(-center.x*scale,.018-box.min.y*scale,-center.z*scale)
  mesh.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false}})
  group.name='Montane • trail horse';saddle=trailSaddle();group.add(mesh,saddle)
  const position=new U(where.x,where.y,where.z)
  group.position.copy(position);group.rotation.y=where.yaw
  mixer=new mv(mesh)
  idle=mixer.clipAction(loaded.animations.find(c=>c.name==='Idle')).play()
  walk=mixer.clipAction(loaded.animations.find(c=>c.name==='Walk')).play();walk.setEffectiveWeight(0)
  mount={group,id:'trail-mount',type:'horse',position,yaw:where.yaw,health:280,maxHealth:280,maxSpeed:11,radius:1.17,driverId:null,speed:0,wheels:[],seat:0,gait:'Stand'}
  world.group.add(group);world.vehicles.push(mount)
  if(screen)screen.dataset.trailMount='ready'
 }
 return {tick(delta){
  if(!loaded||disposed||!hero.alive){hint.hidden=true;return}
  if(!mount){
   if(hero.dropState!=='landed'||hero.vehicleId||game.stepTime<next)return
   const where=trailSpawn(world,hero.position,hero.yaw)
   if(!where){next=game.stepTime+3;return}
   spawn(where)
  }
  const active=mount.driverId===hero.id,dist=mount.position.distanceTo(hero.position)
  mount.group.visible=mount.health>0&&(active||dist<100)
  hint.hidden=true
  if(!mount.group.visible)return
  if(!active&&!hero.vehicleId&&dist>=4.2&&dist<64&&!hero.isAiming){
   marker.copy(mount.position);marker.y+=2.65;marker.project(game.camera)
   if(Math.abs(marker.x)<.94&&Math.abs(marker.y)<.86&&marker.z>-1&&marker.z<1){
    hint.style.left=(50+marker.x*50)+'%';hint.style.top=(50-marker.y*50)+'%'
    hint.textContent='HORSE  ·  '+Math.round(dist)+' m';hint.hidden=false
   }
  }
  const dt=V.clamp(delta,0,.1),{rate,gait,weight}=trailStride(mount.speed)
  mount.gait=gait
  idle.setEffectiveWeight(1-weight);walk.setEffectiveWeight(weight);walk.setEffectiveTimeScale(rate)
  mixer.update(dt)
  const f=walk.time/walk.getClip().duration
  mount.seat=Math.sin(4*Math.PI*f)*weight*(.018+.002*Math.abs(mount.speed))
  saddle.position.y=mount.seat
  if(active&&weight>.65&&Math.floor(f*2)!==lastHoof){lastHoof=Math.floor(f*2);trailStepSound(Math.abs(mount.speed))}
  const value=active?gait:'ready'
  if(screen&&screen.dataset.trailMount!==value)screen.dataset.trailMount=value
 },dispose(){
  if(disposed)return
  disposed=true;hint.remove()
  if(mount){
   const i=world.vehicles.indexOf(mount);if(i>=0)world.vehicles.splice(i,1)
   mixer.stopAllAction();mixer.uncacheRoot(loaded.scene)
   mount.group.removeFromParent();ck(mount.group)
  }else if(loaded)ck(loaded.scene)
  if(screen)delete screen.dataset.trailMount
 }}
}
