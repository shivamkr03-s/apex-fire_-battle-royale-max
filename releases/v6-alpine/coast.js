// Terrain palette follows existing biome weights and world coordinates.
function coastPass(world){
 const sea=world.group.getObjectByName('depth-tinted-ocean')
 if(sea){
  sea.material.color.setHex(0x75dce9)
  sea.material.roughness=.22
 }
 for(const m of world.group.children){
  if(!m.userData.flightTerrainLow&&!m.userData.flightTerrainFull)continue
  const geo=m.geometry,attr=geo.attributes.color,pos=geo.attributes.position
  if(!attr)continue
  const k=new K(),green=new K(0x476831),dry=new K(0x9f975e),sand=new K(0xe4c185)
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),z=pos.getZ(i),h=pos.getY(i)
   const ridge=.5+.22*Math.sin(.045*x+.16*h)+.18*Math.sin(.017*z+.023*x)+.1*Math.cos(.08*z)
   k.fromBufferAttribute(attr,i)
   const rim=V.smoothstep(Math.hypot(x,z)/world.arenaRadius,.91,1)
   k.lerp(green,.38+.38*ridge).lerp(dry,Math.max(0,.45-ridge)).lerp(sand,rim)
   attr.setXYZ(i,k.r,k.g,k.b)
  }
  attr.needsUpdate=true
 }
}
// Single bounded dust trail for the local driver's vehicle.
function driveTrail(game,vehicle,dt){
 if(!game.drift){
  const cap=36,mat=new yd({color:0xe8cc99,transparent:true,opacity:.17,depthWrite:false})
  const mesh=new rp(new Tg(1,0),mat,cap)
  mesh.name='Wheel spray';mesh.frustumCulled=false;mesh.count=0
  game.scene.add(mesh)
  game.drift={mesh,pose:new wc(),slots:Array.from({length:cap},()=>({p:new U(),life:0})),phase:0,index:0}
 }
 const d=game.drift, speed=Math.abs(vehicle.speed)
 d.mesh.visible=true
 d.phase+=dt*speed
 if(d.phase>.58){
  d.phase%=.58
  const a=vehicle.yaw,s=Math.sin(a),c=Math.cos(a)
  for(const k of [-1,1]){
   const slot=d.slots[d.index++%d.slots.length]
   slot.p.copy(vehicle.position)
   slot.p.x+=k*c*.78-s*1.54;slot.p.z-=k*s*.78+c*1.54;slot.p.y+=.14
   slot.life=.55
  }
 }
 let count=0
 for(const slot of d.slots){
  slot.life-=dt
  if(slot.life<=0)continue
  slot.p.y+=dt*.47
  d.pose.position.copy(slot.p)
  const r=.15+.32*Math.sin(Math.PI*slot.life/.55)
  d.pose.scale.set(r,r*.61,r)
  d.pose.updateMatrix();d.mesh.setMatrixAt(count++,d.pose.matrix)
 }
 d.mesh.count=count;d.mesh.instanceMatrix.needsUpdate=true
}
