function world8(){
 const group=new G(),obstacles=island8().boxes;obstacles.limit=88
 const t=document.createElement('canvas');t.width=t.height=1536
 const ctx=t.getContext('2d');ctx.translate(768,768);ctx.scale(7.68,7.68)
 const g=ctx.createRadialGradient(0,0,10,0,0,99)
 for(const [at,col] of [[0,'#879556'],[.72,'#7c8a50'],[.85,'#b79b68'],[.9,'#ddbd86'],[.927,'#95dbd3'],[1,'#218580']])g.addColorStop(at,col)
 ctx.fillStyle=g;ctx.fillRect(-100,-100,200,200)
 let seed=18285;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<18000;i++){ctx.fillStyle=i%3?'#23462711':'#faf0a520';ctx.fillRect(rand()*200-100,rand()*200-100,rand()*2,rand()*1.2)}
 function trace(w,c,d=[]){ctx.lineWidth=w;ctx.strokeStyle=c;ctx.setLineDash(d);ctx.stroke()}
 for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(0,-72);ctx.lineTo(0,72);trace(6.6,'#a29979');trace(5.5,'#545655');trace(.1,'#f4d68e',[1.7,2.6]);ctx.rotate(Math.PI/4)}
 ctx.rotate(Math.PI);ctx.beginPath();ctx.arc(0,0,54,0,Math.PI*2);trace(6.3,'#b1a585');trace(5.5,'#484f4d');trace(.1,'#edda99',[2,2.5])
 for(let i=0;i<145;i++){const a=rand()*6.28;ctx.beginPath();ctx.arc(0,0,92.5+rand()*3,a,a+rand()*.15);trace(.08+rand()*.23,'#e5fffdb0')}
 const tex=new am(t);tex.colorSpace='srgb';tex.anisotropy=4
 const floor=new J(new Eg(200,200),new X({map:tex,roughness:.88})),sea=new J(new Eg(1600,1600),new X({color:0x167787,roughness:.28,metalness:.28}))
 floor.rotation.x=sea.rotation.x=-Math.PI/2;floor.receiveShadow=true;sea.position.y=-.11;group.add(floor,sea)
 const forms=new x9(),foliage=new rp(new Tg(1,1),new X({color:0x50763d,flatShading:true}),72),pose=new wc()
 let nth=0
 for(const o of obstacles){
  const x=(o.minX+o.maxX)/2,z=(o.minZ+o.maxZ)/2,w=o.maxX-o.minX,d=o.maxZ-o.minZ,h=o.maxY
  if(o.kind==='tree'){
   forms.box(x,h/2,z,w,h,d,0x69533b)
   for(let i=0;i<3;i++){pose.position.set(x+Math.sin(i*2),6+i*.8,z+Math.cos(i*2));pose.scale.set(2.2,2.7,2.5);pose.updateMatrix();foliage.setMatrixAt(nth++,pose.matrix)}
   continue
  }
  const crate=o.kind==='crate'
  forms.box(x,h/2,z,w,h,d,crate?0x987446:o.kind==='tower'?0x5e717b:0xc5a379)
  forms.box(x,h+.025,z,w+.03,.05,d+.03,crate?0x5a422e:0x363d43)
  for(const a of [-1,1]){
   for(let q=-1;q<2;q++)forms.box(x+q*w*.3,h*.56,z+a*d*.5,w*.17,crate?.25:1.22,.035,0x283d48)
   forms.box(x+a*w*.5,h*.4,z,.055,h*.8,d*.4,0x394451)
   for(let q of [-1,1])forms.box(x+a*(w*.5-.09),h*.5,z+q*(d*.5-.05),.17,h,.14,0x4d5053)
  }
 }
 group.add(forms.build('Kestrel Key',new X({roughness:.74}),true),foliage)
 return {group,obstacles}
}
function vehicles8(scene){
 const air=new x9()
 air.box(0,0,0,3,2.6,15,0x657990);air.box(0,.14,1,20,.4,3.6,0x415568);air.box(0,1.34,-6,1,3,2,0x232e39);air.box(0,1,-6,7,.2,1.8,0x6b7988)
 for(const k of [-7,-4,4,7])air.box(k,-.34,1,1.36,1.32,4.8,0x172331)
 const plane=air.build('Supply flight',new X({metalness:.41,roughness:.51}))
 const ring=new J(new um(1,1,10,100,1,true),new yd({side:2,transparent:true,color:0x44def4,opacity:.19,depthWrite:false}))
 ring.position.y=5
 const loot=new rp(new Y(.67,.64,.67),new X({color:0xe6ba64,emissive:0x874309}),island8().loot.length),pose=new wc()
 const cars=island8().vehicles.map(()=>{
  const g=new G(),b=new x9()
  b.box(0,.82,0,1.8,.68,3.45,0x646a43);b.box(0,1.43,-.43,1.7,.78,1.8,0x23323e);b.box(0,1.9,-.43,1.86,.15,2.2,0x8b794e);b.box(0,.78,1.78,1.4,.38,.12,0x25292e)
  for(const side of [-1,1]){
   b.box(.68*side,1.02,1.79,.35,.21,.11,0xffedaa)
   for(const z of [-1,1]){const wheel=new J(new um(.45,.45,.4,16),new X({color:0x1b2024}));wheel.rotation.z=Math.PI/2;wheel.position.set(side*.89,.46,z*1.1);g.add(wheel)}
  }
  g.add(b.build('Trail 4x4',new X({metalness:.26,roughness:.54}),true));scene.add(g);return g
 })
 const chute=new J(new um(.43,2,.86,16),new X({color:0xcf8536,side:2}))
 scene.add(plane,ring,loot,chute);loot.frustumCulled=false
 return (h,p,time)=>{
  plane.position.set(0,45,h.plane);plane.visible=h.plane<83.9
  chute.visible=p.air==='chute';chute.position.set(p.x,p.y+3.5,p.z)
  ring.scale.set(h.zone,1,h.zone);loot.count=h.loot.length
  h.loot.forEach((q,i)=>{pose.position.set(q.x,.58+.14*Math.sin(i+time*.003),q.z);pose.rotation.y=time*.001;pose.updateMatrix();loot.setMatrixAt(i,pose.matrix)})
  loot.instanceMatrix.needsUpdate=true
  for(const v of h.vehicles){const car=cars[v.id-1];car.position.set(v.x,.03*Math.cos(time*.016)*Math.min(1,Math.abs(v.speed)*.1),v.z);car.rotation.y=v.yaw}
 }
}
function effects8(scene,world){
 const boxes=world.obstacles.slice(),limit=world.obstacles.limit||39,walls=new Map(),pool=new MeridianBrass(scene)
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
   pool.step(t);impact.visible=flash.visible=time<flare;hint.visible=show&&me.hp>0&&!me.air
   if(hint.visible){pose(hint,wall8(me,'hint'));hint.position.y=1.13}
   if(moving&&time-lastStep>330&&me.hp&&!me.car&&!me.air&&me.y<.05&&!h.countdown){lastStep=time;pM.playFootstep()}
  },
  sync(h){
   for(const [id,obj] of walls)if(!h.walls.some(w=>w.id===id)){scene.remove(obj);ck(obj);walls.delete(id)}
   for(const w of h.walls){
    if(!walls.has(w.id)){const obj=iF('A','glacial_crest',true);pose(obj,w);obj.scale.set(1.25,1,.61);scene.add(obj);walls.set(w.id,obj);pM.playGlooWall()}
    chargeLevel({id:'gloo_'+w.id,hp:w.hp,startCharge:240,mesh:walls.get(w.id)})
   }
   world.obstacles=boxes.concat(h.walls);world.obstacles.limit=limit
  },close(){pool.close()}
 }
}
