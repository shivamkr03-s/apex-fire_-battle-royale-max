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
 night.name='Meridian / Shelter 07'
 bay.add(night)
 const original=scene.children.filter(v=>v.isLight).map(l=>[l,l.intensity,l.color.clone(),l.position.clone()])
 const normalExposure=renderer.toneMappingExposure,normalEnv=scene.environmentIntensity
 const normalMaterials=new Map()
 for(const o of bay.children)if(o.isMesh&&o.material.color)normalMaterials.set(o.material,o.material.color.clone())
 const sky=map(768,384,(c,w,h)=>{
   let g=c.createLinearGradient(0,0,0,h)
   ;[[0,'#02080e'],[.45,'#0d2530'],[.64,'#203f47'],[.81,'#10262d'],[1,'#061219']].forEach(([n,a])=>g.addColorStop(n,a))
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
 night.add(walls.build('Bay service frames',new X({roughness:.64,metalness:.33})),strips.build('Bay guide lights',new yd({toneMapped:false})))
 const hidden=[stage.aircraft?.group,...['North Atlantic sky','Fjord ridge 0','Fjord ridge 1','Sheltered channel'].map(n=>scene.getObjectByName(n))].filter(Boolean)
 const darkCyan=new K(0x6f9da8),dim=new K(0x444c56)
 function illuminate(day){
  night.visible=!day
  for(const o of hidden)o.visible=day
  renderer.domElement.dataset.hangar=day?'fjord-09':'meridian-07'
  renderer.toneMappingExposure=normalExposure*(day?1:.95)
  scene.environmentIntensity=normalEnv*(day?1:.39)
  for(const [m,c] of normalMaterials){
   m.color.copy(c)
   if(!day)m.color.multiply(m.isMeshStandardMaterial?darkCyan:dim)
  }
  let index=0
  const keys=[[0xffead1,2.45,3,5,4],[0x7dfff8,3.5,-4,2,-3],[0xd3e2f3,.85,-4,3,4],[0x49dbed,2.1,2,1,-2]]
  for(const [l,pow,c,pos] of original){
   l.position.copy(pos);l.intensity=pow;l.color.copy(c)
   if(day)continue
   if(l.isDirectionalLight){
    const [color,p,x,y,z]=keys[index++%keys.length]
    l.color.setHex(color);l.position.set(x,y,z);l.intensity=p
   }else if(l.isHemisphereLight)l.intensity=pow*.51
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
