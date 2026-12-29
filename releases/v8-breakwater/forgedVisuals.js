// Original Blender-authored cosmetic composite vest. Uses the existing
// skeleton's torso pivot; no gameplay, hitboxes, movement or inventory changed.
let breakwaterVestPromise
function breakwaterVest(rig,variant){
 const name=String(rig.root?.name||'').toLowerCase()
 const field=variant==='field'
 if(!field&&!name.includes('phantom'))return
 if(rig.root.userData.breakwaterVestRequested)return
 rig.root.userData.breakwaterVestRequested=true
 breakwaterVestPromise??=new v8().loadAsync('/web-assets/forged-vest.glb').then(g=>g.scene).catch(()=>null)
 breakwaterVestPromise.then(model=>{
  if(!model||!rig.root.parent||!rig.torso)return
  const vest=model.clone(true)
  vest.name='Original Forged composite carrier'
  vest.traverse(o=>{
   if(!o.isMesh)return
   // Each actor owns the geometry/material resources because the pre-existing
   // actor dispose routine releases them. No shared resource lifetime hazard.
   o.geometry=o.geometry.clone()
   o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone()
   o.castShadow=true;o.receiveShadow=true
  })
  const old=rig.torso.getObjectByName('Sentinel carrier')
  if(old)old.visible=false
  rig.torso.add(vest)
  document.body.dataset.forgedCarrier='loaded'
 })
}
// One restrained, shadowless bounce/rim light adds readable surface shape,
// preserving original sunlight and per-map HDR environment.
function breakwaterRim(scene,map){
 const wet=map==='mill_yard', rim=new x0(wet?0xffc092:0x9fc8ec,wet?.43:.31)
 rim.name='Forged cinematic bounce';rim.position.set(-18,12,-24);scene.add(rim)
}

