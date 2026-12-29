// Architectural and vegetation layer shared by the playable world and map preview.
function northCampus(root,solids,brick,stone){
 const fittings=new x9(),wood=new tS(8),leaves=[],scatter=[]
 let seed=315
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const obstacle=(id,x,y,z,w,h,d,mat)=>mO(root,solids,'quad_'+id,x,y,z,w,h,d,mat)
 for(const s of [-1,1]){
  const z=s*22
  for(const x of [-12,-4,4,12]){
   for(let k=0;k<4;k++){
    const w=1.34-.06*k
    fittings.box(x,.08+.14*k,z,w,.118,2.71-.07*k,0x988b75)
    fittings.box(x,2.79+.108*k,z,1.13+.107*k,.092,2.44+.104*k,0xb7a58a)
   }
   for(const sign of [-1,1]){
    fittings.box(x+sign*.47,1.74,z,.103,2.2,2.5,0xbd9366)
    fittings.box(x,2.44,z+sign*1.25,.24,.36,.15,0x2c2e32)
    fittings.box(x,2.44,z+sign*1.34,.17,.26,.035,0xffc35e)
   }
   for(let j=0;j<17;j++){
    const dx=(rng()-.5)*2.2
    for(let k=0;k<5;k++)leaves.push([x+dx+.086*Math.sin(k),6.5-k*.29*rng()-.8*rng(),z+s*1.57,.84-k*.065])
   }
  }
  for(let side of [-1,1]){
   const x=side*7,b=s*11
   wood.profile(0x524333,[[0,.29,.27,b,x],[1,.19,.18,b,x],[3,.16,.17,b+.13,x+.14],[5,.055,.06,b,x-.34]])
   for(let l=0;l<10;l++){
    const dx=(rng()-.5)*4,dz=(rng()-.5)*3.5
    wood.profile(0x64513a,[[2.3,.087,.088,b,x],[3.5,.066,.066,b+dz*.55,x+dx*.5],[4.68,.028,.028,b+dz,x+dx]])
    for(let k=0;k<9;k++)leaves.push([x+dx+(rng()-.5)*2.6,4.2+2.57*rng(),b+dz+(rng()-.5)*2,2+1.6*rng()])
   }
   solids.push({id:'quad_tree_'+x+'_'+b,minX:x-.17,maxX:x+.17,minZ:b-.17,maxZ:b+.17,minY:.85,maxY:4})
   for(let k=0;k<56;k++)leaves.push([x+(rng()-.5)*3.35,.97+rng()*.41,b+(rng()-.5)*3.35,.74])
   for(let k=0;k<110;k++)scatter.push([x+(rng()-.5)*11,.036,b+(rng()-.5)*12,.06+.16*rng()])
   for(let j=0;j<4;j++)fittings.box(x, .46, b+s*(2.38+j*.115),2.1,.07,.093,0x835531)
   for(let j of [-1,1])fittings.box(x+j*.77,.22,b+s*2.56,.089,.44,.43,0x222929)
  }
  // Open teaching pavilion. The player can ascend from the court or enter below.
  let part=0
  const panel=(x,y,z,w,h,d,mat=brick)=>obstacle(s+'_'+part++,x*s,y,z*s,w,h,d,mat)
  panel(19.3,2.9,0,8,.22,9,stone)
  panel(23.15,0,0,.3,2.9,9)
  for(const dir of [-1,1]){
   panel(19.3,0,4.35*dir,8,.74,.3)
   for(const x of [15.5,19.3,22.9])panel(x,0,4.35*dir,.4,2.9,.4)
   panel(19.3,3.12,4.35*dir,8,.65,.28)
   panel(15.49,0,dir*2.81,.38,2.9,3.38)
  }
  panel(23.12,3.12,0,.34,.7,8.6)
  fittings.box(22.96*s,1.7,0,.09,1.5,4.2,0x183b33)
  for(let k=0;k<3;k++){
   const x=(17.6+k*1.6)*s
   fittings.box(x,.79,2*s,.73,.08,2.8,0x8a5e39)
   for(let f of [-1,1])fittings.box(x,.39,(2+f*1.23)*s,.48,.78,.15,0x343637)
  }
  for(let k=0;k<16;k++){
   const x=6+.6*k,h=(k+1)*.195
   panel(x,0,-2.07,.6,h,2.35,stone)
   fittings.box((x-.29)*s,h,-2.07*s,.026,.025,2.34,0xd2b480)
  }
  // Clock tower behind the perimeter, visible across both approaches.
  const tower=(x,y,w,h,d,c)=>fittings.box(x,y,s*47,w,h,d,c)
  tower(0,6,5.75,12,5.75,0x853d2e)
  for(const y of [6,10.8,12.1,15.7])tower(0,y,6.23,.31,6.23,0xcdb598)
  tower(0,13.87,5.27,3.6,5.27,0xcba87f)
  for(let i=-1;i<=1;i++)fittings.box(i*1.4,13.86,s*44.33,.83,2.7,.19,0x25262a)
  for(let i=0;i<15;i++)tower(0,16+.29*i,6.24-.4*i,.31,6.24-.4*i,0x344143)
  tower(0,20,.07,4,.07,0xe5b976)
 }
 wood.mesh(root,.02,.96)
 root.add(fittings.build('Quadrangle • masonry and benches',new X({roughness:.78}),true))
 const leaf=campusMap('/web-assets/ph-foliage-cluster-20249b66e687b55d.png')
 const pose=new wc()
 for(const list of [leaves,scatter]){
  const floor=list===scatter
  const plants=new rp(new Eg(1,1),new X({map:leaf,alphaTest:.44,side:2,roughness:.83}),list.length)
  list.forEach(([x,y,z,size],i)=>{
   pose.position.set(x,y,z)
   pose.rotation.set(floor?-Math.PI/2:(rng()-.5)*1.64,floor?0:rng()*Math.PI,rng()*6.28)
   pose.scale.set(size,floor?size*.6:size,1);pose.updateMatrix()
   plants.setMatrixAt(i,pose.matrix);plants.setColorAt(i,new K(floor?0xffad44:rng()<.24?0xffbf65:0xb6dd8c))
  })
  plants.castShadow=!floor;plants.receiveShadow=true;root.add(plants)
 }
 const walk=new J(new Eg(30,64),stone)
 const uv=walk.geometry.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*9,uv.getY(i)*19)
 walk.rotation.x=-Math.PI/2;walk.position.y=.019;walk.receiveShadow=true;root.add(walk)
}
function monsoon(g){
 const group=g.world.group,steel=new x9()
 for(let side of [-1,1]){
  const x=side*31,z=side*20
  for(const dx of [-3,3])steel.box(x+dx,10,z,.86,20,1.4,0xbb6b23)
  steel.box(x,19.7,z,36,1.33,1.22,0xef9229)
  for(let i=0;i<20;i++)steel.box(x-17+i*1.75,20.6,z,.11,1.2,.12,0x48382e)
  steel.box(x,21.21,z,35,.13,.13,0xbb6620)
  for(let dx of [-.8,.8])steel.box(x-side*11+dx,15,z,.061,8,.061,0x323c42)
  steel.box(x-side*11,11,z,5.8,2.4,2.4,0x1c4754)
 }
 group.add(steel.build('Quay • gantry',new X({roughness:.53,metalness:.36}),true))
 const ground=group.children.find(m=>m.isMesh&&m.position.y===-.25)
 if(ground){ground.material=new X({map:campusMap('/web-assets/granite.jpg'),color:0x7590a6,metalness:.38,roughness:.23})}
 const rain=new rp(new Y(.009,.43,.009),new yd({transparent:true,opacity:.28,depthWrite:false,color:0xcce7ff}),g.isSoftwareGl?450:1700)
 const pose=new wc()
 for(let j=0;j<rain.count;j++){
  pose.position.set(Math.random()*48-24,Math.random()*36,Math.random()*48-24)
  pose.rotation.z=.145;pose.updateMatrix();rain.setMatrixAt(j,pose.matrix)
 }
 group.add(rain);g.downpour=rain
}
