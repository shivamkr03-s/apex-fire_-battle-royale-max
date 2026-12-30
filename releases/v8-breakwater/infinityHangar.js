// Project Infinity • station F-09, a sea-level survey hangar.
// Local, deterministic texture passes. Nothing from this scene enters a match.
function infinityHangar(stage){
 const {scene,renderer}=stage, bay=new G()
 bay.name='Infinity • Fjord Station 09'
 scene.add(bay)
 const atrium=scene.getObjectByName('meridian-atrium')
 // The accelerated path has an older city behind the mountains. Keep the
 // character, pets, platform and dock live in both rendering paths.
 if(atrium)atrium.visible=false
 const low=stage.isSoftwareGl||!renderer.shadowMap.enabled
 let seed=148011
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const map=(w,h,paint)=>{
  const el=document.createElement('canvas')
  el.width=w;el.height=h
  paint(el.getContext('2d'),w,h)
  const tex=new am(el)
  tex.colorSpace=Ca;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy?.()||1)
  return tex
 }
 function owned(material,tex){
  material.addEventListener('dispose',()=>tex.dispose())
  return material
 }
 const lightSpot=(ctx,x,y,r,inside,outside)=>{
  const gradient=ctx.createRadialGradient(x,y,0,x,y,r)
  gradient.addColorStop(0,inside);gradient.addColorStop(1,outside)
  ctx.fillStyle=gradient;ctx.fillRect(x-r,y-r,2*r,2*r)
 }
 function mesh(name,geometry,material,x,y,z){
  const m=new J(geometry,material)
  m.name=name;m.position.set(x,y,z);bay.add(m)
  return m
 }
 // Early winter sun below a cold cloud layer. Sky sits behind both real
 // ridgelines and fills the entire frustum at the farthest squad distance.
 const skyMap=map(768,320,(c,w,h)=>{
  const k=c.createLinearGradient(0,0,0,h)
  ;[[0,'#11253f'],[.27,'#335570'],[.5,'#7499ae'],[.63,'#f7d2a4'],[.76,'#c5d6de'],[1,'#567384']].forEach(([p,a])=>k.addColorStop(p,a))
  c.fillStyle=k;c.fillRect(0,0,w,h)
  for(let j=0;j<280;j++){
   c.save();c.translate(rnd()*w,30+rnd()*180);c.scale(1,.025+rnd()*.085)
   lightSpot(c,0,0,12+rnd()*100,rnd()>.62?'#fee0c243':'#1b365131','#2e536100')
   c.restore()
  }
  lightSpot(c,454,176,106,'#ffbf70ce','#ffad7400')
  lightSpot(c,454,176,25,'#fffcdbf5','#ffe1b300')
  c.fillStyle='#fff6d2';c.beginPath();c.arc(454,176,4,0,Math.PI*2);c.fill()
 })
 mesh('North Atlantic sky',new Eg(158,65),owned(new yd({map:skyMap,fog:false,toneMapped:false}),skyMap),0,9,-82)
 for(const layer of [0,1]){
  const ridge=scene.getObjectByName('Fjord ridge '+layer)
  if(!ridge)continue
  const g=ridge.geometry, pos=g.attributes.position, rgb=g.attributes.color
  const stone=new K(0x405470),glacier=new K(0xbad0dd),sun=new K(0xffd5a4),tint=new K()
  // Cut slanting seams into the original undulating ridges. The slope
  // controls rock exposure. The glacial moraine is darker at sea level.
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),z=pos.getZ(i),y=pos.getY(i)
   let f=0
   for(let n=1;n<=8;n*=2)f+=(.5-Math.abs(Math.sin(n*(x*.68+z*.37)+.62*Math.sin(z*.92+x*.19))))/n
   pos.setY(i,y*(layer?.475:.61)+(.28+Math.max(y,0)*.12)*f+(rnd()-.5)*.173)
  }
  pos.needsUpdate=true;g.computeVertexNormals()
  const ns=g.attributes.normal
  for(let i=0;i<pos.count;i++){
   let y=pos.getY(i),x=pos.getX(i),nx=ns.getX(i),ny=ns.getY(i),nz=ns.getZ(i)
   let fr=(ny-.53)*2.5+(y-2.35)*.22-.11*Math.sin(x*4+y*3)+.25*(rnd()-.5)
   let beam=Math.max(0,.91*nx+.32*ny+.03*nz)
   tint.copy(stone).lerp(glacier,Math.min(1,Math.max(0,fr)))
   tint.lerp(sun,beam*.55*Math.max(0,Math.min(1,y*.3)))
   tint.multiplyScalar((.63+.33*beam+.08*rnd())*(layer?.81:1))
   const mist=Math.min(.7,(layer?.05:.26)+.35*Math.max(0,1-y*.52))
   rgb.setXYZ(i,tint.r*(1-mist)+mist*.38,tint.g*(1-mist)+mist*.55,tint.b*(1-mist)+mist*.62)
  }
  rgb.needsUpdate=true
  const old=ridge.material
  const crag=map(512,256,(ctx,w,h)=>{
   ctx.fillStyle='#edeff2';ctx.fillRect(0,0,w,h)
   for(let j=0;j<3500;j++){
    let x=rnd()*w,y=rnd()*h,scale=1+rnd()*8
    ctx.beginPath();ctx.moveTo(x,y)
    ctx.lineTo(x+scale*.13,y-scale);ctx.lineTo(x+scale*.4,y);ctx.closePath()
    ctx.fillStyle=rnd()<.5?'#05192d20':'#fcffff54';ctx.fill()
   }
  })
  crag.wrapS=crag.wrapT=wn;crag.repeat.set(9,1.35)
  ridge.material=owned(new yd({vertexColors:true,map:crag,side:2,fog:false,toneMapped:false}),crag)
  old.dispose()
 }
 // A moving tidal channel separates the quay from the foothills. Paint
 // sun glitter once and advect its surface in texture space each frame.
 const seaMap=map(768,256,(ctx,w,h)=>{
  const sea=ctx.createLinearGradient(0,0,0,h)
  sea.addColorStop(0,'#718d9d');sea.addColorStop(.62,'#4b7183');sea.addColorStop(1,'#203d4b')
  ctx.fillStyle=sea;ctx.fillRect(0,0,w,h)
  for(let i=0;i<5900;i++){
   const x=rnd()*w,y=rnd()*h
   const ray=Math.exp(-Math.pow((x-w*.51-(h-y)*.198)/26,2))
   ctx.fillStyle=rnd()<ray*.88?'#ffc9806e':rnd()>.52?'#c2e7ff34':'#11293645'
   ctx.fillRect(x,y,rnd()*19+1,.32+rnd()*.91)
  }
 })
 seaMap.wrapS=wn
 mesh('Sheltered channel',new Eg(48,23),owned(new yd({map:seaMap,fog:false,toneMapped:false}),seaMap),0,-.048,-15.38).rotation.x=-Math.PI/2
 // UVs on the two surfaces use the same orientation. The inset top uses
 // the disk's entire UV range so it receives separate concentric markings.
 function finishSteel(c,size,brushed){
  let g=c.createLinearGradient(0,0,size*.25,size)
  g.addColorStop(0,'#78929e');g.addColorStop(.33,'#4c5d6b');g.addColorStop(1,'#1d2a36')
  c.fillStyle=g;c.fillRect(0,0,size,size)
  c.save();c.scale(size/768,size/768)
  for(const x of [221,547]){
   c.save();c.translate(x,136);c.scale(.155,1)
   lightSpot(c,0,0,444,x<384?'#78dbff9c':'#ffbe8090','#3e8caa00');c.restore()
  }
  for(let i=0;i<13500;i++){
   c.fillStyle=rnd()<.5?'#0e1c2a17':'#d2e0ef15'
   c.fillRect(rnd()*768,rnd()*768,rnd()*14,.45+rnd()*.85)
  }
  if(brushed){
   for(let r of [164,165,176,247,254,330,341,366]){
    c.beginPath();c.arc(384,384,r,0,2*Math.PI);c.strokeStyle=r%2?'#d8e5e033':'#102438aa';c.lineWidth=2;c.stroke()
   }
   for(let i=0;i<48;i++){
    c.save();c.translate(384,384);c.rotate(i*Math.PI/24)
    c.fillStyle=i%4?'#acb4b576':'#e6a86f';c.fillRect(-1.5,347,3,i%4?6:13)
    if(i%4===0){c.fillStyle='#0b1927';c.fillRect(-1,256,2,74)}
    c.restore()
   }
   lightSpot(c,384,384,195,'#020b18db','#0c182500')
  }else{
   for(let y=0;y<768;y+=96)for(let x=0;x<768;x+=128){
    c.strokeStyle='#a9b5b93d';c.lineWidth=2;c.strokeRect(x+2,y+2,124,92)
    c.strokeStyle='#121d2ed4';c.lineWidth=1.5;c.strokeRect(x,y,128,96)
    c.fillStyle='#0d182493'
    for(let i of [5,123])for(let j of [5,91])c.fillRect(x+i-1,y+j-1,2,2)
   }
   for(let side of [-1,1]){
    const x=384+side*194
    c.fillStyle='#c8a051c4';c.fillRect(x,68,3,605)
    c.fillStyle='#9baab7c7'
    for(let i=0;i<29;i++)c.fillRect(x+8*side,74+i*20,2,8)
    lightSpot(c,x,175,96,'#091323e0','#09132300')
   }
  }
  if(!brushed)for(let side of [-1,1]){
   c.save();c.translate(384+side*164,196);c.scale(1,.42)
   lightSpot(c,0,0,113,'#010913f7','#05102400')
   c.restore()
  }
  for(let i=0;i<1120;i++){
   c.fillStyle=i%3?'#101d2e4a':'#e9eff348'
   c.fillRect(rnd()*768,rnd()*768,.6+rnd()*5,.75)
  }
  c.restore()
 }
 const surf=map(low?512:1024,low?512:1024,(ctx,w)=>finishSteel(ctx,w,false))
 const pad=mesh('Tempered flight plating',new Eg(8,8),owned(new X({map:surf,metalness:.43,roughness:.34,envMapIntensity:.78,normalMap:stage.tex.photo?.tarmac?.normalMap,normalScale:new H(.21,.21)}),surf),0,-.002,0)
 pad.rotation.x=-Math.PI/2;pad.receiveShadow=true
 const turntable=scene.children.find(m=>m.geometry?.parameters?.radiusTop===1.37)
 if(turntable){
  const inset=map(512,512,(ctx,w)=>finishSteel(ctx,w,true))
  const mat=turntable.material
  mat.map=inset;mat.color.setHex(0xc6d3e3);mat.metalness=.4;mat.roughness=.37;mat.envMapIntensity=.94;mat.needsUpdate=true
  owned(mat,inset)
 }
 // Separate diffuse steel, enamel, and luminous fixtures in three draws.
 const binned=[[],[],[]], metal=0x344750,black=0x15232d,bronze=0xb67538,silver=0x849294
 const part=(kind,x,y,z,w,h,d,color,rz=0)=>binned[kind].push([x,y,z,w,h,d,color,rz])
 const steel=(...a)=>part(0,...a),paint=(...a)=>part(1,...a),lamp=(...a)=>part(2,...a)
 const pipe=(x0,y0,x1,y1,z,r,color)=>steel((x0+x1)/2,(y0+y1)/2,z,Math.hypot(x1-x0,y1-y0)+.005,r,r,color,Math.atan2(y1-y0,x1-x0))
 const softLights=[]
 function caseAt(x,y,z,w,h,d,color){
  steel(x,y+h*.5,z,w+.016,h+.02,d+.016,black)
  paint(x,y+h*.5,z+.015,w,h-.024,d,color)
  const face=z+d/2
  steel(x,y+h*.74,face+.023,w,.023,.013,black)
  for(let sign of [-1,1]){
   for(let j of [0,1]){
    let a=x+sign*(w*.5-.047)
    steel(a,y+.03+j*(h-.06),face+.025,.094,.067,.034,metal)
    steel(a,y+.03+j*(h-.06),face+.044,.019,.019,.012,silver)
   }
   steel(x+sign*w*.3,y+.5*h,face+.03,.034,h+.012,.048,black)
   steel(x+sign*w*.3,y+.74*h,face+.058,.046,.065,.024,silver)
  }
  steel(x,y+h*.51,face+.032,.156,.049,.035,black)
  steel(x,y+h*.51,face+.052,.106,.017,.015,silver)
  paint(x+.041,y+h*.22,face+.019,.093,.031,.008,0xe6bd57)
 }
 for(const sign of [-1,1]){
  const x=sign*2.105,z=-2.56
  steel(sign*3.64,1.86,z,3.12,3.72,.2,black)
  for(let j=0;j<6;j++){
   let e=sign*(2.47+j*.46)
   steel(e,1.58,z+.095,.42,3.16,.086,metal)
   steel(e-.163*sign,1.58,z+.16,.036,3.16,.116,0x5f6e74)
   for(let k=0;k<5;k++)steel(e,1.18+k*.045,z+.146,.277,.014,.015,black)
  }
  steel(x,1.58,z+.18,.375,3.16,.475,black)
  steel(x,1.58,z+.412,.29,3.16,.11,0x455767)
  steel(x,1.58,z+.48,.236,3.16,.035,0x24323c)
  steel(x-sign*.173,1.59,z+.488,.042,3.18,.056,silver)
  steel(x+sign*.174,1.59,z+.455,.055,3.18,.09,bronze)
  paint(x,.41,z+.5,.36,.82,.07,0x9d652c)
  for(let k=0;k<6;k++)paint(x,.105+.117*k,z+.541,.32,.051,.011,black,sign*.355)
  for(let k=0;k<9;k++){
   steel(x-sign*.125,.9+k*.24,z+.504,.016,.018,.018,silver)
   steel(x+sign*.125,.9+k*.24,z+.504,.016,.018,.018,silver)
  }
  // Hoisted portal and chamfered shoulders frame the alpine horizon.
  pipe(sign*2.11,1.79,sign*1.33,2.53,z+.28,.26,black)
  pipe(sign*2.11,1.8,sign*1.33,2.54,z+.447,.097,metal)
  pipe(sign*2.11,1.92,sign*1.33,2.66,z+.46,.064,bronze)
  steel(x,1.38,z+.522,.156,.788,.066,black)
  for(let k of [-1,1])lamp(x+k*.031,1.38,z+.564,.026,.704,.014,sign<0?0xc6f4ff:0xffdda3)
  for(let k of [-1,0,1])steel(x,1.38+.256*k,z+.581,.142,.016,.026,metal)
  softLights.push([x,1.38,z+.61,.54,1.4,sign<0?0x63deff:0xffab52])
  // Secondary interior service cable, hanging to one side of the aperture.
  const wire=sign<0?.27:.12
  for(let j=0;j<16;j++){
   const y=t=>2.56-.44*t-.04-Math.sin(Math.PI*t)*wire
   const xx=t=>sign*(.92+1.14*t)
   const h=j/16,k=(j+1)/16
   pipe(xx(h),y(h),xx(k),y(k),z+.1,.017,black)
  }
  steel(sign*1.86,.064,-2.07,.57,.118,.78,black)
  steel(sign*1.86,.134,-2.07,.61,.03,.8,silver)
  caseAt(sign*1.925,.165,-2.035,.829,.422,.475,sign<0?0x505e51:0x455563)
  caseAt(sign*1.402,.008,-1.748,.549,.305,.398,sign<0?0x394e56:0x645039)
  if(sign<0)caseAt(-1.845,.61,-2.052,.593,.26,.383,0x665b45)
  else{
   steel(1.94,.878,-2.098,.46,.505,.205,black)
   paint(1.94,.89,-1.972,.383,.396,.055,0x3d555d)
   for(let k=0;k<5;k++)lamp(1.84+.043*k,.843,-1.939,.03,.008,.01,k===4?0xff973a:0x95f4dc)
  }
  // Recessed winter guide lights and skids beside the platform.
  for(let i=0;i<5;i++){
   const zz=-1.17+i*.56
   steel(sign*1.89,.013,zz,.185,.032,.442,black)
   lamp(sign*1.89,.036,zz,.047,.005,.261,0xffcf84)
   for(let k of [-1,1])steel(sign*1.89+k*.068,.033,zz,.01,.01,.384,metal)
  }
 }
 steel(0,2.77,-2.39,7.5,.58,.48,black)
 steel(0,2.475,-2.28,4.25,.079,.34,metal)
 steel(0,2.421,-2.31,3.37,.033,.195,black)
 for(let i of [-1,0,1])lamp(i*.9,2.409,-2.22,.83,.013,.028,0xb4deec)
 const brushed=map(192,192,(ctx,w,h)=>{
  ctx.fillStyle='#dddee2';ctx.fillRect(0,0,w,h)
  for(let j=0;j<2300;j++){
   ctx.fillStyle=j%3?'#020d1c13':'#ffffff28'
   ctx.fillRect(rnd()*w,rnd()*h,rnd()*17,rnd()+.4)
  }
  ctx.strokeStyle='#f0f2f4';ctx.lineWidth=5;ctx.strokeRect(1,1,w-2,h-2)
  ctx.strokeStyle='#a7a8a9';ctx.lineWidth=2;ctx.strokeRect(5,5,w-10,h-10)
 })
 const mats=[owned(new X({map:brushed,metalness:.54,roughness:.37}),brushed),new X({map:brushed,metalness:.13,roughness:.71}),new yd({toneMapped:false})]
 const pose=new wc()
 binned.forEach((list,index)=>{
  const objects=new rp(new Y(1,1,1),mats[index],list.length)
  for(let i=0;i<list.length;i++){
   const [x,y,z,w,h,d,col,angle]=list[i]
   pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.z=angle;pose.updateMatrix()
   objects.setMatrixAt(i,pose.matrix);objects.setColorAt(i,new K(col))
  }
  objects.name=['Trusses and hardcases','Enamel panels','Safety lighting'][index]
  objects.receiveShadow=index!==2;objects.computeBoundingSphere()
  bay.add(objects)
 })
 // Screen-printed cargo labels and the rotating weather scanner on the
 // right-hand equipment stack. The sweep is driven by the stage clock.
 const paper=map(192,80,(ctx,w,h)=>{
  ctx.fillStyle='#d3ccab';ctx.fillRect(0,0,w,h)
  ctx.fillStyle='#151c1d'
  ctx.font='900 41px sans-serif';ctx.fillText('F-09',8,41)
  for(let i=0;i<34;i++)ctx.fillRect(8+5*i,48,1+3*rnd(),25)
  for(let i=0;i<3;i++)ctx.fillRect(129,8+i*9,48,5)
  for(let i=0;i<420;i++){ctx.fillStyle='#715e454f';ctx.fillRect(rnd()*w,rnd()*h,rnd()*6,2)}
 })
 const tagMaterial=owned(new X({map:paper,roughness:.76}),paper)
 for(const sign of [-1,1])mesh('Survey freight label',new Eg(.191,.079),tagMaterial,sign*1.925,.264,-1.771)
 const screen=map(256,256,(ctx,w,h)=>{
  ctx.fillStyle='#0b2631';ctx.fillRect(0,0,w,h)
  ctx.strokeStyle='#46847c';ctx.lineWidth=1.2
  for(let i=1;i<=6;i++){
   ctx.beginPath();ctx.arc(128,128,18*i,0,2*Math.PI);ctx.stroke()
   const a=i*Math.PI/6;ctx.beginPath();ctx.moveTo(128-116*Math.sin(a),128-116*Math.cos(a))
   ctx.lineTo(128+116*Math.sin(a),128+116*Math.cos(a));ctx.stroke()
  }
  for(let i=0;i<11;i++){
   let x=120+148*(rnd()-.5),y=120+131*(rnd()-.5)
   lightSpot(ctx,x,y,13,'#92ffe6a8','#92ffe600')
   ctx.fillStyle='#b4fff6';ctx.fillRect(x-2,y-2,5,5)
  }
  ctx.fillStyle='#bcf8ee';ctx.font='700 17px monospace';ctx.fillText('09',9,20)
  ctx.fillStyle='#ffbc55';ctx.fillRect(215,234,29,9)
 })
 mesh('Weather scan',new Eg(.331,.323),owned(new yd({map:screen,toneMapped:false}),screen),1.94,.913,-1.922)
 const needle=new G()
 needle.position.set(1.94,.913,-1.915)
 const tip=new J(new Eg(.145,.005),new yd({color:0x81e4be,toneMapped:false}))
 tip.position.x=.072;needle.add(tip);bay.add(needle)
 // The shadows terminate on the deck, keeping the hardcases grounded
 // when real-time shadows are disabled.
 const shadeTex=map(128,128,c=>lightSpot(c,64,64,64,'#010a10ec','#010a1000'))
 const shadeMat=owned(new yd({map:shadeTex,transparent:true,depthWrite:false}),shadeTex)
 for(const sign of [-1,1])mesh('Case contact',new Eg(2.02,1.28),shadeMat,1.78*sign,.005,-1.71).rotation.x=-Math.PI/2
 // Local translucent light scatter anchored to the two practical fixtures.
 const bloomMap=map(96,96,c=>lightSpot(c,48,48,48,'#ffffffdd','#ffffff00'))
 const halos=new rp(new Eg(1,1),owned(new yd({map:bloomMap,transparent:true,blending:2,depthWrite:false,toneMapped:false,opacity:.26}),bloomMap),softLights.length)
 softLights.forEach(([x,y,z,w,h,color],i)=>{
  pose.position.set(x,y,z);pose.scale.set(w,h,1);pose.rotation.set(0,0,0);pose.updateMatrix()
  halos.setMatrixAt(i,pose.matrix);halos.setColorAt(i,new K(color))
 })
 halos.name='Cold air scatter';bay.add(halos)
 const sail=stage.aircraft?.group
 if(sail)sail.scale.multiplyScalar(.55)
 renderer.domElement.dataset.hangar='fjord-09'
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
 // Smooth movement over the fjord, inside the portal. Never move the camera.
 const port=meridianBay(stage,{bay,map,owned,rnd,turntable,pad,reduced})
 return seconds=>{
  port(seconds)
  if(sail){
   const tick=reduced?0:seconds
   sail.position.set(-6.47+1.32*Math.sin(tick*.125),4.81+.28*Math.sin(tick*.27),-29+1.45*Math.cos(tick*.125))
   sail.rotation.z=.055*Math.sin(tick*.125)
  }
  if(!reduced){seaMap.offset.x=.007*Math.sin(seconds*.29);needle.rotation.z=-seconds*.88;halos.material.opacity=.205+.031*Math.sin(seconds*1.35)}
 }
}
