// Meridian • local gallery state has no effect on party membership or equipment.
function meridianControls(){
 const H=Q.jsx
 function control(name,off,on){
  return H('button',{type:'button','aria-pressed':false,'data-view':name,children:off,onClick:e=>{
    const button=e.currentTarget,selected=button.getAttribute('aria-pressed')!=='true'
    button.setAttribute('aria-pressed',String(selected));button.textContent=selected?on:off
    if(name==='formation')button.closest('.basecamp')?.classList.toggle('inspecting',selected)
    window.dispatchEvent(new CustomEvent('apex-gallery',{detail:{name,selected}}))
  }})
 }
 return Q.jsxs('div',{className:'port-control',children:[
  control('formation','Squad preview','Back to lobby'),
  control('daylight','Daylight','Night'),
  control('openVisor','Show face','Visor'),
 ]})
}
function meridianRoster(members,active){
 if(!active)return members.slice(0,3)
 const roles=[['kira','coast_ranger',2],['ryder','field_operator',4],['titan','field_operator',1]]
 return roles.map(([characterId,outfitId,i])=>({characterId,outfitId,weaponId:(S.find(w=>w.silhouette===({2:'smg',4:'sniper',1:'shotgun'})[i])||S[i]).id}))
}
function meridianBay(stage,kit){
 const {bay,map,owned,rnd,turntable,pad,reduced}=kit,{scene,renderer}=stage
 const night=new G()
 night.name='Premiere / Meridian Station 07'
 bay.add(night)
 const original=scene.children.filter(v=>v.isLight).map(l=>[l,l.intensity,l.color.clone(),l.position.clone()])
 const normalExposure=renderer.toneMappingExposure,normalEnv=scene.environmentIntensity
 const normalMaterials=new Map()
 for(const o of bay.children)if(o.isMesh&&o.material.color)normalMaterials.set(o.material,o.material.color.clone())
 const sky=map(768,384,(c,w,h)=>{
   let g=c.createLinearGradient(0,0,0,h)
   ;[[0,'#07121b'],[.40,'#18313e'],[.62,'#314b50'],[.81,'#182b2c'],[1,'#081218']].forEach(([n,a])=>g.addColorStop(n,a))
   c.fillStyle=g;c.fillRect(0,0,w,h)
   for(let i=0;i<46;i++){
     const x=rnd()*w
     c.fillStyle=i%2?'#040f1680':'#19354264';c.fillRect(x,0,2+rnd()*11,h)
   }
   for(let x=35;x<w;x+=94){
     c.save();c.translate(x,224);c.scale(1.9,.43)
     for(let r of [83,33,9]){
       const l=c.createRadialGradient(0,0,0,0,0,r);l.addColorStop(0,r<10?'#edffff':'#a3fbff66');l.addColorStop(1,'#4eefff00')
       c.fillStyle=l;c.fillRect(-r,-r,2*r,2*r)
     }
     c.fillStyle='#d9ffff';c.fillRect(-11,-6,22,12)
     c.restore()
   }
   for(let i=0;i<18000;i++){c.fillStyle=rnd()>.5?'#08121513':'#95cee40b';c.fillRect(w*rnd(),h*rnd(),1,1)}
 })
 const back=new J(new Eg(21,10.5),owned(new yd({map:sky,toneMapped:false,fog:false}),sky))
 back.position.set(0,1.97,-9);night.add(back)
 const walls=new x9(),strips=new x9()
 for(let s of [-1,1]){
  for(let j=0;j<4;j++){
   let x=s*(1.61+j*1.08),z=-6.2+.33*j
   walls.box(x,1.95,z,.19,5,.52,0x172831)
   walls.box(x,1.95,z+.28,.062,5,.11,0x415358)
   walls.box(x,1.94,z+.34,.196,.42,.105,0x121d22)
   strips.box(x,1.88,z+.4,.093,.021,.018,0xff9d52)
   for(let k=0;k<4;k++)walls.box(x,1.05-.075*k,z+.37,.157,.023,.024,0x697675)
  }
  for(let i=0;i<4;i++){
   let x=s*(.57+i*1.31)
   walls.box(x,.33,-6.58,1.24,1.32,.51,0x0c202a)
   for(let j=0;j<5;j++)walls.box(x,.24+j*.092,-6.3,1.12,.021,.04,0x19323b)
   strips.box(x,.86,-6.31,1.04,.009,.031,0x7ebdcf)
  }
 }
 // Foreground backdrop architecture is built from genuine geometry. Warm
 // inset strips, brushed armor plates and service gantries create depth.
 for(const sign of [-1,1]){
   const x=sign*2.8
   walls.box(x,2.73,-5.22,1.62,.19,1.04,0x334650)
   walls.box(x,2.61,-4.69,1.64,.12,.07,0x141f28)
   strips.box(x,2.55,-4.65,1.36,.022,.025,sign<0?0x96e8f5:0xffc27a)
   for(let i=0;i<5;i++){
     const u=x+(i-2)*.31
     walls.box(u,1.61,-5.6,.27,1.54,.15,0x26353a)
     walls.box(u,2.42,-5.48,.22,.035,.04,0x92958c)
     strips.box(u,.91,-5.47,.14,.015,.024,sign<0?0x5097a0:0xf39448)
   }
   walls.box(sign*1.97,2.48,-5.02,.12,1.16,.15,0x3f4a4d)
   strips.box(sign*1.97,2.48,-4.93,.018,.78,.018,0xf5cc88)
 }
 for(let i=0;i<7;i++){
   const u=(i-3)*1.07
   walls.box(u,3.05,-5.58,1.0,.21,.78,0x28353b)
   strips.box(u,2.93,-5.19,.72,.018,.028,0xc8eff2)
 }
 night.add(walls.build('Premiere service frames',new X({roughness:.57,metalness:.42})),strips.build('Premiere inset lighting',new yd({toneMapped:false})))
 const signage=map(640,192,(c,w,h)=>{
  c.clearRect(0,0,w,h)
  c.fillStyle='#0d2028';c.fillRect(0,0,w,h)
  c.strokeStyle='#75bec0';c.lineWidth=3;c.strokeRect(6,6,w-12,h-12)
  c.fillStyle='#e5c48a';c.font='bold 58px system-ui';c.textAlign='center';c.fillText('MERIDIAN 07',w/2,91)
  c.fillStyle='#8fd2d9';c.font='22px system-ui';c.fillText('APEX FIRE  /  EXPEDITION BAY',w/2,140)
 })
 const signMesh=new J(new Eg(2.1,.63),owned(new yd({map:signage,toneMapped:false}),signage))
 signMesh.position.set(0,2.58,-5.05);night.add(signMesh)

 const hidden=[stage.aircraft?.group,...['North Atlantic sky','Fjord ridge 0','Fjord ridge 1','Sheltered channel'].map(n=>scene.getObjectByName(n))].filter(Boolean)
 const darkCyan=new K(0x6f9da8),dim=new K(0x444c56)
 function illuminate(day){
  night.visible=!day
  for(const o of hidden)o.visible=day
  renderer.domElement.dataset.hangar=day?'fjord-09':'meridian-premiere-07'
  renderer.toneMappingExposure=normalExposure*(day?1.04:1.08)
  scene.environmentIntensity=normalEnv*(day?1:.62)
  for(const [m,c] of normalMaterials){
   m.color.copy(c)
   if(!day)m.color.multiply(m.isMeshStandardMaterial?darkCyan:dim)
  }
  let index=0
  const keys=[[0xffe1ba,3.21,3,4.4,4.8],[0x8ed9ff,2.65,-4,2,-3],[0xd7eaff,1.48,-4,3,4],[0xffac68,2.7,2,1.8,-2.8]]
  for(const [l,pow,c,pos] of original){
   l.position.copy(pos);l.intensity=pow;l.color.copy(c)
   if(day)continue
   if(l.isDirectionalLight){
    const [color,p,x,y,z]=keys[index++%keys.length]
    l.color.setHex(color);l.position.set(x,y,z);l.intensity=p
   }else if(l.isHemisphereLight)l.intensity=pow*.68
   else if(l.isPointLight){l.intensity=pow*.72;l.color.setHex(l===stage.glow?0x60dcff:0xffd3aa)}
  }
 }
 const listener=({detail:{name,selected}})=>{
  if(stage.disposed)return
  if(name==='formation'){
    stage.formation=selected;stage.zoomGoal=0
    if(stage.current)stage.updateDisplay(stage.current)
  }else if(name==='daylight')illuminate(selected)
  else if(name==='openVisor')stage.openVisor=selected
 }
 window.addEventListener('apex-gallery',listener)
 illuminate(false)
 // Project a mirrored camera into the two satin steel deck surfaces.
 // One pass at most every 100ms, only on hardware-accelerated high presets.
 let target=null,last=-1
 const reflect=()=>{
   if(stage.isSoftwareGl||!renderer.shadowMap.enabled||!['high','ultra','cinematic'].includes(stage.current?.graphicsPreset))return
   const mats=[turntable,pad].filter(Boolean)
   const mirror=stage.camera.clone(),project={value:new W()},dir=new U()
   target=new Ss(384,216,{depthBuffer:true})
   for(const o of mats){
     const m=o.material
     m.customProgramCacheKey=()=> 'satinDeck97'
     m.onBeforeCompile=s=>{
      s.uniforms.meridianProject=project;s.uniforms.meridianPlate={value:target.texture}
      s.vertexShader='uniform mat4 meridianProject; varying vec4 meridianUV;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
       meridianUV=meridianProject * modelMatrix * vec4(transformed,1.);`)
      s.fragmentShader='uniform sampler2D meridianPlate; varying vec4 meridianUV;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
       vec2 mv=.5+.5*meridianUV.xy/max(meridianUV.w,.001);
       vec2 fr=1.-abs(mv-.5)*2.;
       vec2 dev=vec2(.004,.006);
       vec3 bounce=texture2D(meridianPlate,mv).rgb*.4+.15*(texture2D(meridianPlate,mv+dev).rgb+texture2D(meridianPlate,mv-dev).rgb+texture2D(meridianPlate,mv+dev*vec2(1.,-1.)).rgb+texture2D(meridianPlate,mv+dev*vec2(-1.,1.)).rgb);
       outgoingLight=mix(outgoingLight,bounce,.23*smoothstep(0.,.18,min(fr.x,fr.y)));
       #include <opaque_fragment>`)
     };m.needsUpdate=true
   }
   return ()=>{
    const cam=stage.camera
    mirror.copy(cam);mirror.position.y*=-1;cam.getWorldDirection(dir);dir.y*=-1
    mirror.lookAt(dir.add(mirror.position));mirror.updateMatrixWorld()
    project.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    const old=renderer.getRenderTarget(),sh=renderer.shadowMap.autoUpdate
    try{
     renderer.shadowMap.autoUpdate=false;mats.forEach(o=>o.visible=false)
     renderer.setRenderTarget(target);renderer.render(scene,mirror)
    }finally{renderer.setRenderTarget(old);renderer.shadowMap.autoUpdate=sh;mats.forEach(o=>o.visible=true)}
   }
 }
 let mirrorFrame=null
 stage.portRelease=()=>{window.removeEventListener('apex-gallery',listener);target?.dispose()}
 stage.portFinal=()=>{
  const now=performance.now(),delta=now-stage.galleryStamp;stage.galleryStamp=now
  if(!stage.galleryManual&&Number.isFinite(delta)&&delta>0&&delta<10000){
   const before=renderer.getPixelRatio(),max=Math.min(stage.galleryRatioMax,stage.isSoftwareGl?.70:1.6),floor=Math.min(max,stage.isSoftwareGl?.38:.60)
   if(delta>65){stage.galleryFast=0;stage.gallerySlow=(stage.gallerySlow||0)+1}
   else if(delta<30){stage.gallerySlow=0;stage.galleryFast=(stage.galleryFast||0)+1}
   else{stage.gallerySlow=0;stage.galleryFast=0}
   let next=before
   if(stage.gallerySlow>=3){next=Math.max(floor,before*.84);stage.gallerySlow=0}
   else if(stage.galleryFast>=45){next=Math.min(max,before+.05);stage.galleryFast=0}
   if(Math.abs(next-before)>.015)renderer.setPixelRatio(next)
  }
  renderer.domElement.dataset.galleryRatio=renderer.getPixelRatio().toFixed(2)
  const head=stage.heroRig?.head
  if(head){
   let mask=head.getObjectByName('Sentinel visor')
   if(mask){
    mask.visible=mask.material.visible=!stage.openVisor
    const lens=head.getObjectByName('Sentinel lens')
    if(lens)lens.visible=lens.material.visible=mask.visible
   }
   const btn=document.querySelector('.port-control [data-view="openVisor"]')
   if(btn)btn.hidden=!mask
  }
  const c=renderer.domElement
  if(stage.formation){
   const count=stage.squadRigs.filter(r=>r.root.getObjectByName('field-operator-visual')).length
   if(c.dataset.unitPreview!=String(count))c.dataset.unitPreview=count
  }else if(c.dataset.unitPreview)delete c.dataset.unitPreview
  }
 return t=>{
  if(last<0)mirrorFrame=reflect()
  if(last<0||t-last>.1){last=t;mirrorFrame?.()}
 }
}

function meridianMetal(rig,index){
 // Only the local preview uses the desaturated demonstration finishes.
 const copies=new Map()
 rig.weaponMount.traverse(o=>{
  if(!o.isMesh||!o.material?.color)return
  const m=o.material
  if(!copies.has(m)){
    const n=m.clone()
    n.color.lerp(new K([0x373f40,0x717b7d,0x2d363a,0x75664b][index]),.9)
    if(n.emissive)n.emissive.set(0x000000)
    if(n.isMeshStandardMaterial){n.metalness=.54;n.roughness=.42}
    copies.set(m,n)
  }
  o.material=copies.get(m)
 })
}
