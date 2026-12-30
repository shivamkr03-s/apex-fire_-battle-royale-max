// Single binary payload, no network dependency or glTF decode on the critical path.
function meridianGeometry(name){
 const raw=atob(meridianMesh[name]),data=new DataView(Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer)
 const n=data.getUint16(0,true),pos=[],color=[],idx=[],tint=new K()
 let i=2
 for(let j=0;j<n;j++){
  pos.push(data.getInt16(i,true)/1500,data.getInt16(i+2,true)/1500,data.getInt16(i+4,true)/1500)
  tint.setHex(data.getUint8(i+6)*65536+data.getUint8(i+7)*256+data.getUint8(i+8))
  color.push(tint.r,tint.g,tint.b);i+=9
 }
 for(;i<data.byteLength;i+=2)idx.push(data.getUint16(i,true))
 const g=new rd();g.setAttribute('position',new q(pos,3));g.setAttribute('color',new q(color,3))
 g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return g
}
function meridianGround(world,x,z,r,grade=.26){
 const y=horseGround87(world,x,z)
 if(y==null||Math.hypot(x,z)>world.arenaRadius-r-3||!horseClear87(world.obstacles,x,z,y,r))return null
 for(const [a,b] of [[r,0],[-r,0],[0,r],[0,-r]])if(Math.abs((horseGround87(world,x+a,z+b)??-1e6)-y)>grade)return null
 if(world.vehicles?.some(v=>Math.hypot(v.position.x-x,v.position.z-z)<r+3))return null
 if(world.lootSpots?.some(l=>l.position&&Math.hypot(l.position.x-x,l.position.z-z)<r+1))return null
 return {x,y,z}
}
function meridianField(game,wind){
 const w=game.world,root=w.group,eco=game.isSoftwareGl||game.config.graphicsPreset==='low'
 const geo=meridianGeometry('Reservoir'),steel=new X({vertexColors:true,roughness:.73,metalness:.31,side:2})
 steel.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 res;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nres=position;')
  s.fragmentShader='varying vec3 res;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float stain=sin(dot(floor(res.xz*21.),vec2(6.7,7.2)));
   float shade=sin(res.y*42.+res.x*.5)*.06+stain*.15;
   diffuseColor.rgb*=vec3(1.0+shade*.53,1.0+shade,1.0+shade)*mix(.45,1.,smoothstep(0.,2.,res.y));`)
 }
 function post(x,z,y,r,height,kind){
  const o={id:'meridian_'+w.obstacles.length,kind,minX:x-r,maxX:x+r,minZ:z-r,maxZ:z+r,minY:y-.45,maxY:y+height,destructible:false}
  w.obstacles.push(o)
 }
 let seed=9675
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const sites=[],plants=[]
 const zones=game.config.mapId==='suryagarh'?pE:fE
 for(const [name,bx,bz] of [['Station',32,-27],...zones]){
  if(/Airstrip|Airfield|Observatory/.test(name))continue
  for(let k=0;k<22;k++){
   let a=2.4*k,d=k?24+k*1.7:0
   const x=bx+Math.sin(a)*d,z=bz+Math.cos(a)*d
   if(Math.abs(x)<13||Math.abs(z)<13)continue
   const site=meridianGround(w,x,z,3.9,.42)
   if(!site)continue
   const tower=new J(geo,steel);tower.name='Meridian waterworks';tower.position.set(x,site.y,z)
   tower.castShadow=!eco;tower.receiveShadow=true;root.add(tower);sites.push(site)
   post(x,z,site.y,.2,10.8,'wall')
   for(let i=0;i<6;i++){const b=i*Math.PI/3;post(x+2.78*Math.cos(b),z-2.78*Math.sin(b),site.y,.232,10.9,'wall')}
   break
  }
 }
 if(!sites.length){geo.dispose();steel.dispose()}
 const palms=meridianGeometry('FanPalm'),leaf=new X({vertexColors:true,roughness:.94,side:2})
 leaf.onBeforeCompile=s=>{
  s.uniforms.vergeWind=wind
  s.vertexShader='uniform float vergeWind;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  #ifdef USE_INSTANCING
   float sway=sin(vergeWind*1.62+instanceMatrix[3].x*.8+position.z*.58);
   transformed.x+=sway*.13*smoothstep(3.,8.,position.y);
   transformed.y+=sway*.062*smoothstep(1.,2.7,length(position.xz));
  #endif`)
 }
 const obj=new wc()
 for(const p of [...sites,...Array.from({length:28},(_,i)=>{let d=w.arenaRadius*(.83+.12*rnd());return {x:Math.cos(i*2.4)*d,z:Math.sin(i*2.4)*d}})]){
  let n=0
  for(let j=0;j<9;j++){
   const angle=rnd()*6.283,d=5+rnd()*20,x=p.x+Math.sin(angle)*d,z=p.z+Math.cos(angle)*d
   if(Math.abs(x)<11||Math.abs(z)<12)continue
   const q=meridianGround(w,x,z,1.35,.59)
   if(!q)continue
   const scale=.73+rnd()*.78,spin=rnd()*6.28
   plants.push({...q,scale,spin});post(x,z,q.y,.2*scale,scale*5.74,'tree')
   if(++n>=5)break
  }
 }
 const batch=new rp(palms,leaf,Math.max(1,plants.length))
 batch.name='Meridian coastal palms';batch.frustumCulled=false;batch.count=0
 batch.receiveShadow=true;batch.castShadow=!eco;root.add(batch)
 const data=game.renderer.domElement.dataset
 data.reservoirs=String(sites.length);data.fanPalms=String(plants.length)
 let ox=Infinity,oz=Infinity
 return (x,z)=>{
  if((ox-x)**2+(oz-z)**2<8*8)return
  ox=x;oz=z;let n=0
  for(const p of plants)if((x-p.x)**2+(z-p.z)**2<(eco?125:265)**2){
   obj.position.set(p.x,p.y,p.z);obj.rotation.y=p.spin;obj.scale.setScalar(p.scale);obj.updateMatrix()
   batch.setMatrixAt(n++,obj.matrix)
  }
  batch.count=n;batch.instanceMatrix.needsUpdate=true;batch.visible=n>0
 }
}
// Favour the landing direction. Reject steep grades, rooftops, vehicles and walls.
function meridianDrop(world,at,yaw){
 const forward=Number.isFinite(yaw)?yaw:0
 for(const dist of [32,44,23,54,69,90]){
  for(let i=0;i<16;i++){
   const theta=(dist<50?forward:Math.atan2(-at.x,-at.z))+(i%2?-1:1)*Math.ceil(i*.5)*Math.PI/8
   const x=at.x+Math.sin(theta)*dist,z=at.z+Math.cos(theta)*dist
   const p=meridianGround(world,x,z,1.46,.27)
   if(p&&Math.abs(p.y-at.y)<dist*.27)return p
  }
 }
 return null
}
function meridianSmoke(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128
 const ctx=canvas.getContext('2d'),data=ctx.createImageData(128,128)
 let seed=974
 const v=Float32Array.from({length:16384},()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296))
 const sample=(x,y)=>v[(x&127)+(y&127)*128]
 const blend=(a,b,u)=>a+u*u*(3-2*u)*(b-a)
 function noise(x,y){let u=x%1,w=y%1;x=Math.floor(x);y=Math.floor(y);return blend(blend(sample(x,y),sample(x+1,y),u),blend(sample(x,y+1),sample(x+1,y+1),u),w)}
 for(let j=0;j<128;j++)for(let i=0;i<128;i++){
  let a=0,k=4*(j*128+i)
  for(let s=1;s<32;s*=2)a+=(noise(i*s/24,j*s/24)-.5)/s**.81
  const r=Math.hypot(i-64,j-64)/63
  data.data.set([Math.max(95,Math.min(255,216+61*a-j*.48)),Math.max(11,44+29*a-j*.23),23,Math.round(255*Math.min(1,Math.max(0,(1-r)*1.17+a*.53))*(1-V.smoothstep(r,.68,1)))],k)
 }
 ctx.putImageData(data,0,0)
 const tex=new am(canvas);tex.colorSpace=Ca
 const mat=new yd({map:tex,transparent:true,opacity:.68,depthWrite:false,toneMapped:false,side:2})
 mat.addEventListener('dispose',()=>tex.dispose())
 const smoke=new rp(new Eg(1,1),mat,28);smoke.name='Windblown signal';smoke.frustumCulled=false
 const o=new wc(),tint=new K()
 smoke.onBeforeRender=(renderer,scene,camera)=>{
  smoke.quaternion.copy(camera.quaternion)
  smoke.updateMatrixWorld(true)
 }
 return {smoke,update(time,dist){
  const local=dist<5
  mat.opacity=local?.25:.69
  for(let i=0;i<28;i++){
   const a=(i/28+time*.000188)%1,b=i*2.399+time*.00024
   const size=(.67+6.1*a**.86)*(.96+.22*Math.sin(b))
   o.position.set(a*a*3.8+.83*a*Math.sin(b*4)+.24*Math.sin(8*a),1.24+a*10,.03*i)
   o.scale.set(size,size*(1.09+.09*Math.sin(b)),1)
   o.rotation.z=b+.55*Math.cos(4*a)
   o.updateMatrix();smoke.setMatrixAt(i,o.matrix)
   smoke.setColorAt(i,tint.setRGB(1,1,1).multiplyScalar((1-V.smoothstep(a,.74,1))*(.82+.18*Math.sin(b*5))))
   o.scale.multiplyScalar(1-V.smoothstep(a,.83,1));o.updateMatrix();smoke.setMatrixAt(i,o.matrix)
  }
  smoke.instanceMatrix.needsUpdate=true;smoke.instanceColor.needsUpdate=true
 }}
}