// Original V8.2 soft-shell carry pack; skeletal parent is unchanged.
// The model owns cloned GPU buffers/materials, so actor disposal cannot affect
// another actor or the cached GLB. In case of failed loading, retain V8.1 pack.
let forgedPackPromise
function breakwaterPack(rig,variant){
 if(!['field','studio'].includes(variant)||!rig.torso||rig.root.userData.forgedPackRequested)return
 rig.root.userData.forgedPackRequested=true
 forgedPackPromise??=new v8().loadAsync('/web-assets/forged-pack.glb').then(g=>g.scene).catch(()=>null)
 forgedPackPromise.then(model=>{
  if(!model||!rig.root.parent||!rig.torso.parent)return
  const old=rig.torso.getObjectByName('Traverse pack')
  if(!old)return
  const pack=model.clone(true)
  pack.name='Original woven soft-shell field pack'
  pack.traverse(o=>{
   if(!o.isMesh)return
   o.geometry=o.geometry.clone()
   o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone()
   o.castShadow=true;o.receiveShadow=true
  })
  // Do not alter parent transforms, pose, inventory or any game collision.
  rig.torso.add(pack);old.visible=false
  document.body.dataset.forgedPack='loaded'
 })
}
// These original cast panels replace only selected rectangular solid covers.
// Their visual envelope is scaled to the exact existing collider. No added
// collisions, routes, health or movement changes; async failure keeps old mesh.
let forgedConcretePromise
function breakwaterCoverCandidates(world){
 return world.obstacles.filter(o=>o.mesh?.isMesh&&/^(mil_low_[12]|vill_wall_[we]|mid_wall_[cns]|br_ruin_w)$/.test(o.id))
}
function breakwaterCoverFit(group,box){
 const width=box.maxX-box.minX,depth=box.maxZ-box.minZ,height=box.maxY-(box.minY??0)
 if(![width,depth,height].every(v=>Number.isFinite(v)&&v>.01))return false
 const model=group.children[0]
 if(depth>width)model.rotation.y=Math.PI/2
 // Use existing fit function, the same validated scaler used for CC0
 // landmarks. Parent is at world origin and the original collision object
 // stays untouched, including its mesh reference.
 return w7(group,box)
}
function breakwaterCovers(game){
 const world=game.world,candidates=breakwaterCoverCandidates(world)
 if(!candidates.length)return
 forgedConcretePromise??=new v8().loadAsync('/web-assets/forged-environment.glb').then(g=>g.scene).catch(()=>null)
 forgedConcretePromise.then(model=>{
  if(!model||game.disposed||!world.group.parent)return
  const batches=[],applied=[]
  for(const box of candidates){
   if(!box.mesh.parent||!box.mesh.visible)continue
   const wrapper=new G(),detail=model.clone(true);wrapper.add(detail)
   if(!breakwaterCoverFit(wrapper,box))continue
   wrapper.updateMatrixWorld(true)
   let index=0
   detail.traverse(o=>{
    if(!o.isMesh)return
    const i=index++
    if(!batches[i])batches[i]={source:o,matrices:[]}
    batches[i].matrices.push(o.matrixWorld.clone())
   })
   if(index)applied.push(box)
  }
  // One instanced draw per GLB material primitive rather than one per cover.
  if(!applied.length)return
  const root=new G();root.name='Original aggregate cover batches'
  for(const {source,matrices} of batches){
   const geom=source.geometry.clone()
   const mat=Array.isArray(source.material)?source.material.map(m=>m.clone()):source.material.clone()
   const batch=new rp(geom,mat,matrices.length)
   matrices.forEach((m,i)=>batch.setMatrixAt(i,m))
   batch.castShadow=!game.isSoftwareGl&&game.config.graphicsPreset!=='low';batch.receiveShadow=true
   batch.computeBoundingSphere();root.add(batch)
  }
  world.group.add(root)
  applied.forEach(b=>{b.mesh.visible=false})
  game.renderer.domElement.dataset.forgedCovers=String(applied.length)
 })
}
// Original shallow surface degradation: one generated decal and one
// instanced draw. Use only flat non-cover locations; never change terrain
// geometry, height, nav or obstacle data. No external textures.
function breakwaterPatina(game){
 const map=game.config.mapId,world=game.world
 const broad=['emerald_island','suryagarh','ember_coast'].includes(map)
 const yard=map==='mill_yard'
 if(!broad&&!yard)return
 const low=game.isSoftwareGl||game.config.graphicsPreset==='low'
 let seed=1820785;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=128
 const ctx=canvas.getContext('2d')
 if(!ctx)return
 const fade=ctx.createRadialGradient(64,64,8,64,64,62)
 fade.addColorStop(0,'rgba(17,22,22,.30)')
 fade.addColorStop(.50,'rgba(23,28,25,.18)')
 fade.addColorStop(.81,'rgba(20,25,23,.08)')
 fade.addColorStop(1,'rgba(20,25,23,0)')
 ctx.fillStyle=fade;ctx.fillRect(0,0,128,128)
 for(let i=0;i<980;i++){
  const x=rnd()*128,y=rnd()*128,d=Math.hypot(x-64,y-64)/64
  if(d>.98||rnd()<d)continue
  ctx.fillStyle=i%3===0?'rgba(143,140,127,.15)':'rgba(35,31,26,.14)'
  ctx.fillRect(x,y,1+rnd()*2,.5+rnd()*1.5)
 }
 ctx.lineCap='round';ctx.lineWidth=.8
 for(let i=0;i<8;i++){
  let x=32+rnd()*64,y=34+rnd()*60,ang=rnd()*6.283
  ctx.strokeStyle='rgba(22,25,25,.28)';ctx.beginPath();ctx.moveTo(x,y)
  for(let k=0;k<5;k++){ang+=(rnd()-.5)*1.6;x+=Math.cos(ang)*(3+rnd()*8);y+=Math.sin(ang)*(3+rnd()*8);if(Math.hypot(x-64,y-64)>54)break;ctx.lineTo(x,y)}
  ctx.stroke()
 }
 const tex=new am(canvas);tex.colorSpace='srgb'
 const mat=new X({map:tex,color:0xc0c1b5,transparent:true,depthWrite:false,roughness:.9,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,opacity:.9})
 mat.addEventListener('dispose',()=>tex.dispose())
 const max=low?36:108,patch=new rp(new Eg(1,1),mat,max),pose=new wc()
 patch.name='Instanced weathered asphalt patina';patch.userData.airHidden=true
 let i=0
 for(let tries=0;tries<max*6&&i<max;tries++){
  const axis=tries%2
  let x=(rnd()-.5)*(yard?77:174),z=(rnd()-.5)*(yard?77:174)
  if(!yard){if(axis)x=(rnd()-.5)*6.8;else z=(rnd()-.5)*6.8}
  if(world.obstacles.some(o=>x>o.minX-.8&&x<o.maxX+.8&&z>o.minZ-.8&&z<o.maxZ+.8))continue
  const y=world.groundHeightAt(x,z)
  if(!Number.isFinite(y)||Math.abs(y-world.groundHeightAt(x+1,z))>.025||Math.abs(y-world.groundHeightAt(x,z+1))>.025)continue
  pose.position.set(x,y+.049,z);pose.rotation.set(-Math.PI/2,0,rnd()*6.283)
  const w=.7+rnd()*2.2;pose.scale.set(w,w*(.5+rnd()*.8),1);pose.updateMatrix()
  patch.setMatrixAt(i++,pose.matrix)
 }
 patch.count=i;patch.receiveShadow=true
 patch.computeBoundingSphere();world.group.add(patch)
 game.renderer.domElement.dataset.surfacePatina=String(i)
}
