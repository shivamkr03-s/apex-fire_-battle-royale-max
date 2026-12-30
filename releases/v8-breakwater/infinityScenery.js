// Kestrel Key • original runtime art. Ground is level throughout the 88 m
// simulation radius. The foreshore, beacon and distant relief are offshore.
function infinityScenery(group,worldData,preset='high',software=false){
 const low=software||preset==='low'||(globalThis.navigator?.deviceMemory||8)<=3
 const rich=!low&&(preset==='high'||preset==='ultra'||preset==='cinematic')
 const {cos,sin,PI,sqrt,hypot}=Math,tau=2*PI
 let seed=91734
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
 const choose=a=>a[Math.floor(rnd()*a.length)]
 const TA=[],motion={value:0},pose=new wc()
 function canvas(w,h=w){
  const c=document.createElement('canvas');c.width=w;c.height=h
  return c.getContext('2d',{willReadFrequently:true})
 }
 function map(ctx,tile=0,color=true){
  const tex=new am(ctx.canvas)
  tex.anisotropy=low?2:4
  if(color)tex.colorSpace='srgb'
  if(tile){tex.wrapS=tex.wrapT=1000;tex.repeat.set(tile,tile)}
  TA.push(tex)
  return tex
 }
 function grain(ctx,power,streak=0){
  const {width:w,height:h}=ctx.canvas,data=ctx.getImageData(0,0,w,h),d=data.data
  for(let y=0;y<h;y++){
   const stripe=(rnd()-.5)*streak
   for(let j=4*w*y,end=j+4*w;j<end;j+=4){
    const l=stripe+(rnd()-.5)*power
    d[j]+=l;d[j+1]+=l;d[j+2]+=l
   }
  }
  ctx.putImageData(data,0,0)
 }
 function bake(name,geo,m,shadow=false){
  const node=new J(geo,m)
  node.name=name;node.receiveShadow=shadow;group.add(node);return node
 }
 function geometry(positions,uv,colors,indices){
  const geo=new rd()
  geo.setAttribute('position',new q(positions,3))
  if(uv)geo.setAttribute('uv',new q(uv,2))
  if(colors)geo.setAttribute('color',new q(colors,3))
  if(indices)geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
 }
 function instance(name,geometry,material,items,shadow=false){
  const mesh=new rp(geometry,material,items.length)
  for(let i=0;i<items.length;i++){
   const [x,y,z,sx,sy,sz,col,ry=0,rz=0,rx=0]=items[i]
   pose.position.set(x,y,z);pose.scale.set(sx,sy,sz);pose.rotation.set(rx,ry,rz);pose.updateMatrix()
   mesh.setMatrixAt(i,pose.matrix)
   if(col!=null)mesh.setColorAt(i,new K(col))
  }
  mesh.name=name;mesh.receiveShadow=shadow;mesh.castShadow=shadow
  mesh.computeBoundingSphere();group.add(mesh);return mesh
 }
 const points=worldData.boxes.map(o=>({id:o.id,x:(o.minX+o.maxX)/2,z:(o.minZ+o.maxZ)/2,w:o.maxX-o.minX,d:o.maxZ-o.minZ,h:o.maxY,kind:o.kind}))
 const shoreAngle=a=>92+1.42*sin(a*6+.6)+1.16*cos(a*11)+.57*sin(a*17)
 function surface(name,radial,bands,material){
  const pos=[],uv=[],idx=[],N=160
  for(let j=0;j<bands.length;j++)for(let k=0;k<=N;k++){
   const a=k*tau/N,[r,y,s]=radial(a,bands[j])
   const x=cos(a)*r,z=sin(a)*r
   pos.push(x,y,z);uv.push(.5+x/(2*s),.5-z/(2*s))
   if(j&&k){const t=j*(N+1)+k;idx.push(t-N-2,t,t-1,t-N-2,t-N-1,t)}
  }
  // Winding faces +Y. Canvas coordinates match world x,z.
  const geo=geometry(pos,uv,null,idx)
  const normal=geo.getAttribute('normal')
  for(let i=0;i<normal.count;i++)normal.setXYZ(i,0,1,0)
  const mesh=bake(name,geo,material,true);return mesh
 }
 const groundCtx=canvas(low?1280:rich?2048:1536),ctx=groundCtx,S=ctx.canvas.width/200
 ctx.scale(S,S);ctx.translate(100,100)
 const sand=ctx.createRadialGradient(0,0,8,0,0,93)
 for(const [p,c] of [[0,'#977f57'],[.16,'#81774b'],[.41,'#697449'],[.72,'#717e46'],[.84,'#8d8c53'],[.92,'#bdab79'],[1,'#e6ca91']])sand.addColorStop(p,c)
 ctx.fillStyle=sand;ctx.fillRect(-100,-100,200,200)
 function patch(x,z,w,h,col,angle=0){
  ctx.save();ctx.translate(x,z);ctx.rotate(angle);ctx.scale(w,h)
  const g=ctx.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00')
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 for(let i=0;i<1100;i++){
  const a=rnd()*tau,r=sqrt(rnd())*84
  patch(cos(a)*r,sin(a)*r,1+rnd()*12,.4+rnd()*6,choose(['#8b754a8c','#c2b17a86','#39452c69','#36453076','#90a45a56']),a)
 }
 for(let i=0;i<13500;i++){
  const a=rnd()*tau,r=sqrt(rnd())*84
  ctx.fillStyle=i%3?'#12251822':'#faf1c42a'
  ctx.fillRect(cos(a)*r,sin(a)*r,.03+rnd()*.95,.04+rnd()*.45)
 }
 // A ring road and eight curved feeders. The bends pass between the fixed
 // tower colliders and the outer compounds rather than through their walls.
 function line(w,col,dash=[]){ctx.lineWidth=w;ctx.setLineDash(dash);ctx.strokeStyle=col;ctx.stroke()}
 function roads(){
  ctx.beginPath();ctx.arc(0,0,38,0,tau)
  for(let n=0;n<8;n++){
   const a=n*PI/4,b=a+.18
   ctx.moveTo(0,0);ctx.lineTo(cos(a)*30,sin(a)*30)
   ctx.quadraticCurveTo(cos(a)*39,sin(a)*39,cos(b)*47,sin(b)*47)
   ctx.lineTo(cos(b)*65,sin(b)*65)
  }
 }
 ctx.lineCap='round';ctx.lineJoin='round';roads()
 line(8,'#cab4885a');line(6.65,'#b3a17a');line(5.7,'#69605b');line(5.3,'#cfc6a4');line(5.12,'#625f5b')
 line(3.9,'#3b3c4038');line(3.16,'#6d6b6452');line(1.9,'#44474738');line(1.32,'#666360')
 line(.129,'#e7c279',[1.9,2.3])
 for(let j=0;j<8;j++){
  ctx.save();ctx.rotate(j*PI/4);ctx.fillStyle='#ded1b4a0'
  for(const r of [11,34]){ctx.fillRect(r,-2.45,.20,2.26);ctx.fillRect(r,.13,.20,2.25)}
  ctx.restore()
 }
 ctx.setLineDash([])
 for(let i=0;i<850;i++){
  const a=rnd()*tau,r=38+(rnd()-.5)*7
  ctx.fillStyle=choose(['#1e221c32','#b0956140','#efdeb62e'])
  ctx.fillRect(cos(a)*r,sin(a)*r,.1+rnd()*.46,.06+rnd()*.25)
 }
 for(const {x,z,w,h,d,kind} of points){
  if(kind==='tree'){
   patch(x,z,1.8,1.8,'#221714af')
   for(let i=0;i<8;i++)patch(x-3+cos(i*.785)*1.4,z-2.6+sin(i*.785)*1.4,2.1,.55,'#17201e78',i*.785)
   continue
  }
  if(kind==='crate')continue
  {
   ctx.fillStyle='#8e8876';ctx.fillRect(x-w/2-.79,z-d/2-.79,w+1.58,d+1.58)
   ctx.fillStyle='#a8a294';ctx.fillRect(x-w/2-.61,z-d/2-.61,w+1.22,d+1.22)
  }
  ctx.fillStyle='#10191f6f';ctx.beginPath()
  const dx=-h*.46,dz=-h*.41
  for(const [xx,zz] of [[-w*.5+dx,-d*.5+dz],[w*.5+dx,-d*.5+dz],[w*.5,-d*.5],[w*.5,d*.5],[-w*.5,d*.5],[-w*.5+dx,d*.5+dz]])ctx.lineTo(x+xx,z+zz)
  ctx.closePath();ctx.fill()
  patch(x,z,w*.9,d*.9,'#1b1b15df')
 }
 for(let i=0;i<3;i++){
  ctx.beginPath()
  for(let j=0;j<360;j++){
   const a=tau*j/360,r=shoreAngle(a)-1.25+i*.44
   ctx.lineTo(cos(a)*r,sin(a)*r)
  }
  ctx.closePath();line(2.5-i*.45,['#aa926455','#846e5444','#68534333'][i])
 }
 grain(ctx,22)
 const rough=canvas(128);rough.fillStyle='#888';rough.fillRect(0,0,128,128);grain(rough,111,12)
 // Independent micro-occlusion at 1.5 cm per texel for scrapes and pits.
 // A non-colour data map keeps the visible grain independent of the coarse
 // road texture, including low quality profiles.
 const pores=canvas(256)
 pores.fillStyle='#e7e7e7';pores.fillRect(0,0,256,256)
 for(let j=0;j<6400;j++){
  pores.fillStyle=choose(['#48484894','#5959596b','#7878786a','#39393948'])
  const x=rnd()*256,y=rnd()*256
  pores.fillRect(x,y,1+rnd()*2,.66+rnd()*1.3)
  pores.fillStyle='#ffffffad';pores.fillRect(x+.25,y+1.15,1+rnd()*1.8,.56)
 }
 grain(pores,58)
 const earth=new X({map:map(ctx),aoMap:map(pores,49,false),aoMapIntensity:.78,bumpMap:map(rough,58,false),bumpScale:low?.023:.032,roughness:.91})
 earth.addEventListener('dispose',()=>{for(const tex of TA)tex.dispose();TA.length=0})
 surface('Salt flats • service road', (a,k)=>[k===0?0:shoreAngle(a),0,100],[0,1],earth)
 const seaCtx=canvas(768)
 seaCtx.scale(3,3);seaCtx.translate(128,128)
 const seaTone=seaCtx.createRadialGradient(0,0,85,0,0,126)
 for(const [p,c] of [[0,'#abd9c3'],[.15,'#79c8c0'],[.27,'#44a8af'],[.5,'#257d90'],[.86,'#185a73'],[1,'#19526b']])seaTone.addColorStop(p,c)
 seaCtx.fillStyle=seaTone;seaCtx.fillRect(-128,-128,256,256)
 for(let i=0;i<1000;i++){
  const a=rnd()*tau,r=shoreAngle(a)+.12+Math.pow(rnd(),2)*3.6
  seaCtx.strokeStyle=rnd()>.4?'#eaffffb0':'#d6eeee8b';seaCtx.lineWidth=.11+rnd()*.4
  seaCtx.beginPath();seaCtx.arc(0,0,r,a,a+.004+rnd()*.025);seaCtx.stroke()
 }
 const waterRough=canvas(256)
 waterRough.fillStyle='#808080';waterRough.fillRect(0,0,256,256)
 for(let n=0;n<4000;n++){
  const x=rnd()*256,y=rnd()*256
  waterRough.fillStyle=rnd()>.55?'#afafaf80':'#47474780';waterRough.fillRect(x,y,3+rnd()*21,.4+rnd())
 }
 const ripples=map(waterRough,31,false)
 surface('Kestrel strait', (a,k)=>[k===0?0:k===1?126:385,-.075,128],[0,1,2],new X({map:map(seaCtx),bumpMap:ripples,bumpScale:.035,roughness:.26,metalness:.18}))

 // Weathered corrugated cladding, shutters and a cast-concrete plinth.
 // Unopenable service bays are visibly chained or shuttered, with no fake
 // passages into the solid colliders. Trim is recessed into each shell.
 function cladding(){
  const c=canvas(512)
  c.fillStyle='#eeeae1';c.fillRect(0,0,512,512)
  for(let i=0;i<512;i+=16){
   c.fillStyle='#888b8c';c.fillRect(i,0,3,512)
   c.fillStyle='#fff';c.fillRect(i+3,0,2,512)
   c.fillStyle='#c3bfb3';c.fillRect(i+6,0,3,512)
   for(let y=7;y<510;y+=98){
    c.fillStyle='#575443';c.fillRect(i+3,y,1.8,2)
    c.fillStyle='#fff';c.fillRect(i+3,y+2,2,1.5)
   }
  }
  for(let i=0;i<930;i++){
   const j=rnd()*512
   c.fillStyle=i%2?'#44230b25':'#2e2a2114'
   c.fillRect(j,0,1+rnd()*3,Math.pow(rnd(),4)*72)
   c.fillRect(j,512,1+rnd()*2,-Math.pow(rnd(),4)*75)
  }
  const fade=c.createLinearGradient(0,0,0,512)
  for(const [s,v] of [[0,'#1414126b'],[.20,'#14141200'],[.67,'#45413600'],[.91,'#3d332d53'],[1,'#16160fc4']])fade.addColorStop(s,v)
  c.fillStyle=fade;c.fillRect(0,0,512,512);grain(c,20,6);return map(c)
 }
 const shells=[],glass=[],mast=[],trunks=[]
 // Individual destructible props only. One small textured mesh and one
 // contact patch per crate. Neither is baked into the terrain texture.
 const freight=canvas(512)
 freight.fillStyle='#e1d6be';freight.fillRect(0,0,512,512)
 for(let i=0;i<512;i+=32){
  for(const [dx,color] of [[0,'#706552'],[3,'#bca78c'],[8,'#f1e8d4']]){
   freight.fillStyle=color;freight.fillRect(i+dx,0,3,512)
  }
 }
 for(let i=0;i<150;i++){
  freight.fillStyle='#68503130';freight.fillRect(rnd()*512,rnd()*408,2+rnd()*4,1+rnd()*100)
 }
 for(const a of [0,PI*.5,PI,1.5*PI]){
  freight.setTransform(1,0,0,1,256,256);freight.rotate(a)
  freight.fillStyle='#4c4c47';freight.fillRect(-256,-256,512,16)
  freight.fillStyle='#6e6b60';freight.fillRect(-256,-240,512,9)
  for(let i=-237;i<=248;i+=53){freight.fillStyle='#222';freight.fillRect(i,-248,5,5)}
 }
 freight.resetTransform()
 freight.fillStyle='#494e4d';freight.fillRect(310,178,117,114)
 freight.fillStyle='#faf8e5';freight.font='900 40px monospace';freight.fillText('K/8',332,231)
 for(let i=0;i<22;i++)freight.fillRect(318+i*4.5,250,1+rnd()*3,23)
 for(const side of [0,446]){
  freight.fillStyle='#444743';freight.fillRect(side+20,0,23,512)
  freight.fillStyle='#afaa9c';freight.fillRect(side+26,215,12,69)
 }
 grain(freight,31)
 const boxTex=map(freight),boxGeo=new Y(1,1,1)
 const shadowMap=canvas(32);shadowMap.shadowBlur=3;shadowMap.shadowColor='#000';shadowMap.fillRect(5,5,22,22)
 const shadowMat=new yd({transparent:true,opacity:.53,depthWrite:false,map:map(shadowMap),color:0x13171a})
 const shadowGeo=new Eg(1,1),crateMats=[0xb06b53,0x7e9598,0xd5a463,0xbca885,0x8e977b].map(color=>new X({color,map:boxTex,roughness:.75,bumpMap:low?null:boxTex,bumpScale:.016}))
 function freightProp(id,x,z,w,h,d){
  const root=new G()
  root.userData.breakableId=id;root.name='Freight '+id;root.position.set(x,0,z)
  const box=new J(boxGeo,choose(crateMats));box.position.y=h*.5;box.scale.set(w,h,d)
  box.castShadow=true;box.receiveShadow=true;root.add(box)
  const shadow=new J(shadowGeo,shadowMat);shadow.rotation.x=-PI/2;shadow.position.set(-h*.10,.012,-h*.10)
  shadow.scale.set(w*1.61,d*1.65,1);root.add(shadow)
  group.add(root)
 }
 const block=new x9(),dark=0x303e45,light=0xbdb7a0,silver=0x737f7c
 for(const {x,z,h,w,d,kind,id} of points){
  if(kind==='tree')continue
  const crate=kind==='crate',tower=kind==='tower'
  if(crate){freightProp(id,x,z,w,h,d);continue}
  const tint=tower?0xb0ae9f:choose([0x798582,0xc9b994,0x92978a,0xb67c51,0x738589])
  shells.push([x,h/2,z,w-.055,h-.02,d-.055,tint])
  const cap=tower?0x60696c:choose([0x475759,0x525d5b,0x614d42])
  block.box(x,h-.045,z,w+.04,.09,d+.04,cap)
  block.box(x,.115,z,w+.012,.23,d+.012,0x736e60)
  for(const side of [-1,1]){
   for(const v of [-1,1])block.box(x+side*(w*.5-.061),h*.5,z+v*(d*.5-.062),.157,h,.16,dark)
   const face=z+side*d*.5, flank=x+side*w*.5
   const accent=tower?0xc15b32:choose([0x456372,0xae613e,0x748880])
   block.box(x,h-.34,face,w,.22,.07,accent);block.box(flank,h-.34,z,.09,.22,d,accent)
   block.box(x,h-.115,face,w,.095,.115,dark)
   block.box(flank,h-.115,z,.126,.095,d,dark)
   // Upper continuous row of recessed factory windows with solid lower panels.
   const wy=h-.99,ww=w*.72
   block.box(x,wy,face,ww+.18,.9,.045,dark)
   glass.push([x,wy,face+side*.033,ww,.72,.024,0x466073])
   for(let j=-2;j<=2;j++)block.box(x+ww*j/6,wy,face+side*.05,.046,.78,.028,light)
   block.box(x,wy-.46,face,ww+.2,.072,.18,light)
   if(!tower){
    const width=w*.42
    block.box(x,.99,face,width+.18,2.08,.056,dark)
    block.box(x,.96,face+side*.033,width,1.88,.036,silver)
    for(let j=1;j<10;j++)block.box(x,j*.19,face+side*.054,width,.021,.016,dark)
    block.box(x,2.10,face,width+.35,.12,.24,accent)
    block.box(x-width*.64,1.7,face,.44,.33,.088,0xeab33e)
    block.box(x+width*.64,.88,face,.5,1.54,.093,0x555b51)
   }else{
    block.box(x,2.9,face,w,.42,.08,accent)
    for(let j=-1;j<=1;j++)block.box(x+j*.78,1.4,face,.58,1.46,.051,dark)
   }
   for(const v of [-1,1]){
    const zz=z+d*v*.245
    block.box(flank,wy,zz,.061,.93,d*.32,dark)
    glass.push([flank+side*.033,wy,zz,.022,.72,d*.30,0x536c77])
    block.box(flank+side*.048,wy,zz,.038,.80,.055,light)
    block.box(flank,1.4,zz,.08,.32,d*.22,dark)
   }
   const roofZ=z+side*d*.25
   block.box(x,h+.016,roofZ,w*.56,.043,d*.26,0x7f8885)
   for(let j=-1;j<=1;j++)block.box(x+j*w*.18,h+.042,roofZ,w*.168,.034,d*.234,0x324552)
  }
 }
 const tex=cladding()
 instance('Depot • bearing walls',new Y(1,1,1),new X({map:tex,roughness:.8,bumpMap:low?null:tex,bumpScale:.013}),shells,true)
 instance('Depot • clerestory glass',new Y(1,1,1),new X({roughness:.12,metalness:.52}),glass)
 // A knuckle of volcanic islands across the channel. Layered blue-grey
 // silhouettes are baked into vertex colours so the sky remains visible.
 const ridgePos=[],ridgeColor=[],ridgeIndex=[]
 function spur(x,z,rx,rz,h,deep,cliff=false){
  const levels=low?8:12,N=low?42:62,off=ridgePos.length/3,seed=rnd()*6.28
  const peak=new K(deep?0x98aeb8:cliff?0x686b51:0x758d7b)
  const base=new K(deep?0x84a1ad:cliff?0x524d43:0x657c7a)
  for(let k=0;k<levels;k++)for(let j=0;j<N;j++){
   const a=j*tau/N,t=k/(levels-1)
   const e=(1-t*t)*(.79+.12*sin(a*4+seed)+.09*sin(a*9)+.14*rnd())
   const nx=e*cos(a),nz=e*sin(a)
   const erosion=.21*sin(nx*8+seed)*cos(nz*7)+.08*sin(nx*25+seed)*sin(nz*19+seed)+.06*rnd()
   const y=t*h*(cliff?1.1:.93+erosion)-1.45
   const shade=.85+.075*cos(a-.7)+.10*rnd()+erosion*.15
   ridgePos.push(x+rx*(nx+.17*t),y,z+rz*(nz-.16*t))
   const col=base.clone().lerp(peak,Math.min(1,t*1.2)).multiplyScalar(shade)
   ridgeColor.push(col.r,col.g,col.b)
   if(k){const b=off+k*N+j,c=off+k*N+(j+1)%N;ridgeIndex.push(b-N,c-N,b,b,c-N,c)}
  }
 }
 for(let n=0;n<16;n++){
  const a=tau*n/16+.04*rnd(),r=243+rnd()*31
  spur(r*cos(a),r*sin(a),83+rnd()*28,64+rnd()*25,12+rnd()*24,true)
 }
 for(const [a,r,h] of [[.45,154,17],[1.86,161,25],[2.23,190,13],[3.67,175,21],[4.9,174,13],[5.33,160,8]]){
  spur(r*cos(a),r*sin(a),33+rnd()*13,25+rnd()*13,h,false)
 }
 spur(20,-131,18,13,6,false,true)
 bake('Bluewater • submerged ridges',geometry(ridgePos,null,ridgeColor,ridgeIndex),new yd({vertexColors:true,side:2}))
 // Offshore daymark and gallery. The lantern revolves around the shore.
 block.box(20,3.96,-131,5,1.35,4.5,0x725944)
 for(let i=0;i<5;i++)mast.push([20,5.7+i*2.4,-131,1.85-.14*i,2.44,1.85-.14*i,i%2?0xb53f28:0xe4dcbf])
 mast.push([20,16.52,-131,1.83,.42,1.83,dark],[20,17.49,-131,1.04,1.56,1.04,0x4a5c58],[20,18.42,-131,1.56,.42,1.56,dark])
 for(let k=0;k<8;k++){
  const a=k*PI/4
  block.box(20+1.53*cos(a),17.1,-131+1.53*sin(a),.09,.87,.09,dark)
 }
 for(const [x,z] of [[-2,-112],[112,14],[-114,-19]]){
  // Channel markers outside the walkable area.
  mast.push([x,.22,z,1.05,.57,1.05,0xa2592f],[x,1.51,z,.23,2.35,.23,0xaf692c],[x,2.72,z,.36,.38,.36,0xf7d4a2])
 }
 instance('Channel markers',new um(.91,1,1,14),new X({roughness:.67,metalness:.14}),mast)
 const lamp=bake('Three-mile light',new Y(.8,.4,.4),new yd({color:0xffdf97}))
 group.add(block.build('Kestrel • masonry, rooflights and trim',new X({roughness:.77}),false))

 // Crown strips taper, bend and split into small pinnate leaves. Only
 // upper fronds move, so the trunks stay on the server's collision axes.
 const palms=[],stones=[],bark=canvas(128)
 bark.fillStyle='#a3967a';bark.fillRect(0,0,128,128)
 for(let j=0;j<128;j+=6){bark.fillStyle='#584233';bark.fillRect(0,j,128,1.2);bark.fillStyle='#c1b185';bark.fillRect(0,j+1.3,128,1)}
 grain(bark,42,23)
 for(const {x,z,h,kind} of points)if(kind==='tree'){
  trunks.push([x,h*.5,z,.377,h,.377,0xba9e7e,rnd()*tau])
  palms.push([x,h-.08,z,.82+rnd()*.45,.84+rnd()*.35,.88+rnd()*.41,choose([0x82904d,0x607347,0x718951,0x94a25b]),rnd()*tau])
  for(let i=0;i<3;i++){
   const a=rnd()*tau,r=.46+rnd()*.38
   stones.push([x+r*cos(a),.048,z+r*sin(a),.13+rnd()*.28,.09+rnd()*.16,.16+rnd()*.19,0x887e69,a])
  }
 }
 instance('Salt palms • trunks',new um(.62,1,1,9),new X({map:map(bark),roughness:.94}),trunks,true)
 function foliageMaterial(amount,mode){
  const mat=new X({side:2,roughness:.94,vertexColors:true})
  if(!software){
   mat.customProgramCacheKey=()=>'coat-wind-'+mode
   mat.onBeforeCompile=shader=>{
    shader.uniforms.breezeClock=motion
    shader.vertexShader='uniform float breezeClock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     float windX=instanceMatrix[3].x*0.47 + instanceMatrix[3].z*0.29;
     float windPhase=windX+1.76*breezeClock;
     float windAmount=(sin(windPhase)+0.4*sin(windPhase*2.2))*${amount};
     transformed.x+=windAmount*${mode==='grass'?'position.y':'length(position.xz)'};
    `)
   }
  }
  return mat
 }
 const leaves=[],leafColor=[],leafTriangles=[]
 function vertex(x,y,z,tone){
  leaves.push(x,y,z);leafColor.push(tone,tone*.987,tone*.88)
 }
 for(let j=0;j<(low?10:14);j++){
  const a=j*2.4,stretch=2.75+rnd()*.94,loft=j%3===0?2.35:j%3===1?1.54:1.08
  const dir=cos(a),dirZ=sin(a),N=low?5:9,lum=.68+.23*loft
  for(let seg=0;seg<N;seg++){
   const offset=leaves.length/3
   for(const t of [seg/N,(seg+1)/N]){
    const r=t*stretch,y=loft*(sin(t*2.4)+.12*t)-t*t*2.26
    const bladeWidth=.05+.45*sin(PI*t)
    vertex(dir*r,y,dirZ*r,lum*(1.04+.2*t))
    const s=Math.min(.86,bladeWidth*1.4)
    for(const sign of [-1,1]){
     const side=sign*bladeWidth*(.77+.3*rnd()),ext=r+s*(.32+.33*rnd())
     vertex(dir*ext+side*dirZ,y-.17-s*.25,dirZ*ext-side*dir,lum*(.62+.22*rnd()))
    }
   }
   for(let k=1;k<=2;k++)leafTriangles.push(offset,offset+k,offset+3,offset+k,offset+k+3,offset+3)
  }
 }
 instance('Coastal crown • sea breeze',geometry(leaves,null,leafColor,leafTriangles),foliageMaterial(.042,'crown'),palms)
 // Low ground cover avoids the asphalt lanes and leaves all loot visible.
 const bunches=[],grassPos=[],grassLight=[],grassFaces=[]
 for(let j=0;j<(low?4:8);j++){
  const a=j*2.399,h=.14+rnd()*.23,w=.02+rnd()*.026
  const x=cos(a)*rnd()*.33,z=sin(a)*rnd()*.32,dx=w*sin(a),dz=w*cos(a),i=grassPos.length/3
  grassPos.push(x-dx,-.01,z+dz,x+dx,-.01,z-dz,x+.125*cos(a),h,z+.11*sin(a))
  grassLight.push(.38,.38,.32,.54,.54,.41,1.55,1.4,.9);grassFaces.push(i,i+1,i+2)
 }
 const count=low?745:rich?2100:1380
 for(let i=0;i<count;i++){
  const a=rnd()*tau,r=10+76*sqrt(rnd()),x=r*cos(a),z=r*sin(a)
  if(Math.abs(r-38)<4||r<65&&Math.abs(sin((a-(r>40?.18:0))*4))*r<15)continue
  if(worldData.boxes.some(o=>o.minX-1<x&&o.maxX+1>x&&o.minZ-1<z&&o.maxZ+1>z))continue
  const tone=choose([0x708143,0x6c7640,0x849456,0x9b8f59,0x72684b])
  for(let j=0;j<3;j++){
   const scale=.42+rnd()*.88
   bunches.push([x+rnd()-.5,.008,z+rnd()-.5,scale,scale,scale,tone,rnd()*tau])
  }
  if(i%5===0)stones.push([x,0,z,.08+rnd()*.24,.03+rnd()*.09,.08+rnd()*.2,choose([0x857967,0x685e4e,0x7d7968]),a])
 }
 instance('Dune grass',geometry(grassPos,null,grassLight,grassFaces),foliageMaterial(.25,'grass'),bunches)
 for(let i=0;i<(low?90:170);i++){
  const a=rnd()*tau,r=94+rnd()*6
  if(sin(a*8)<-.61)continue
  const s=rnd()*.96+.27
  stones.push([r*cos(a),-.24,r*sin(a),s*2.24,s*.9,s*1.78,choose([0x737061,0x84785c,0x686052]),rnd()*tau,.2])
 }
 instance('Tide pools and shingle',new Tg(1,1),new X({roughness:.83,flatShading:true}),stones)
 return seconds=>{
  motion.value=seconds
  ripples.offset.set((seconds*.064)%1,(seconds*.035)%1)
  lamp.position.set(20+cos(seconds*.92)*1.13,17.6,-131+sin(seconds*.92)*1.13)
  lamp.rotation.y=-seconds*.92
 }
}
