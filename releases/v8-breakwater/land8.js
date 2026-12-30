function world8(preset,soft){
 const group=new G(),data=island8(),obstacles=data.boxes;obstacles.limit=88
 const coastTick=infinityScenery(group,data,preset,soft)
 return {group,obstacles,coastTick}
}
function vehicles8(scene){
 const plane=infinityTransport(),cargo=infinityCargo(scene)
 const ring=new J(new um(1,1,10,100,1,true),new yd({side:2,transparent:true,color:0x44def4,opacity:.19,depthWrite:false}))
 ring.position.y=5
 const loot=new rp(new Y(.67,.64,.67),new X({color:0xffffff,emissive:0x171717}),island8().loot.length+32),pose=new wc()
 const cars=island8().vehicles.map((_,i)=>infinityJeep(scene,i))
 const chute=infinityCanopy()
 scene.add(plane,ring,loot,chute);loot.frustumCulled=false
 return (h,p,time)=>{
  plane.position.set(0,45,h.plane);plane.visible=h.plane<83.9
  chute.visible=p.air==='chute';chute.position.set(p.x,p.y+3.5,p.z)
  ring.position.set(h.zx,5,h.zz);ring.scale.set(h.zone,1,h.zone);cargo(h.supply,time,dist8(p,h.supply));loot.count=h.loot.length
  h.loot.forEach((q,i)=>{pose.scale.set(q.type==='rifle'?1.3:.61,q.type==='vest'?1:.52,.55)
   loot.setColorAt(i,new K(({rifle:0xf3c67f,kit:0x55ffd4,vest:0x74acff,wall:0xaeeeff})[q.type]))
   pose.position.set(q.x,.58+.14*Math.sin(i+time*.003),q.z);pose.rotation.y=time*.001;pose.updateMatrix();loot.setMatrixAt(i,pose.matrix)})
  loot.instanceMatrix.needsUpdate=true;if(loot.instanceColor)loot.instanceColor.needsUpdate=true
  for(const v of h.vehicles)cars[v.id-1](v,time)
 }
}
function effects8(scene,world){
 const boxes=world.obstacles.slice(),limit=world.obstacles.limit||39,walls=new Map(),pool=new MeridianBrass(scene)
 const chips=infinitySplinters(scene),breakable=new Map()
 let was=null,ear=null
 world.group.traverse(o=>{if(o.userData.breakableId)breakable.set(o.userData.breakableId,o)})
 const hint=new J(new Y(4.6,2.25,.5),new yd({color:0x89ebff,transparent:true,opacity:.4,depthWrite:false}))
 const flash=new J(new Tg(.083,0),new yd({color:0xffc360})),impact=new J(new Tg(.068,0),new yd({color:0xffdfab})),light=new x0(0xbcd8ff,1.6)
 light.position.set(8,11,-12);scene.add(hint,flash,impact,light)
 let flare=0,lastStep=0
 function pose(obj,w){obj.position.set((w.minX+w.maxX)/2,0,(w.minZ+w.maxZ)/2);obj.rotation.y=w.maxZ-w.minZ>2?Math.PI/2:0}
 return {
  hit(p){
   const {x,y,z,yaw}=p;pool.emit({...p,position:new U(x,y,z),isCrouching:p.crouch},Ej[p.slot].category)
   flash.position.set(x+Math.sin(yaw)*.9-.19*Math.cos(yaw),y+(p.crouch?1:1.4)+Math.sin(p.pitch),z+Math.cos(yaw)*.9+.19*Math.sin(yaw))
   if(p.impact)impact.position.copy(p.impact);flare=performance.now()+90
  },
  update(h,me,show,t,time,moving){
   ear=me;chips.tick(t);pool.step(t);impact.visible=flash.visible=time<flare;hint.visible=show&&me.hp>0&&!me.air
   if(hint.visible){pose(hint,wall8(me,'hint'));hint.position.y=1.13}
   if(moving&&time-lastStep>330&&me.hp&&!me.car&&!me.air&&me.y<.05&&!h.countdown){lastStep=time;pM.playFootstep()}
  },
  sync(h){
   if(h.broken&&was!==h.broken.length){
    for(const [id,obj] of breakable){
     if(obj.visible&&h.broken.includes(id)&&was!==null&&ear){chips.burst(obj.position.x,obj.position.z,false);infinitySound.fx(1,dist8(ear,obj.position))}
     obj.visible=!h.broken.includes(id)
    }
    was=h.broken.length
   }
   for(const [id,obj] of walls)if(!h.walls.some(w=>w.id===id)){chips.burst(obj.position.x,obj.position.z,true);if(ear)infinitySound.fx(3,dist8(ear,obj.position));scene.remove(obj);ck(obj);walls.delete(id)}
   for(const w of h.walls){
    if(!walls.has(w.id)){const obj=iF('A','glacial_crest',true);pose(obj,w);obj.scale.set(1.25,1,.61);scene.add(obj);walls.set(w.id,obj);pM.playGlooWall()}
    chargeLevel({id:'gloo_'+w.id,hp:w.hp,startCharge:240,mesh:walls.get(w.id)})
   }
   world.obstacles=(h.broken?.length?boxes.filter(o=>!h.broken.includes(o.id)):boxes).concat(h.walls);world.obstacles.limit=limit
  },close(){pool.close()}
 }
}
