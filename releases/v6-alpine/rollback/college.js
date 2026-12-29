// College, V5. Existing engine units are metres. All geometry participates
// in the original scene lifecycle and uses the same camera and depth buffer.
function campusMap(path,linear=false){
 const img=new Image(), tex=new ys(img)
 tex.wrapS=tex.wrapT=1000
 if(!linear)tex.colorSpace='srgb'
 tex.anisotropy=4
 img.onload=()=>tex.needsUpdate=true
 img.src=path
 return tex
}
function brickwork(){
 const m=new X({map:campusMap('/web-assets/campus-brick-diff-614f0df5e6069c2e.jpg'),
 normalMap:campusMap('/web-assets/campus-brick-normal-f77d318f18934035.jpg',true),
 roughnessMap:campusMap('/web-assets/campus-brick-rough-914bc12395778f29.jpg',true),
 color:0xe2997c,roughness:.91})
 m.normalScale.set(.65,.65)
 return m
}
function campusCourt(root,collision,brick){
 const stone=new X({map:campusMap('/web-assets/granite.jpg'),roughness:.52,color:0xbfcdd2})
 stone.bumpMap=stone.map;stone.bumpScale=.025
 const pane=new X({map:campusMap('/web-assets/sash.jpg'),roughness:.3,metalness:.14})
 const detail=new x9(),arcs=[],windows=[]
 for(const child of root.children){
  if(child.name==='meridian-court-pavers'||child.name.startsWith('meridian-entrance-apron'))child.material=stone
 }
 const frame=0x393e41,trim=0xe6d2ad
 for(const s of [-1,1]){
  // Three open bays on each approach. Columns share physical and visual bounds.
  const z=s*22
  for(const x of [-12,-4,4,12]){
   mO(root,collision,'arcade_'+s+'_'+x,x,0,z,1.08,6.25,2.4,brick)
   for(const [y,h,w] of [[.31,.62,1.18],[2.93,.22,1.24],[3.15,.18,1.3]]){
    detail.box(x,y,z,w,h,2.55,trim)
   }
  }
  for(const x of [-8,0,8])for(let j=0;j<26;j++){
   const a=(j+.5)*Math.PI/26,dx=Math.cos(a),dy=Math.sin(a)
   arcs.push([x+3.68*dx,3+2.68*dy,z,a,Math.hypot(3.68*dy,2.68*dx)*.124, j%3===0?0xc5ad8a:trim])
   const u=(j+.5)*7/26-3.5, bottom=3+2.72*Math.sqrt(1-(u/3.68)**2)
   detail.box(x+u,(bottom+6.25)/2,z,.275,6.25-bottom,2.22,0x803e2b)
  }
  detail.box(0,6.32,z,25.3,.26,2.84,trim)
  detail.box(0,6.54,z,25.45,.18,2.96,frame)
  detail.box(0,6.7,z,25.46,.13,3,trim)
  for(const side of [-1,1]){
   for(let k=-2;k<=2;k++){
    const x=s*15.91,b=side*13+k*2.56
    windows.push([x,b,s])
    detail.box(x,4.16,b,.35,.17,1.56,trim)
    detail.box(x,6.21,b,.32,.18,1.56,trim)
   }
  }
  // Corrugated intermodal cover, balanced by rotation about the midpoint.
  const x=10*s,b=4*s
  mO(root,collision,'cont_college_'+s,x,0,b,6,2.52,2.4,new X({color:0x135992,metalness:.33,roughness:.53}))
  for(const f of [-1,1]){
   for(let i=-13;i<=13;i++)detail.box(x+i*.207,1.26,b+f*1.206,.082,2.33,.047,0x236da2)
   for(const y of [.08,2.44])detail.box(x,y,b+f*1.21,5.99,.14,.06,0x123953)
   for(const u of [-.89,-.22,.22,.89])detail.box(x+3.02*f,1.26,b+u,.05,2.22,.045,0xb1b5b0)
  }
 }
 const arch=new rp(new Y(1,1,1),new X({roughness:.85}),arcs.length),obj=new wc()
 arcs.forEach(([x,y,z,a,w,c],i)=>{
   obj.position.set(x,y,z);obj.rotation.z=Math.atan2(3.68*Math.sin(a),2.68*Math.cos(a))
   obj.scale.set(.49,w,2.53);obj.updateMatrix();arch.setMatrixAt(i,obj.matrix);arch.setColorAt(i,new K(c))
 })
 const glass=new rp(new Eg(1.27,1.94),pane,windows.length)
 windows.forEach(([x,z,s],i)=>{
   obj.position.set(x,5.17,z);obj.rotation.set(0,-s*Math.PI/2,0);obj.scale.setScalar(1);obj.updateMatrix();glass.setMatrixAt(i,obj.matrix)
 })
 arch.castShadow=arch.receiveShadow=glass.receiveShadow=true
 root.add(arch,glass,detail.build('College • lintels and freight',new X({roughness:.74}),true))
 root.userData.college=true
}
function glacier(root,id){
 if(!['standard','glacial_crest'].includes(id))return
 const ice=new tS(5),inlay=new tS(6)
 for(const face of [-1,1]){
  for(let i=-6;i<=6;i++){
   const x=i*.192,z=face*.255,h=1.86+.22*Math.cos(i*2.3)
   ice.profile([0x1f78be,0x50d6ff,0x286faf,0x94e9ff][(i+8)%4],
    [[.12,.04,.024,z,x],[.5,.14,.052,z,x],[1.36,.12,.09,z,x],[h,.008,.006,z,x+i*.012]])
  }
  for(let s of [-1,1])for(let i=0;i<4;i++){
   inlay.pad(i===0?0xffda76:0xbf7723,s*(.55-i*.065),1.28-i*.129,face*.371,.99-i*.172,.098,.038,s*.48)
  }
  inlay.oval(0xffd071,0,1.08,face*.38,.143,.32,.067)
  inlay.oval(0x155089,0,1.12,face*.427,.085,.214,.044)
 }
 const facets=ice.mesh(root,.18,.22);facets.name='Ice mantle'
 facets.material.emissive.setHex(0x052742)
 inlay.mesh(root,.68,.24)
 const fracture=new tS(4)
 for(let s of [-1,1])for(let j=0;j<7;j++)for(let i=0;i<5;i++){
  const a=j*.89+i*.16
  fracture.pad(0xdffaff,.225*(i+1)*Math.cos(a),1.1+.18*(i+1)*Math.sin(a),s*.39,.315,.017,.012,a+.37)
 }
 const lines=fracture.mesh(root);lines.name='Ice fractures';lines.visible=false
 lines.material.emissive.setHex(0x75cfff)
}
function frostRail(root,d){
 const crest=new tS(5)
 for(let s of [-1,1])for(let i=0;i<6;i++){
  const x=d*(.45-i*.15),z=s*.055
  crest.pad(0xeab656,x,.024,z,.022,.086,.009,-.68)
  crest.pad(i%2?0x3ccaff:0x137ac8,x-.016,.024,z+.004*s,.025,.077,.012,-.68)
 }
 const m=crest.mesh(root,.53,.21);m.name='Cobalt • brushed inlay'
}
function dock(stage){
 const steel=new x9(),lamp=new x9()
 for(let i=-12;i<=12;i++){
  const x=i*.78
  steel.box(x,.46,-3.55,.055,.94,.068,0x233a4b)
  if(i%3===0)lamp.box(x,.92,-3.55,.12,.055,.11,0xffb556)
 }
 for(let y of [.22,.5,.9])steel.box(0,y,-3.55,19,.039,.05,0x58758b)
 for(const side of [-1,1])for(let j=0;j<6;j++){
  steel.box(side*(2.3+j*.47),.007,-1.2,.027,.01,4.7,0x244053)
  lamp.box(side*2.11,.014,-j*.64,.043,.013,.36,0x5be2ff)
 }
 stage.scene.add(steel.build('Quay • railings',new X({roughness:.39,metalness:.64})),lamp.build('Quay • lamps',new yd({toneMapped:false})))
}
// Software and low presets have no real-time shadow maps. Rasterize a
// single static projection along the actual sun vector at world setup.
function campusShade(game){
 const w=game.world
 if(!w.group.userData.college||(!game.isSoftwareGl&&game.config.graphicsPreset!=='low'))return
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1536
 const ctx=canvas.getContext('2d'),k=1536/88
 ctx.translate(768,768);ctx.scale(k,k);ctx.fillStyle='#071327'
 function project(x,z,width,depth,h,base=0){
  const dx=-i8.x/i8.y,dz=-i8.z/i8.y
  const steps=Math.ceil((h-base)*12)
  for(let j=0;j<=steps;j++){
    const y=base+(h-base)*j/Math.max(steps,1)
    ctx.fillRect(x+dx*y-width/2,z+dz*y-depth/2,width,depth)
  }
 }
 for(const a of w.obstacles)project((a.minX+a.maxX)/2,(a.minZ+a.maxZ)/2,a.maxX-a.minX,a.maxZ-a.minZ,a.maxY)
 for(const s of [-1,1])for(let j=-50;j<=50;j++){
  const x=j/4,t=(x+12)%8-4
  project(x,22*s,.27,2.6,6.73,3+2.5*Math.sqrt(Math.max(0,1-t*t/13.6)))
 }
 const tex=new am(canvas)
 const shadow=new J(new Eg(88,88),new yd({map:tex,opacity:.46,transparent:true,depthWrite:false}))
 shadow.rotation.x=-Math.PI/2;shadow.position.y=.026;shadow.name='Static solar projection'
 w.group.add(shadow)
}
