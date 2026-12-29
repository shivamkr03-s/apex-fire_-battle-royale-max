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