// Street lamps are wall-mounted and clear existing traversable lanes.
// Bake the small-scale footing shadows and grit to one transparent decal.
function meridianCourt(game){
 const root=game.world.group
 if(!root.userData.college)return
 const c=document.createElement('canvas');c.width=c.height=game.isSoftwareGl?1024:2048
 const g=c.getContext('2d'),r=c.width/84
 g.translate(c.width/2,c.height/2);g.scale(r,r)
 let seed=905
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 for(const o of game.world.obstacles){
  if((o.minY??0)>.21||o.destructible||o.maxX-o.minX>62||o.maxZ-o.minZ>62)continue
  g.fillStyle='rgba(28,21,16,.053)'
  for(let j=0;j<10;j++){
   const k=.04+.94*(j*.1)**2
   g.fillRect(o.minX-k,o.minZ-k,o.maxX-o.minX+2*k,o.maxZ-o.minZ+2*k)
  }
 }
 for(let i=0;i<5000;i++){
  let x=(rnd()-.5)*66,z=(rnd()-.5)*74,size=.026+rnd()**3*.11
  g.save();g.translate(x,z);g.rotate(rnd()*6.28);g.fillStyle='#17181d76';g.fillRect(0,.012,size,.42*size)
  g.fillStyle=rnd()<.65?'#322a23ad':rnd()<.5?'#a9823bd6':'#b7b599a2'
  g.beginPath();g.moveTo(0,0);g.lineTo(size*.44,-size*.27);g.lineTo(size,0);g.lineTo(size*.36,.44*size);g.fill();g.restore()
 }
 const map=new am(c);map.colorSpace=Ca;map.anisotropy=4
 const mat=new yd({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
 mat.addEventListener('dispose',()=>map.dispose())
 const m=new J(new Eg(84,84),mat);m.name='Courtyard wear';m.rotation.x=-Math.PI/2;m.position.y=.034;root.add(m)
 const b=new x9(),lamps=new x9()
 for(let sign of [-1,1])for(let x of [-12,-4,4,12])for(let k of [-1,1]){
  const z=22*sign+k*1.48
  b.box(x,2.33,z-k*.147,.07,.079,.393,0x19242b)
  b.box(x,2.61,z,.26,.5,.26,0x202834)
  lamps.box(x,2.64,z,.211,.32,.284,0xf8deb1)
  lamps.box(x,2.64,z,.282,.316,.199,0xf8deb1)
  b.box(x,2.862,z,.366,.08,.36,0x3b3932)
  b.box(x,2.93,z,.146,.093,.16,0x3f474b)
 }
 root.add(b.build('Court lanterns',new X({metalness:.66,roughness:.58})),lamps.build('Court lights',new yd({toneMapped:false})))
}
