// Infinity • coastal verge. Original geometry and procedurally printed road atlas.
// Local maps only. Planted positions follow the visible ring mesh, not the
// analytic ground sampler, which diverges slightly on steep slopes.
function infinityWild(game){
  const map=game.config?.mapId, world=game.world, solar=map==='suryagarh'
  if((!solar&&map!=='ember_coast')||!world?.group||!game.renderer)return null
  const root=new G(), TAU=2*Math.PI, geo=world.group.children.find(e=>e.userData.flightTerrainFull)?.geometry
  const routes=world.group.getObjectByName('island-pbr-road-network')?.userData.segments||[]
  const vista=meridianField(game,{get value(){return wind.value}})
  const placeNames=solar?pE:fE, radius=world.arenaRadius, surf=geo?.attributes.position
  const preset=game.config.graphicsPreset, eco=game.isSoftwareGl||preset==='low', rich=!eco&&['high','ultra','cinematic'].includes(preset)
  const span=eco?19:rich?46:31, cell=4, cells=Math.ceil(span/cell)+1
  const screen=game.renderer.domElement, wind={value:0}, spare=[], storage=new Map(), nearby=[]
  const offsets=[], colliders=new Map(), cacheKey=(i,j)=>i*2048+j
  root.name='Infinity • coastal verge';world.group.add(root)
  for(let i=-cells;i<=cells;i++)for(let j=-cells;j<=cells;j++)
    if(i*i+j*j<=(cells+.5)**2)offsets.push({i,j,r:i*i+j*j})
  offsets.sort((a,b)=>a.r-b.r)

  // A compact occupancy index keeps grass out of buildings and paved areas.
  function block(a,b,c,d,margin=.24){
    a-=margin;b-=margin;c+=margin;d+=margin
    if(!Number.isFinite(a+b+c+d))return
    const rect={a,b,c,d}
    for(let i=Math.floor(a/cell);i<=Math.floor(c/cell);i++)
      for(let j=Math.floor(b/cell);j<=Math.floor(d/cell);j++){
        const k=cacheKey(i,j)
        if(!colliders.has(k))colliders.set(k,[])
        colliders.get(k).push(rect)
      }
  }
  for(const r of routes){
    const w=r.width*.5+.1
    if(r.axis==='x')block(r.start,r.fixed-w,r.end,r.fixed+w)
    else block(r.fixed-w,r.start,r.fixed+w,r.end)
  }
  for(const o of world.obstacles){
    if(o.maxX-o.minX>180||o.maxZ-o.minZ>180)continue
    block(o.minX,o.minZ,o.maxX,o.maxZ)
  }
  for(const t of TE)block(t.x0,t.z0,t.x1,t.z1)
  // Pavement beside the main intersection and runway paint.
  block(-9,-70,9,70);block(-66,-7,66,7)
  for(const [name,x,z] of placeNames){
    if(/Airstrip|Airfield/.test(name))block(x-63,z-62,x+63,z+62)
  }
  for(const l of world.lootSpots||[])block(l.position.x,l.position.z,l.position.x,l.position.z,.85)
  const solid=(boxes,x,z)=>boxes?.some(v=>x>=v.a&&x<=v.c&&z>=v.b&&z<=v.d)
  function ground(x,z,out){
    const d=Math.hypot(x,z)
    out.y=0;out.dx=0;out.dz=0
    if(d<133||d>radius-44)return
    if(!surf||!geo.parameters){out.y=world.groundHeightAt(x,z);return}
    const {thetaSegments:n,phiSegments:m,outerRadius:r}=geo.parameters
    const da=TAU/n, angle=(Math.atan2(-z,x)+TAU)%TAU
    const ray=Math.min(n-1,Math.floor(angle/da))
    const ring=Math.min(m-1,Math.floor(d*Math.cos(angle-(ray+.5)*da)/Math.cos(da*.5)*m/r))
    const a=ring*(n+1)+ray
    const h=surf.array
    // The diagonal runs from the next ring's start ray to the current ring's end ray.
    function solve(i,j,k){
      i*=3;j*=3;k*=3
      const px=x-h[i],pz=z-h[i+2],ax=h[j]-h[i],az=h[j+2]-h[i+2],ay=h[j+1]-h[i+1]
      const bx=h[k]-h[i],bz=h[k+2]-h[i+2],by=h[k+1]-h[i+1],inv=1/(ax*bz-az*bx)
      out.dx=(ay*bz-az*by)*inv;out.dz=(ax*by-ay*bx)*inv
      out.y=h[i+1]+out.dx*px+out.dz*pz
      return (px*(bz-az)+pz*(ax-bx))*inv
    }
    if(solve(a,a+n+1,a+1)>1)solve(a+n+2,a+n+1,a+1)
  }

  let seed=314159
  function rnd(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  // Each grass stalk has a bent spine with a dark root, a lit face and a dry tip.
  // A second mesh carries folded, tapered leaves and five-petal flower heads.
  function sprigs(flowers){
    const pos=[],colors=[]
    function point(v,tint,gain){
      pos.push(...v);colors.push(tint.r*gain,tint.g*gain,tint.b*gain)
    }
    const hue=new K()
    for(let k=0;k<(flowers?10:18);k++){
      const f=k*2.39996, s=Math.sin(f),c=Math.cos(f),d=.035+rnd()*.23
      const w=(flowers?.045:.012)*(.57+rnd()*.7),x=d*c,z=d*s
      const bend=.065+rnd()*(flowers?.27:.15),h=(.21+.21*rnd())*(1-.96*d)
      const a=[x-s*w*.4,-.035,z+c*w*.4],b=[x+s*w*.4,-.035,z-c*w*.4]
      const mid=[x+c*bend*.42,h*.72,z+s*bend*.42]
      const l=[mid[0]-s*w,mid[1],mid[2]+c*w],r=[mid[0]+s*w,mid[1],mid[2]-c*w],end=[x+c*bend,h,z+s*bend]
      hue.setHex(flowers?0x678241:0xd7dd9e)
      const tone=.64+.4*rnd()
      point(a,hue,.18);point(b,hue,.17);point(l,hue,tone*.72)
      point(l,hue,tone*.72);point(r,hue,tone);point(b,hue,.17)
      point(l,hue,tone*.72);point(r,hue,tone);point(end,hue,tone*1.39)
    }
    if(flowers)for(let i=0;i<4;i++){
      const x=(rnd()-.5)*.37,z=(rnd()-.5)*.37,h=.28+rnd()*.17
      hue.setHex(0x919740)
      point([x-.009,-.012,z],hue,.33);point([x+.009,-.012,z],hue,.38);point([x+.045,h,z],hue,1)
      hue.setHex(i===1?0xfff8cb:0xffbd4e)
      for(let j=0;j<5;j++){
        const a=j*TAU/5,c=Math.cos(a),s=Math.sin(a)
        const tip=[x+.045+.043*c,h+.018+.019*s,z+.043*s]
        point([x+.045,h,z],hue,.67)
        point([tip[0]-.02*s,tip[1],tip[2]+.02*c],hue,1.5)
        point([tip[0]+.02*s,tip[1]-.007,tip[2]-.02*c],hue,1.23)
      }
    }
    const g=new rd()
    g.setAttribute('position',new q(pos,3));g.setAttribute('color',new q(colors,3))
    return g
  }
  const foliage=new yd({vertexColors:true,side:2})
  foliage.onBeforeCompile=shader=>{
    shader.uniforms.vergeTime=wind
    shader.vertexShader='uniform float vergeTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      #ifdef USE_INSTANCING
      vec2 plot = instanceMatrix[3].xz;
      float pulse = sin(vergeTime*1.6 + dot(plot,vec2(.54,.27))) + .46*sin(dot(plot,vec2(.37,.16)) + vergeTime*2.81);
      float flex = pow(clamp(position.y*2.4,0.,1.),2.);
      transformed.xz+=vec2(.031,.015)*pulse*flex;
      #endif`)
  }
  function pool(name,g,m,count){
    const mesh=new rp(g,m,count)
    mesh.name=name;mesh.frustumCulled=false;mesh.count=0
    mesh.instanceMatrix.setUsage(35048)
    root.add(mesh)
    return mesh
  }
  const grass=pool('Dune grass • blades',sprigs(false),foliage,eco?380:rich?2280:1170)
  const bloom=pool('Coastal marigolds',sprigs(true),foliage,eco?38:rich?240:120)
  const stone=pool('Shell gravel',new Tg(1,0),new X({flatShading:true,roughness:.96}),eco?110:rich?430:220)
  stone.receiveShadow=true
  const rolls=[grass,bloom,stone],color=new K(),sample={}
  const green=new K(0x81a156),ochre=new K(0xd1ad64)
  const floor=new K(0x8b8372),lightStone=new K(0xcfb98f)
  const rngSeed=(i,j)=>(Math.imul(i,73856093)^Math.imul(j,19349663)^631567)>>>0
  function buildCell(i,j,arr){
    arr.length=0
    const tx=i*cell,tz=j*cell,boxes=colliders.get(cacheKey(i,j)),bio=sC(tx+2,tz+2,solar)
    const dunes=V.smoothstep(Math.hypot(tx,tz)/radius,.90,.99)
    const greenWeight=V.smoothstep(bio.wet,.26,.74)*(1-dunes)
    const moisture=.55*greenWeight+.2*(1-bio.rock)+.15+.1*Math.sin(.12*tx+.21*tz)
    seed=rngSeed(i,j)
    const n=Math.round(7+moisture*9),rndPatch=rnd()*.29
    for(let k=-3;k<n;k++){
      const x=tx+rnd()*cell,z=tz+rnd()*cell
      if(Math.hypot(x,z)>radius-6||solid(boxes,x,z))continue
      const rock=k<0,floret=k===1&&rnd()<moisture*.68
      const variant=.5+.22*Math.sin(.83*x+.36*z)+.2*Math.sin(.62*z-.29*x)+rndPatch
      if(!rock&&variant+moisture*.39<.54)continue
      ground(x,z,sample)
      const {y,dx,dz}=sample
      if(!Number.isFinite(y+dx+dz)||Math.abs(dx)+Math.abs(dz)>.92)continue
      const heading=rnd()*TAU
      let w=.63+rnd()*.79,h=w*(.36+.34*variant+.46*moisture),depth=w
      if(rock){
        w=.025+.112*rnd()**2;h=w*(.29+.25*rnd());depth=w*(.65+rnd()*.62)
        color.copy(floor).lerp(lightStone,dunes*.8+rnd()*.2).multiplyScalar(.46+rnd()*.5)
      }else if(floret){color.setHex(0xffffff).multiplyScalar(.84+rnd()*.24)}
      else color.copy(ochre).lerp(green,Math.min(1,greenWeight+.14*rnd())).multiplyScalar(.56+rnd()*.49)
      arr.push({x,z,y,dx,dz,s:Math.sin(heading),c:Math.cos(heading),w,h,depth,r:color.r,g:color.g,b:color.b,part:rock?stone:floret?bloom:grass,cut:rnd()})
    }
    return arr
  }
  // Stream a bounded number of new cells, starting directly beneath the
  // viewer. Traversing the island never allocates one global plant mesh.
  let ox=Infinity,oz=Infinity,next=0,pending=0
  function updateCells(px,pz){
    const cx=Math.floor(px/cell),cz=Math.floor(pz/cell)
    if(cx!==ox||cz!==oz){
      ox=cx;oz=cz;next=0
      dropFar()
    }
    let budget=eco?10:rich?28:16
    while(next<offsets.length&&budget>0){
      const offset=offsets[next++],i=offset.i+ox,j=offset.j+oz,key=cacheKey(i,j)
      if(storage.has(key))continue
      const arr=buildCell(i,j,spare.pop()||[])
      storage.set(key,{i,j,arr});budget--;pending++
    }
  }
  function dropFar(){
    for(const [k,c] of storage){
      const x=c.i-ox,z=c.j-oz
      if(x*x+z*z>(cells+1)**2){storage.delete(k);spare.push(c.arr)}
    }
  }
  function layout(px,pz){
    pending=0
    for(const m of rolls)m.count=0
    for(const offset of offsets){
      const i=offset.i+ox,j=offset.j+oz,key=cacheKey(i,j)
      const c=storage.get(key)
      if(!c)continue
      for(const p of c.arr){
        const m=p.part
        if(m.count>=m.instanceMatrix.count)continue
        const distance=(p.x-px)**2+(p.z-pz)**2
        const rr=m===stone?span*.6:span
        if(distance>rr*rr||distance>(eco?9:15)**2&&p.cut>Math.max(.11,1-distance/(rr*rr)*1.5))continue
        const envelope=1-V.smoothstep(distance,rr*rr*.52,rr*rr)
        const cos=p.c,sin=p.s,w=p.w*envelope,d=p.depth*envelope
        const matrix=m.instanceMatrix.array
        let at=m.count*16
        matrix[at++]=cos*w;matrix[at++]=(cos*p.dx-sin*p.dz)*w;matrix[at++]=-sin*w;matrix[at++]=0
        matrix[at++]=0;matrix[at++]=p.h*envelope;matrix[at++]=0;matrix[at++]=0
        matrix[at++]=sin*d;matrix[at++]=(sin*p.dx+cos*p.dz)*d;matrix[at++]=cos*d;matrix[at++]=0
        matrix[at++]=p.x;matrix[at++]=p.y;matrix[at++]=p.z;matrix[at++]=1
        m.setColorAt(m.count++,color.setRGB(p.r,p.g,p.b))
      }
    }
    for(const m of rolls){
      m.visible=m.count>0
      m.instanceMatrix.needsUpdate=true
      if(m.instanceColor)m.instanceColor.needsUpdate=true
    }
    if(screen?.dataset)screen.dataset.coastalGrass=String(grass.count)
  }

  // Route names, target distances and branches come from the same table as
  // the road mesh. The two sides of a sign must give opposite directions.
  const textures=[]
  function routeMarkers(){
    if(typeof document==='undefined'||routes.length<3)return
    const atlas=document.createElement('canvas')
    atlas.width=1024;atlas.height=1024
    const ctx=atlas.getContext('2d')
    if(!ctx)return
    const rails=new x9(),vertices=[],uv=[],indices=[]
    let used=0
    for(const [name,tx,tz] of placeNames){
      if(used>=32||!routes.some(r=>r.axis==='x'&&r.fixed===tz&&r.start<=tx&&r.end>=tx))continue
      const x=7.36*Math.sign(tx)
      let z
      for(const dir of [Math.sign(-tz)||1,Math.sign(tz)||-1]){
        const b=tz+dir*8.5
        if(!solid(colliders.get(cacheKey(Math.floor(x/cell),Math.floor(b/cell))),x,b)){
          z=b;break
        }
      }
      if(z===undefined)continue
      ground(x,z,sample)
      const h=sample.y,top=h+2.62
      rails.box(x,h+1.37,z,.09,2.74,.09,0x888983)
      rails.box(x,h+.18,z,.15,.43,.15,0x363833)
      rails.box(x,h+.48,z,.106,.13,.106,0xf8b134)
      rails.box(x,top,z,3.20,.86,.10,0x263c3d)
      for(const dir of [-1,1]){
        const col=used%4,row=2*Math.floor(used/4)+(dir>0?1:0)
        const left=col*256,up=row*64
        ctx.save();ctx.translate(left,up)
        ctx.fillStyle='#264545';ctx.fillRect(0,0,256,64)
        ctx.fillStyle='#125653';ctx.fillRect(2,2,252,60)
        ctx.lineWidth=1.5;ctx.strokeStyle='#cadfcd';ctx.strokeRect(4,4,248,56)
        ctx.fillStyle='#f6f7dd';ctx.font='bold 20px sans-serif'
        ctx.fillText(name.toUpperCase(),13,32,186)
        ctx.font='bold 13px sans-serif';ctx.fillStyle='#f8cc81'
        ctx.fillText('WAY '+String(used+1).padStart(2,'0')+'   /   '+(Math.round(Math.abs(tx)/10)*10)+' m',13,51)
        ctx.translate(225,32);ctx.scale(dir*Math.sign(tx),1)
        ctx.fillStyle='#f7f5d9';ctx.beginPath();ctx.moveTo(-18,-4)
        for(const p of [[3,-4],[3,-15],[19,0],[3,15],[3,4],[-18,4]])ctx.lineTo(...p)
        ctx.closePath();ctx.fill();ctx.restore()
        for(let j=0;j<155;j++){
          ctx.fillStyle=j%2?'rgba(255,255,218,.11)':'rgba(18,17,9,.23)'
          ctx.fillRect(left+rnd()*253,up+rnd()*63,1+rnd()*2,.7+rnd())
        }
        const face=z+dir*.052,start=vertices.length/3
        for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
          vertices.push(x+dir*1.59*a,top+.423*b,face)
          uv.push((left+128+a*127)/1024,1-(up+32-b*31)/1024)
        }
        indices.push(start,start+1,start+2,start,start+2,start+3)
      }
      used++
    }
    if(!used)return
    const sheet=new am(atlas);sheet.colorSpace='srgb';sheet.anisotropy=eco?1:4;textures.push(sheet)
    const g=new rd()
    g.setAttribute('position',new q(vertices,3));g.setAttribute('uv',new q(uv,2));g.setIndex(indices)
    const signs=new J(g,new yd({map:sheet}))
    signs.name='Island highway • district markers'
    // Cut signs before their text becomes illegible and fold in their backing frames.
    const supports=rails.build('Galvanized markers',new X({roughness:.7,metalness:.18}))
    root.add(signs,supports);nearby.push(signs,supports)
  }
  routeMarkers()

  // Low roadside guide reflectors. Ground-tinted feet prevent white bases
  // from appearing suspended in low-contrast sandy verges.
  const reflectors=pool('Weathered lane reflectors',new Y(1,1,1),new X({roughness:.73}),520)
  const pose=new wc()
  function roadside(px,pz){
    const reach=eco?62:127
    reflectors.count=0
    function box(x,y,z,sx,sy,sz,shade){
      if(reflectors.count>=reflectors.instanceMatrix.count)return
      pose.scale.set(sx,sy,sz);pose.position.set(x,y,z);pose.updateMatrix()
      reflectors.setMatrixAt(reflectors.count,pose.matrix)
      reflectors.setColorAt(reflectors.count++,color.setHex(shade))
    }
    for(const r of routes){
      const across=r.axis==='x',center=across?px:pz,side=across?pz:px
      if(Math.abs(side-r.fixed)>reach)continue
      const start=Math.max(r.start+10,center-reach),end=Math.min(r.end-10,center+reach)
      for(let t=Math.ceil(start/26)*26;t<end;t+=26){
        if(Math.abs(t)<79&&Math.abs(r.fixed)<79)continue
        for(const dir of [-1,1]){
          const v=r.fixed+dir*(r.width/2+.57),x=across?t:v,z=across?v:t
          const key=cacheKey(Math.floor(x/cell),Math.floor(z/cell))
          if(solid(colliders.get(key),x,z))continue
          ground(x,z,sample)
          const h=sample.y
          box(x,h+.25,z,.114,.55,.119,0xc8c7ae)
          box(x,h+.43,z,.123,.137,.127,0x373735)
          box(x,h+.437,z,across?.134:.064,.057,across?.064:.134,dir>0?0xf1b441:0xdf6540)
          box(x,h+.057,z,.149,.162,.155,0x777466)
        }
      }
    }
    reflectors.visible=!!reflectors.count
    reflectors.instanceMatrix.needsUpdate=true
    if(reflectors.instanceColor)reflectors.instanceColor.needsUpdate=true
  }

  let lastX=Infinity,lastZ=Infinity,postX=Infinity,postZ=Infinity,closed=false
  const local=[...rolls,reflectors]
  for(const m of local)m.visible=false
  return {
    tick(dt){
      if(closed||!game.player?.position)return
      const {x,z,y}=game.player.position
      if(!Number.isFinite(x+z+y))return
      vista(x,z)
      wind.value+=Math.min(.1,Math.max(0,Number(dt)||0))
      const air=game.player.dropState&&game.player.dropState!=='landed'
      for(const m of nearby)m.visible=Math.abs(x)<240&&!air
      if(air){
        for(const m of local)m.visible=false
        lastX=postX=Infinity
        return
      }
      if(next<offsets.length||Math.floor(x/cell)!==ox||Math.floor(z/cell)!==oz)updateCells(x,z)
      if(Math.hypot(x-lastX,z-lastZ)>2.6||pending>=40||pending>0&&next===offsets.length){
        lastX=x;lastZ=z;layout(x,z)
      }
      if(Math.hypot(x-postX,z-postZ)>18){
        postX=x;postZ=z;roadside(x,z)
      }
    },
    dispose(){
      if(closed)return
      closed=true
      root.removeFromParent();ck(root)
      for(const tex of textures)tex.dispose()
      storage.clear();colliders.clear();spare.length=0
      if(screen?.dataset)delete screen.dataset.coastalGrass
    }
  }
}
