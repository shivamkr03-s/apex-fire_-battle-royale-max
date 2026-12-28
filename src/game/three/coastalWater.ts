import * as THREE from 'three';
import type {ShoreProfile} from './shorelineArt';

/** Original in-game, single-surface ocean art. Radial surface bands put real
 * detail where the coast is visible, without reflection buffers or random geometry. */
function radialMesh(inner:number,outer:number,segments:number,profile?:ShoreProfile){
 const p:number[]=[],uv:number[]=[],colors:number[]=[],indices:number[]=[];
 const span=outer-inner,distances=[0,2,5,9,15,25,42,70,115,180,300,500,span].filter((x,i,a)=>x<=span&&a.indexOf(x)===i).sort((a,b)=>a-b);
 const shallow=new THREE.Color('#438f90'),mid=new THREE.Color('#2e7283'),deep=new THREE.Color('#24556b');
 for(const d of distances){
  const base=d<38?shallow.clone().lerp(mid,THREE.MathUtils.smoothstep(d,0,38)):mid.clone().lerp(deep,THREE.MathUtils.smoothstep(d,38,165));
  for(let i=0;i<=segments;i++){
   const a=i/segments*Math.PI*2;
   // The irregular sand/water seam has exactly the same profile on both meshes.
   // Fade offshore before the far edge, preserving the original ocean bound.
   const r=inner+d+(profile?.extension(a)??0)*(1-THREE.MathUtils.smoothstep(d,0,90));
   const x=r*Math.cos(a),z=r*Math.sin(a);
   const shoreFactor=(1-THREE.MathUtils.smoothstep(d,0,115));
   const s=.87+.13*(.5+.5*Math.sin(a*9+.3)*Math.cos(a*17));
   const tint=base.clone().multiplyScalar(1-(1-s)*shoreFactor);
   p.push(x,0,z);uv.push(x/18,z/18);colors.push(tint.r,tint.g,tint.b);
  }
 }
 for(let j=0;j<distances.length-1;j++)for(let i=0;i<segments;i++){
  const a=j*(segments+1)+i,b=a+segments+1;indices.push(a,a+1,b,a+1,b+1,b);
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();return geo;
}
function foamMesh(radius:number,segments:number,profile?:ShoreProfile){
 const p:number[]=[],colors:number[]=[],idx:number[]=[];
 const foam=new THREE.Color('#dce9d9'),rings=4;
 for(const [offset,width,opacity] of [[3.1,.9,.45],[7.4,1.25,.25]]){
  const start=p.length/3;
  for(let j=0;j<rings;j++)for(let i=0;i<=segments;i++){
   const a=i/segments*Math.PI*2,edge=j/(rings-1)*2-1;
   const uneven=.49*Math.sin(a*19)+.25*Math.cos(a*37+offset)+.16*Math.sin(a*59);
   const r=radius+offset+(profile?.extension(a)??0)*(1-THREE.MathUtils.smoothstep(offset,0,90))+uneven+edge*width;
   const grain=.48+.52*Math.abs(Math.sin(a*41+offset)*Math.cos(a*23));
   // Broken wash bands rather than an uninterrupted uniform white ring.
   const patch=profile?THREE.MathUtils.smoothstep(.23+.25*Math.sin(a*11+offset*.8)+.25*Math.sin(a*29+offset),.04,.50):1;
   p.push(r*Math.cos(a),.025,r*Math.sin(a));
   colors.push(foam.r,foam.g,foam.b,(1-Math.abs(edge))*opacity*grain*patch);
  }
  for(let j=0;j<rings-1;j++)for(let i=0;i<segments;i++){
   const a=start+j*(segments+1)+i,b=a+segments+1;idx.push(a,a+1,b,a+1,b+1,b);
  }
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));g.setIndex(idx);g.computeVertexNormals();return g;
}
export function createCoastalWater(inner:number,outer:number,water:THREE.Texture,y=-.15,profile?:ShoreProfile){
 const group=new THREE.Group();group.name='coastal-water';group.position.y=y;
 const segments=profile?.segments??(inner<200?64:128);
 const mesh=new THREE.Mesh(radialMesh(inner,outer,segments,profile),new THREE.MeshStandardMaterial({
  color:0xffffff,vertexColors:true,bumpMap:water,bumpScale:.055,roughness:.32,metalness:.08,
 }));mesh.name='depth-tinted-ocean';group.add(mesh);
 const foam=new THREE.Mesh(foamMesh(inner,segments,profile),new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,opacity:.8}));
 foam.name='shore-breakers';foam.renderOrder=4;foam.userData.airHidden=true;group.add(foam);
 group.userData.shoreRadius=inner;
 return group;
}
export function animateCoastalWater(group:THREE.Object3D,time:number){
 const foam=group.getObjectByName('shore-breakers') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>|undefined;
 if(!foam||!Number.isFinite(time))return;
 const radius=group.userData.shoreRadius;
 foam.scale.set(1+Math.sin(time*.64)*.48/radius,1,1+Math.sin(time*.64)*.48/radius);
 foam.material.opacity=.67+.15*Math.sin(time*.87);
}
