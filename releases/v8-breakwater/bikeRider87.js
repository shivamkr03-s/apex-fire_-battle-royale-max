// Original fictional-game vehicle presentation, scoped to the existing rig.
// Mounting does not clone or replace an avatar and does not change collision,
// vehicle durability, movement, combat, or world physics.
function bikeSeatLayout87(detail){
 return detail
  ?{hip:[0,1.13,-.33],lean:.62,hand:[.245,1.24,.43],ankle:[.31,.55,-.13]}
  :{hip:[0,1.06,-.37],lean:.58,hand:[.245,1.15,.39],ankle:[.28,.49,-.12]}
}
function seatChain87(root,first,second,end,target,pole,orientation){
 if(!first?.parent||!second||!end)return
 const a=second.position.length(),b=end.position.length()
 if(a<.08||b<.08)return
 root.updateWorldMatrix(true,true)
 const parent=first.parent,point=parent.worldToLocal(root.localToWorld(new U(...target))).sub(first.position)
 const d=point.length(),u=d>1e-6?point.clone().divideScalar(d):new U(0,-1,0)
 const len=Math.max(Math.abs(a-b)+.004,Math.min(a+b-.004,d)),p=(a*a-b*b+len*len)/(2*len)
 const q=Math.sqrt(Math.max(0,a*a-p*p))
 const basis=new U(...pole).applyQuaternion(root.getWorldQuaternion(new ns())).applyQuaternion(parent.getWorldQuaternion(new ns()).invert())
 basis.addScaledVector(u,-basis.dot(u))
 if(basis.lengthSq()<1e-6){basis.set(Math.abs(u.x)<.8?1:0,0,Math.abs(u.x)<.8?0:1);basis.addScaledVector(u,-basis.dot(u))}
 basis.normalize()
 const one=u.clone().multiplyScalar(p).addScaledVector(basis,q),two=u.clone().multiplyScalar(len).sub(one)
 first.quaternion.setFromUnitVectors(second.position.clone().normalize(),one.normalize())
 second.quaternion.setFromUnitVectors(end.position.clone().normalize(),two.normalize().applyQuaternion(first.quaternion.clone().invert()))
 root.updateWorldMatrix(true,true)
 end.quaternion.copy(end.parent.getWorldQuaternion(new ns()).invert().multiply(root.getWorldQuaternion(new ns())).multiply(new ns().setFromEuler(new sc(...orientation))))
}
function applyBikeSeat87(rig,detail=false,mount=null){
 if(!rig?.root||!rig.hips||!rig.torso)return false
 const bob=mount?.seat||0
 const p=mount?{hip:[0,1.693+bob,-.178],lean:.21+Math.abs(mount.speed||0)*.017,hand:[.20,1.864+bob,.342],ankle:[.356,.863+bob,.071]}:bikeSeatLayout87(detail)
 rig.hips.position.set(...p.hip);rig.hips.rotation.set(0,0,0)
 rig.torso.rotation.set(p.lean,0,0);rig.head?.rotation.set(-p.lean*.74,0,0)
 const q=rig.weaponMount;if(q)q.visible=false
 if(rig.contactShadow)rig.contactShadow.visible=false
 for(const side of [-1,1]){
  const n=side>0?'left':'right'
  const hand=rig.hips.getObjectByName(n+'Hand')
  seatChain87(rig.root,rig[n+'Arm'],rig[n+'Forearm'],hand,[p.hand[0]*side,p.hand[1],p.hand[2]],[side*.85,-1,-.23],[-.39,side*.16,0])
  seatChain87(rig.root,rig[n+'Leg'],rig[n+'Shin'],rig[n+'Ankle'],[p.ankle[0]*side,p.ankle[1],p.ankle[2]],[side*.52,0,1],[0,side*.09,0])
  for(let k=0;k<4;k++){const joint=rig.hips.getObjectByName(n+'Grip'+k);if(joint)joint.rotation.x=-.42-k*.055}
 }
 rig.galleryHandWeight=1
 rig.root.updateWorldMatrix(true,true);rig.visualPose?.()
 return true
}
function syncBikeRider87(actor,vehicle){
 const rig=actor?.rig,group=vehicle?.group
 if((vehicle?.type!=='moto'&&vehicle?.type!=='horse')||vehicle.driverId!==actor?.id||actor?.vehicleId!==vehicle.id||!actor.alive||!rig?.root||!group)return false
 const r=rig.root,parent=r.parent,position=group.getWorldPosition(new U()),quaternion=group.getWorldQuaternion(new ns())
 if(parent){parent.worldToLocal(position);quaternion.premultiply(parent.getWorldQuaternion(new ns()).invert())}
 r.position.copy(position);r.quaternion.copy(quaternion);r.visible=true
 r.userData.bikeRider87=true
 const detailed=String(group.userData.vehicleVisual??'').startsWith('cc0-moto-')
 return applyBikeSeat87(rig,detailed,vehicle.type==='horse'?vehicle:null)
}
function releaseBikeRider87(actor){
 const rig=actor?.rig
 if(!rig?.root?.userData.bikeRider87)return
 const r=rig.root;r.userData.bikeRider87=false;r.rotation.set(0,actor.yaw||0,0)
 if(actor.position)r.position.copy(actor.position)
 r.visible=!!actor.alive&&actor.dropState!=='in_plane'
 rig.hips.rotation.set(0,0,0)
 if(rig.weaponMount)rig.weaponMount.visible=!!actor.alive&&!actor.knocked
 if(rig.contactShadow)rig.contactShadow.visible=!!actor.alive
 rig.galleryHandWeight=0
}
// Unlimited endurance removes the old fictional fuel cutoff. Do not alter
// the existing acceleration limits, steering, braking, obstruction or HP.
function vehicleDrive87(speed,maxSpeed,input,dt){
 return Math.max(-10,Math.min(maxSpeed,speed+input*18*dt))
}
// Original geometry variants use the game's already-authorized base models.
// Accessories remain within the existing visual footprint/collision rules.
const fleet87={moto:0,jeep:0}
function vehicleVariant87(group,type,index){
 if(type!=='moto'&&type!=='jeep')return
 const variant=(Number.isInteger(index)?index:fleet87[type]++)%3
 if(!variant){group.userData.variant87=type==='moto'?'Sport':'Trail 4x4';return}
 const g=new G();g.name='vehicle-variant87'
 const primary=new X({color:variant===1?0x2d6874:0xd49548,metalness:.48,roughness:.38})
 const rubber=new X({color:0x202a2c,metalness:.1,roughness:.82})
 const metal=new X({color:0x9bafad,metalness:.73,roughness:.48})
 const glass=new X({color:0x35535e,metalness:.3,roughness:.27})
 const lamp=new X({color:0xddedda,emissive:0x647c62,emissiveIntensity:.5,roughness:.4})
 const mesh=(geometry,material,x,y,z,rx=0,rz=0)=>{const m=new J(geometry,material);m.position.set(x,y,z);m.rotation.set(rx,0,rz);m.receiveShadow=true;g.add(m);return m}
 const box=(w,h,l,m,x,y,z,rx=0,rz=0)=>mesh(new Y(w,h,l),m,x,y,z,rx,rz)
 if(type==='moto'){
  // The seat bridges the fallback visual and the detailed CC0 model.
  box(.35,.10,.46,rubber,0,.94,-.30)
  if(variant===1){
   for(const side of [-1,1]){box(.23,.28,.44,primary,side*.34,.91,-.64,0,side*.06);box(.235,.055,.45,metal,side*.34,1.06,-.64)}
   box(.39,.31,.055,glass,0,1.24,.62,-.32);box(.36,.045,.35,metal,0,.92,-.94)
   group.userData.variant87='Expedition Touring'
  }else{
   box(.37,.22,.35,primary,0,1.03,-.77);box(.38,.045,.35,metal,0,1.145,-.77)
   for(const side of [-1,1])box(.09,.39,.12,primary,side*.15,.63,.72,-.18)
   box(.28,.06,.23,lamp,0,1.06,.82,-.18)
   group.userData.variant87='Urban Dualsport'
  }
 }else if(variant===1){
  for(const side of [-1,1]){box(.08,.09,1.36,metal,side*.68,1.98,-.41);box(.12,.20,.99,primary,side*.82,1.01,-1.10)}
  box(1.4,.11,.16,metal,0,1.99,.25)
  for(let j=-2;j<=2;j++)box(.23,.13,.08,lamp,j*.26,2.10,.25)
  group.userData.variant87='Utility Response'
 }else{
  box(1.52,.13,.87,metal,0,1.99,-1.02);box(1.25,.27,.65,primary,0,2.15,-1.02)
  const spare=mesh(new um(.31,.31,.18,12),rubber,0,1.08,-1.94,Math.PI/2)
  mesh(new um(.16,.16,.185,12),metal,0,1.08,-1.95,Math.PI/2)
  box(.31,.05,.95,primary,.52,.36,.06);box(.31,.05,.95,primary,-.52,.36,.06)
  group.userData.variant87='Trail Expedition'
 }
 group.add(g);return g
}
