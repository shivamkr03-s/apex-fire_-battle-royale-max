// Stage 18. Detail geometry is batched by surface, not by screw or panel.
function forgeRail(root,item,length,barrel){
 const b=new tS(8),black=0x192634, steel=0xa9b7bd, gold=0xd79644
 for(let side of [-1,1]){
  const z=side*.036
  b.pad(black,-.025,.002,z,length*.75,.066,.007)
  for(let j=0;j<7;j++){
   b.pad(j===0?gold:0x46586b,length*.5+barrel*(.06+.086*j),.017,z,.014,.039,.012,-.31)
   b.pad(0x83939b,-length*.31+j*.019,-.006,z*1.14,.008,.037,.006,-.28)
  }
  b.pad(steel,.056,.016,z*1.14,.118,.019,.009)
  b.pad(black,.053,.017,z*1.27,.089,.011,.004)
  for(let j=0;j<3;j++)b.pad(gold,.04+j*.022,-.018,z*1.15,.012,.015,.005,-.52)
  b.pad(black,-length*.5-.226,-.015,side*.012,.028,.096,.042,.12)
 }
 for(let j=0;j<9;j++)b.pad(black,length*.5+barrel*.07*j,.055,0,.014,.013,.05)
 b.mesh(root,.7,.32).name='Forge / receiver'
 blueSteel(root,length)
}
function iF(team,id='standard',detail=true){
 const frost=id==='glacial_crest'||id==='standard'
 const root=frost?new G():originalPanel(team,id,detail)
 if(frost){root.userData.fluxSkinId=id;alpineShield(root)}
 const ribs=new tS(8),strips=new tS(8)
 for(const side of [-1,1])for(const sign of [-1,1]){
   const x=sign*1.38,z=.10+side*.264
   ribs.pad(0x202c3c,x,1.16,z,.128,1.92,.05)
   ribs.pad(0xb1b7ba,x,2.03,z,.21,.13,.065)
   for(let j=0;j<6;j++){
     strips.pad(0xffffff,x,.48+j*.225,z+side*.035,.087,.143,.025)
     ribs.pad(0xc28033,sign*1.57,.52+j*.225,z,.09,.048,.042,-sign*.5)
   }
 }
 ribs.mesh(root,.72,.31)
 const lights=strips.mesh(root,.26,.2)
 lights.name='Flux residual charge'
 lights.material.color.set(team==='A'?0x1ddaf9:0xff7940)
 lights.material.emissive.copy(lights.material.color)
 lights.material.emissiveIntensity=.72
 return root
}
function chargeLevel(o){
 if(!o.id?.startsWith('gloo_'))return
 const bars=o.mesh?.getObjectByName('Flux residual charge')
 if(!bars)return
 const f=Math.max(0,o.hp/(o.startCharge??320))
 bars.material.color.set(f>.56?0x37deff:f>.28?0xffab13:0xff2c19)
 bars.material.emissive.copy(bars.material.color)
 for(let k=1;k<=3;k++){const crack=o.mesh.getObjectByName('Fracture '+k);if(crack?.isMesh)crack.visible=f<=1-k*.25}
 bars.scale.y=.15+.85*f
 bars.position.y=.4*(1-bars.scale.y)
}
function fieldFinish(model){
 model.traverse(m=>{
  if(!m.isMesh)return
  for(const mat of [m.material].flat()){
    if(!mat?.isMeshStandardMaterial||mat.userData.fieldFinish)continue
    mat.userData.fieldFinish=true
    if(mat.name==='hardware'){mat.roughness=.39;mat.metalness=.45}
    else if(mat.name!=='complexion'){mat.color.multiply(new K(0xb8c3cf));mat.roughness=.78}
    if(mat.map)mat.map.anisotropy=4
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
       #include <map_fragment>
       #ifdef USE_MAP
         vec2 thread=vMapUv*920.;
         float closeUp=1.-smoothstep(.3,1.2,length(fwidth(thread)));
         float weave=sin(thread.x*3.14)*sin(thread.y*3.14);
         diffuseColor.rgb=pow(max(diffuseColor.rgb,vec3(.001)),vec3(1.045))*(.95+.05*weave*closeUp);
       #endif`)
    }
    mat.needsUpdate=true
  }
 })
}
function fieldDressing(game){
 breakwaterCovers(game);breakwaterPatina(game)
 if(['suryagarh','ember_coast'].includes(game.config.mapId))coastPass(game.world)
 campusShade(game)
 meridianCourt(game)
 if(game.config.mapId==='mill_yard')monsoon(game)
 const w=game.world, low=game.isSoftwareGl||game.config.graphicsPreset==='low'
 const n=low?260:1250, geom=new Tg(1,0)
 const stones=new rp(geom,new X({roughness:.96,flatShading:true}),n)
 const p=new wc(), shade=new K()
 let seed=1037
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const range=Math.min(290,w.safeZoneMaxRadius||75)
 let x=0,z=0
 for(let j=0;j<n;j++){
   if(j%8===0){x=(random()-.5)*range*1.7;z=(random()-.5)*range*1.7}
   const a=x+random()*3,b=z+random()*3,h=w.groundHeightAt(a,b),s=.026+random()**3*.21
   p.position.set(a,h-.006,b);p.scale.set(s,s*.31,s*.68)
   p.rotation.set(0,random()*6,.12);p.updateMatrix()
   stones.setMatrixAt(j,p.matrix)
   stones.setColorAt(j,shade.setHex(j%3?0x887d70:0x575656).multiplyScalar(.55+random()*.6))
 }
 stones.receiveShadow=true;stones.name='Weathered gravel';w.group.add(stones)
 game.renderer.domElement.dataset.terrain=w.group.userData.college?'college':'frostline'
}
function combatLens(g,p,dt){
 if(!g.config.shake&&g.config.shake===0)return; if(p.vehicleId||p.dropState!=='landed')return
 const moving=Math.min(1,Math.hypot(p.velocity.x,p.velocity.z)/6)
 g.walkPhase=(g.walkPhase||0)+dt*(6+moving*5)
 const amount=(p.isAiming?.18:1)*moving
 g.camera.position.y+=Math.sin(g.walkPhase*2)*.017*amount
 g.camera.rotateZ(Math.cos(g.walkPhase)*.004*amount)
 g.camera.rotateX((p.fireKick||0)*(p.isAiming?.004:.008))
}
function duskStage(stage){
 const scene=stage.scene
 dock(stage);alpineRange(stage)
 const rim=new x0(0x6acfff,2.35)
 rim.position.set(-2,2,-3);scene.add(rim)
 const key=new v0(0xffb672,4.9,5)
 key.position.set(1.8,2.2,1.3);scene.add(key)
 const shadow=new J(new Eg(1.85,1.16),new f_({
  transparent:true,depthWrite:false,
  vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 st;void main(){vec2 p=st-.5;float f=exp(-dot(p,p)*17.);gl_FragColor=vec4(.001,.008,.014,f*.88);}'
 }))
 shadow.rotation.x=-Math.PI/2;shadow.position.y=.021;scene.add(shadow)
 const rig=new tS(8), glow=new tS(8)
 for(const k of [-1,1]){
   for(let i=0;i<4;i++){
     const x=k*(2.82+i*.73),y=1.6-i*.13,z=-4.6+i*.05
     rig.pad(0x162736,x,y,z,.33,y*2+.3,.42,-k*.12)
     rig.pad(0x496275,x,y,z+.22,.25,y*2,.07,-k*.12)
     glow.pad(0xffffff,x,y,z+.26,.046,y*1.83,.042,-k*.12)
     for(let l=0;l<5;l++)rig.pad(0x283548,x+.12*k*(l-2),y+(l-2)*.45,z+.28,.36,.047,.05)
   }
 }
 rig.mesh(scene,.61,.31)
 const panel=glow.mesh(scene)
 panel.material.color.setHex(0x21b4f0)
 panel.material.emissive.setHex(0x0c8ede)
 panel.material.emissiveIntensity=1.4
}
function sentinelGear(rig,variant){
 expeditionKit(rig,variant);breakwaterPack(rig,variant)
 if(variant!=='field'){breakwaterVest(rig,variant);return}
 if(rig.head.getObjectByName('Sentinel visor'))return
 const steel=0x293945,black=0x101820,silver=0x718594,amber=0xef7529
 const h=new tS(16),v=new tS(16),a=new tS(10)
 h.oval(black,0,.044,.079,.109,.097,.08)
 h.pad(steel,0,.015,.133,.115,.075,.047)
 h.pad(black,0,.059,.146,.196,.052,.036)
 h.pad(steel,0,.099,.121,.205,.025,.042)
 for(let sign of [-1,1]){
   h.pad(steel,sign*.109,.04,.038,.046,.124,.105)
   h.pad(black,sign*.114,.038,.039,.05,.082,.086)
   h.pad(silver,sign*.134,.045,.047,.019,.052,.054)
   h.pad(steel,sign*.071,.01,.117,.046,.091,.045,-sign*.46)
   h.oval(0x9a9c90,sign*.049,.058,.146,.059,.042,.027)
   v.oval(0x152735,sign*.048,.058,.153,.054,.037,.025)
   v.pad(0xb0d1d4,sign*.067,.076,.174,.027,.003,.002,sign*.19)
   h.oval(0x1c2427,sign*.058,-.011,.141,.047,.049,.053)
   h.oval(0x65737a,sign*.066,-.008,.166,.038,.043,.039)
   h.oval(0x18242b,sign*.071,-.007,.182,.034,.039,.027)
   for(let k=0;k<11;k++){
    let a=k*Math.PI*2/11
    h.pad(0x4f6166,sign*.071+.019*Math.cos(a),-.007+.021*Math.sin(a),.207,.021,.002,.004,a)
   }
   for(let j=0;j<4;j++)h.pad(black,sign*(.012+j*.009),.013,.157,.005,.04,.005,sign*.18)
   a.pad(black,sign*.119,.336,.082,.072,.244,.085,sign*.12)
   a.pad(silver,sign*.12,.392,.119,.062,.024,.025)
   a.pad(steel,sign*.119,.391,.128,.042,.012,.013)
   a.pad(steel,sign*.186,.41,.008,.132,.101,.228,-sign*.22)
   a.pad(black,sign*.2,.392,.01,.111,.042,.221,-sign*.22)
   a.pad(amber,sign*.18,.42,.123,.056,.012,.007,-sign*.22)
 }
 a.pad(black,0,.255,.092,.318,.315,.111)
 a.pad(steel,0,.31,.15,.243,.156,.044)
 for(let j=0;j<4;j++){
  a.pad(black,0,.268+j*.026,.174,.203,.012,.009)
  a.pad(steel,(j-1.5)*.073,.171,.153,.066,.123,.064)
  a.pad(black,(j-1.5)*.073,.205,.188,.062,.038,.015)
  a.pad(silver,(j-1.5)*.073,.201,.196,.014,.012,.005)
 }
 a.pad(amber,-.081,.369,.174,.055,.012,.008)
 const guard=h.mesh(rig.head,.54,.38);guard.name='Sentinel visor';guard.position.set(0,.085,-.032);guard.scale.set(.93,.94,.94)
 const lens=v.mesh(rig.head,.2,.21)
 lens.name='Sentinel lens'
 lens.position.copy(guard.position);lens.scale.copy(guard.scale);lens.material.emissive.setHex(0x081b21);lens.material.metalness=.61;lens.material.roughness=.14
 lens.material.emissiveIntensity=.43
 const armor=a.mesh(rig.torso,.36,.5);armor.name='Sentinel carrier';armor.position.set(0,.024,.033);breakwaterVest(rig,variant)
}
