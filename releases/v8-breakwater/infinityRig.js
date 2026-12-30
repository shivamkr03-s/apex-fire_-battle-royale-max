// The field wardrobe uses shared skinned GLBs. Specialize their materials once.
// The normal and roughness response uses the original albedo at fragment scale.
function infinityTailor(material){
 if(!material?.isMeshStandardMaterial || material.userData.weave8)return
 const kind=material.name?.split('_').pop()
 if(!['head','body','helmet','equipment','knife','pistol'].includes(kind))return
 const face=kind==='head',cloth=kind==='body',hardware=kind==='helmet'||kind==='knife'||kind==='pistol'
 material.userData.weave8=true
 if(cloth)material.color.multiply(new K(0xb2aa95))
 if(kind==='equipment')material.color.multiply(new K(0xa49c82))
 material.roughness=face?.58:cloth?.84:hardware?.48:.66
 material.metalness=hardware?.26:cloth||face?0:.07
 material.envMapIntensity=hardware?1.05:face?.72:.8
 if(face)material.color.setRGB(1.07,.965,.895)
 if(material.map)material.map.anisotropy=6
 const old=material.onBeforeCompile
 const variant=face?'SKIN':cloth?'CLOTH':hardware?'HARD':'PACK'
 material.customProgramCacheKey=()=> 'inf-field-3-'+variant
 material.onBeforeCompile=(s,renderer)=>{
  // Native glTF PBR shader keeps shadow, ambient occlusion and IBL paths.
  if(!face)old?.(s,renderer)
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
  #include <roughnessmap_fragment>
  #ifdef USE_MAP
    float ifLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
    float ifMask=smoothstep(.032,.39,ifLuma);
    roughnessFactor=clamp(roughnessFactor+(.44-ifMask)*X,.21,1.);
  #endif`.replace('X',face?'.07':hardware?'.31':'.18'))
  if(!face)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
  #include <normal_fragment_maps>
  #if defined(USE_MAP) && !defined(USE_NORMALMAP)
   vec3 ifDx=dFdx(-vViewPosition), ifDy=dFdy(-vViewPosition);
   vec3 ifA=cross(ifDy,normal),ifB=cross(normal,ifDx);
   float ifDet=dot(ifDx,ifA);
   vec3 ifGrad=sign(ifDet)*(ifA*dFdx(ifLuma)+ifB*dFdy(ifLuma));
   normal=normalize(max(abs(ifDet),1.e-9)*normal-ifGrad*0.0045);
  #endif`)
 }
 material.needsUpdate=true
}
function infinityRig(rig,model,variant){
 const named={},eyelids=[]
 model.traverse(part=>{
  if(part.isMesh)for(const m of [part.material].flat())infinityTailor(m)
  if(part.isBone)named[part.name.replace(/[^a-z0-9]/gi,'').toLowerCase()]=part
 })
 for(const side of ['r','l']){
  const hi=named['bip01'+side+'eyeblinktop'],lo=named['bip01'+side+'eyeblinkbottom']
  if(hi&&lo&&hi.parent===lo.parent)eyelids.push({hi,lo,a:hi.position.clone(),b:lo.position.clone()})
 }
 let pack,travel=0,last=0,due=0
 const phase=(rig.root.id%47)*.093
 rig.infinityPose=pose=>{
  if(!pose || !Number.isFinite(pose.time))return
  const t=pose.time,dt=V.clamp(t-last,0,.08)
  last=t
  if(t>=due||due>t+1){
   due=t+.5
   pack=rig.torso?.getObjectByName('Original woven soft-shell field pack')||rig.torso?.getObjectByName('Traverse pack')
  }
  const wave=(t+phase)%4.7
  const amount=Math.max(0,1-Math.abs(wave-.082)/.082)
  for(const eye of eyelids){
   eye.hi.position.copy(eye.a).lerp(eye.b,.77*amount)
   eye.lo.position.copy(eye.b).lerp(eye.a,.19*amount)
  }
  if(pack){
   const speed=Math.min(1,Math.abs(pose.moveSpeed||0)/5)
   travel=V.damp(travel,pose.isKnocked||pose.isJumping?0:speed,8,dt)
   const angle=pose.isAiming?.4:1
   pack.rotation.z=.019*travel*Math.sin(10*t+phase)*angle
   pack.rotation.x=.011*Math.sin(2.15*t+phase)+.027*travel*Math.sin(t*20)*angle
  }
 }
 rig.infinityRelease=()=>{
  if(pack)pack.rotation.x=pack.rotation.z=0
  rig.infinityRelease=rig.infinityPose=undefined
 }
}
function setImpactFX(visible){
 window.__apexNoImpact=!visible
 try{localStorage.setItem('apex_fx_br_particles',visible?'1':'0')}catch{}
}
if(typeof window!=='undefined'){
 try{window.__apexNoImpact=localStorage.getItem('apex_fx_br_particles')==='0'}catch{}
}
