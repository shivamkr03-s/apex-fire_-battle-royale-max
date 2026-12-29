// V6 accessories share the existing skeleton and animation clock.
function expeditionKit(rig,variant){
 if(!['field','studio'].includes(variant)||rig.torso.getObjectByName('Traverse pack'))return
 const web=new tS(12),buckles=new tS(8),cloth=0x263342,belt=0x161e25,trim=0x657581
 web.pad(cloth,0,.276,-.125,.326,.383,.146)
 web.pad(0x34424b,0,.324,-.198,.288,.232,.066)
 web.pad(belt,0,.16,-.202,.294,.099,.079)
 for(const k of [-1,1]){
  web.pad(belt,.104*k,.276,-.24,.029,.34,.014,k*.04)
  web.pad(cloth,.174*k,.215,-.135,.065,.171,.107,-k*.08)
  web.pad(belt,.174*k,.255,-.136,.074,.045,.115)
  web.pad(belt,.121*k,.415,-.052,.065,.115,.25,-k*.25)
  buckles.pad(trim,.104*k,.235,-.25,.045,.041,.012)
  buckles.pad(belt,.104*k,.235,-.258,.026,.021,.006)
  for(let j=0;j<5;j++)web.pad(0x475159,k*.167,.17+j*.036,-.175,.034,.012,.043)
 }
 web.pad(belt,0,.385,-.24,.15,.059,.01)
 for(let j=0;j<5;j++)web.pad(belt,0,.2+j*.028,-.238,.193,.013,.012)
 for(let j=0;j<3;j++)buckles.pad(0xff982d,(j-1)*.033,.385,-.247,.021,.029,.008,-.37)
 web.pad(belt,-.154,.456,-.13,.012,.222,.012,.1)
 web.mesh(rig.torso,.045,.85).name='Traverse pack'
 buckles.mesh(rig.torso,.53,.38)
}
function alpineRange(stage){
 // Layered 3D ridges with slope-dependent snow and banded rock
 const rand=(i,j)=>{let v=Math.sin(i*173.7+j*47.3)*39781;return v-Math.floor(v)}
 const {scene}=stage
 const noise=(x,z)=>{
   const a=Math.floor(x),b=Math.floor(z),smooth=t=>t*t*(3-2*t),tx=smooth(x-a),tz=smooth(z-b)
   const row=j=>rand(a,j)*(1-tx)+rand(a+1,j)*tx
   return row(b)*(1-tz)+row(b+1)*tz
 }
 for(let layer=0;layer<2;layer++){
  const w=280,h=65,geo=new Eg(1,1,w,h),pos=geo.attributes.position,col=[]
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
   const x=(i/w-.5)*100,z=-59+layer*18+j*.335
   const dx=x+30*layer,dz=z+6*layer
   let detail=0
   for(let f=.08;f<=1.3;f*=2)detail+=(.53-Math.abs(noise(dx*f,dz*f)-.5)*1.2)*.51/f
   const profile=.85+.35*Math.sin(x*.21+layer*1.8)+.15*Math.sin(x*.49)
   const peak=(layer?3.3:6.3)*profile+detail
   const y=peak*Math.pow(1-j/h,.84)-1.45
   pos.setXYZ(i+j*(w+1),x,y,z)
   const c=new K(layer?0x30485b:0x52718d)
   const snow=Math.min(1,Math.max(0,(y+detail*.5-4.9)*.76))
   c.lerp(new K(0xbde1ed),snow).multiplyScalar(.65+.4*noise(dx*2,dz*2))
   col.push(c.r,c.g,c.b)
  }
  geo.setAttribute('color',new q(col,3));geo.computeVertexNormals()
  const m=new J(geo,new X({vertexColors:true,side:2,roughness:.89,fog:false}))
  m.name='Fjord ridge '+layer;scene.add(m)
 }
 const water=new J(new Eg(110,60),new X({color:0x285674,metalness:.48,roughness:.23,envMapIntensity:1.45}))
 water.rotation.x=-Math.PI/2;water.position.set(0,-.65,-32);scene.add(water)
 const rail=new tS(6)
 for(const sign of [-1,1]){
  for(let j=0;j<7;j++){
   let x=sign*2.54,y=.24+j*.6
   rail.pad(0x142332,x,y,-2.9,.055,.89,.1,sign*(j%2?-.81:.81))
   rail.pad(0x586874,x,y,-2.9,.75,.062,.105)
  }
  for(let i=0;i<2;i++)rail.pad(0x213040,sign*(2.18+.72*i),1.9,-2.9,.104,4.6,.126)
  for(let i=0;i<8;i++)rail.pad(0xffa83e,sign*(1.72+.115*i),.14,-3.38,.069,.21,.068,-.4)
 }
 rail.mesh(scene,.49,.39)
}
function blueSteel(root,length){
 const b=new tS(10),gold=0xc38834, cobalt=0x104783
 for(const side of [-1,1]){
  const z=side*.053
  b.pad(cobalt,0,.002,z,length*.92,.089,.012)
  b.pad(gold,0,.041,z*1.13,length*.9,.005,.005)
  b.pad(gold,0,-.037,z*1.13,length*.9,.004,.005)
  for(const k of [-1,1])for(let i=0;i<3;i++)
    b.pad(i?gold:0xfade88,k*(.043-.008*i),.015-.013*i,z*1.17,.075-.013*i,.009,.005,k*.38)
  b.pad(0xffc456,0,.003,z*1.22,.029,.032,.006,.78)
  for(const k of [-1,1])b.oval(0xb0c3c7,k*length*.38,0,z*1.13,.006,.006,.005)
 }
 b.mesh(root,.46,.29).name='Dominion • inlaid receiver'
}
function alpineShield(root){
 const geom=new Eg(1,1,30,14),p=geom.attributes.position,cc=[]
 for(let i=0;i<p.count;i++){
  const a=i%31,b=Math.floor(i/31),u=a/15-1,t=1-b/14
  const noise=Math.sin(a*19.71+b*6.39+Math.sin(a*b*1.3)*2.9)
  const x=1.82*u*(1-.073*t**4),y=.025+t*(2.19-.13*Math.abs(u)+.103*Math.sin(a*4.8))
  p.setXYZ(i,x,y,.29-.29*u*u+.085*noise)
  const c=new K(t>.85||Math.abs(u)>.88?0x9adcff:0x1468ae).multiplyScalar(.65+noise*.28+t*.59)
  cc.push(c.r,c.g,c.b)
 }
 geom.setAttribute('color',new q(cc,3));geom.computeVertexNormals()
 const ice=new X({vertexColors:true,roughness:.18,metalness:.29,side:2,flatShading:true,envMapIntensity:1.65,emissive:0x062342})
 // Join front and back surfaces along all four boundaries.
 const edges=[]
 function bridge(i,j){
  for(const [index,sign] of [[i,1],[j,1],[i,-1],[i,-1],[j,1],[j,-1]]){
   edges.push(p.getX(index),p.getY(index),sign*(p.getZ(index)+.107))
  }
 }
 for(let i=0;i<30;i++){bridge(i,i+1);bridge(i+434,i+435)}
 for(let i=0;i<434;i+=31){bridge(i,i+31);bridge(i+30,i+61)}
 const caps=new rd()
 caps.setAttribute('position',new q(new Float32Array(edges),3));caps.computeVertexNormals()
 root.add(new J(caps,new X({color:0x98d7ee,roughness:.24,metalness:.26,side:2})))
 const flare=new tS(6)
 for(let face of [-1,1]){
  const shell=new J(geom,ice);shell.scale.z=face;shell.position.z=face*.107
  shell.castShadow=shell.receiveShadow=true;shell.name='Prismatic ice';root.add(shell)
  for(let i=-9;i<=9;i++){
   let x=i*.185,z=face*(.32-.062*x*x)
   flare.profile(i%2?0x90def9:0x367abd,[[.012,.16,.11,z,x],[.23,.128,.127,z,x],[.47+.27*Math.cos(i*4),.006,.009,z,x*.94]])
  }
  for(let k of [-1,1])for(let i=0;i<5;i++){
   const y=1.43-i*.127,z=.49*face,l=1.05-i*.145
   flare.pad(0x71401a,k*(l*.53+.047),y,z,l,.133,.065,k*.48)
   flare.pad(i%2?0xe69e35:0xffd66d,k*(l*.53+.047),y+.019,z*1.07,l,.079,.032,k*.48)
  }
  flare.pad(0xd69227,0,1.21,face*.55,.451,.451,.132,.785)
  flare.pad(0x122e54,0,1.21,face*.62,.328,.328,.053,.785)
  flare.oval(0x68e8ff,0,1.21,face*.66,.094,.177,.048)
 }
 flare.mesh(root,.43,.28)
 for(let stage=1;stage<=3;stage++){
  const cracks=new tS(4)
  for(const side of [-1,1])for(let j=0;j<8;j++){
   let x=Math.sin(stage*8)*.83,y=1.05+.47*Math.cos(stage*4)
   for(let i=0;i<7;i++){
    const a=j*.785+Math.sin(33*j+i*32+stage)*.61,dx=.175*Math.cos(a),dy=.175*Math.sin(a)
    if(Math.abs(x+dx)>1.7||y+dy<.1||y+dy>2)break
    cracks.pad(0xd0faff,x+dx/2,y+dy/2,side*(.497-.084*x*x),.185,.026-i*.003,.011,a)
    x+=dx;y+=dy
   }
  }
  const lines=cracks.mesh(root);lines.name='Fracture '+stage;lines.visible=false
  lines.material.emissive.setHex(0x75cfff)
 }
}
