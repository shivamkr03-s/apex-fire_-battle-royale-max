import * as T from 'three';
import type {CourtBlock} from './meridianCourt';
import type {ProceduralTexturePack} from './materials';
import {tile} from './landscape';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/** Architecture utilities for Meridian's original scene. Every modeled projection
 * is recessed within the same authored solid envelope (except millimetric paint).
 * No additional gameplay solids are registered by these decorative helpers. */
type Part={matrix:T.Matrix4;color:T.Color};
export class CourtInstances{
 private parts:Part[]=[];
 constructor(private geometry:T.BufferGeometry){}
 place(x:number,y:number,z:number,sx:number,sy:number,sz:number,color:number,yaw=0){
  const m=new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(sx,sy,sz)).setPosition(x,y,z);
  this.parts.push({matrix:m,color:new T.Color(color)});
 }
 build(name:string,material:T.MeshStandardMaterial,shadow=false){
  const m=new T.InstancedMesh(this.geometry,material,this.parts.length);
  this.parts.forEach((p,i)=>{m.setMatrixAt(i,p.matrix);m.setColorAt(i,p.color);});
  m.name=name;m.castShadow=shadow;m.receiveShadow=true;m.computeBoundingBox();m.computeBoundingSphere();return m;
 }
}
export const archPanel=(frame=false)=>{
 const s=new T.Shape();
 s.moveTo(-.5,0);s.lineTo(.5,0);s.lineTo(.5,.69);
 // A decco-style shallow round arch framed in the original facade.
 s.absellipse(0,.69,.5,.31,0,Math.PI,false,0);s.lineTo(-.5,0);s.closePath();
 if(frame){const opening=new T.Path();opening.moveTo(-.40,.09);opening.lineTo(-.40,.67);opening.absellipse(0,.67,.40,.24,Math.PI,0,true,0);opening.lineTo(.40,.09);opening.lineTo(-.40,.09);opening.closePath();s.holes.push(opening);}
 return new T.ExtrudeGeometry(s,{depth:1,curveSegments:9,bevelEnabled:false});
};

/** All plants are deterministic curved, folded lanceolate foliage geometry, not
 * flat green lids. Each blade has a curved midrib, tapered tip and visible
 * faceted underside. The photo-licensed cluster adds low interior leaf mass;
 * blades have real 3D shape even if no image/alpha texture can be decoded. */
function plantGeometry(planters:readonly CourtBlock[]){
 const p:number[]=[],colors:number[]=[],indices:number[]=[];
 const c=new T.Color();
 const green=[0x48653e,0x5a7749,0x6f8850,0x425e38,0x839564,0x587f50];
 const rnd=(i:number)=>{const v=Math.sin(i*12.9898+78.233)*43758.5453;return v-Math.floor(v);};
 let fi=0;
 for(const b of planters)for(let iz=0;iz<3;iz++)for(let ix=0;ix<3;ix++){
  const n=++fi,px=b.x+(ix-1)*.98+(rnd(n+11)-.5)*.15,pz=b.z+(iz-1)*1.0+(rnd(n+21)-.5)*.15;
  for(let leaf=0;leaf<10;leaf++){
   const k=n*31+leaf,a=leaf*2.399963+rnd(k)*.95,dx=Math.cos(a),dz=Math.sin(a);
   const length=.40+rnd(k+1)*.30,wide=.115+rnd(k+2)*.062,rise=.25+rnd(k+3)*.24; // bounds < .92
   const bend=(rnd(k+4)-.5)*.1;
   const start=p.length/3;
   for(let j=0;j<=5;j++){
    const t=j/5,profile=Math.pow(Math.max(0,Math.sin(Math.PI*t)),.79),l=length*t;
    const x=px+dx*l-dz*bend*t*t,z=pz+dz*l+dx*bend*t*t;
    const y=.365+rise*Math.sin(Math.PI*t*.88)+.014*t;
    for(const side of [-1,0,1]){
     p.push(x-side*dz*wide*profile,y+(side===0?.045*profile:.0),z+side*dx*wide*profile);
     c.setHex(green[(k+leaf)%green.length]).multiplyScalar(.83+.20*t+(side===0?.12:0));
     colors.push(c.r,c.g,c.b);
    }
    if(j<5){const a=start+j*3,b=a+3;for(let r=0;r<2;r++)indices.push(a+r,b+r,a+r+1,a+r+1,b+r,b+r+1);}
   }
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
 return g;
}
export function buildMeridianPlanterArt(planters:readonly CourtBlock[],tex:ProceduralTexturePack){
 const root=new T.Group();root.name='meridian-modeled-botanical-planters';
 const blades=new T.Mesh(plantGeometry(planters),new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.78,metalness:0}));
 blades.name='meridian-curved-3d-leaves';blades.castShadow=blades.receiveShadow=true;
 root.add(blades);
 if(tex.foliage){
  // Small crossed curved foliage surfaces form the dark inner shrub volume;
  // top leaves remain physically modeled. Alpha-tested, not transparent.
  const g=new T.PlaneGeometry(1,1,3,2);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++)p.setZ(i,.13*Math.sin((p.getX(i)+.5)*Math.PI)*Math.cos(p.getY(i)*Math.PI));
  g.computeVertexNormals();
  const inst=new CourtInstances(g);
  for(const b of planters)for(const x of [-.88,0,.88])for(const z of [-.88,0,.88]){
   for(const a of [Math.PI*.15,Math.PI*.68])inst.place(b.x+x,.62,b.z+z,.8,.47,.72,0xd9e0b9,a);
  }
  const m=new T.MeshStandardMaterial({map:tex.foliage,alphaTest:.43,side:T.DoubleSide,roughness:.93});
  root.add(inst.build('meridian-licensed-photographic-leaf-mass',m,false));
 }
 root.userData.bladeCount=planters.length*3*3*10;return root;
}

/** Physically scaled solid shell components. Group stays at scene origin so
 * bounds derive from the actual mesh extents and original collision box. */
export function shellBox(parent:T.Group,name:string,x:number,y:number,z:number,w:number,h:number,d:number,mat:T.Material,uv=2.3){
 const m=new T.Mesh(tile(new T.BoxGeometry(w,h,d),uv),mat);m.name=name;m.position.set(x,y,z);
 m.castShadow=m.receiveShadow=true;parent.add(m);return m;
}

/** Merge same-material shell components per registered obstacle. The resulting
 * render group keeps exact authored extents and semantic source-part metadata,
 * with a bounded number of draws regardless of trim complexity. */
export function compactMeridianShell(solid:T.Group){
 const materialGroups=new Map<T.Material,T.Mesh<T.BufferGeometry,T.Material>[]>();
 for(const child of solid.children){if(!(child instanceof T.Mesh)||Array.isArray(child.material))continue;
  const list=materialGroups.get(child.material)??[];list.push(child as T.Mesh<T.BufferGeometry,T.Material>);materialGroups.set(child.material,list);
 }
 for(const [mat,list] of materialGroups){
  if(list.length<2)continue;
  const parts=list.map(m=>{m.updateMatrix();return m.geometry.clone().applyMatrix4(m.matrix);});
  const merged=mergeGeometries(parts);
  parts.forEach(g=>g.dispose());
  if(!merged)continue;
  const replacement=new T.Mesh(merged,mat);replacement.name=list[0].name+'-batch';
  replacement.userData.sourcePartNames=list.map(m=>m.name);
  replacement.castShadow=replacement.receiveShadow=true;
  for(const m of list){solid.remove(m);m.geometry.dispose();}
  solid.add(replacement);
 }
}
