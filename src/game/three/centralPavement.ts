import * as THREE from 'three';
import type {ProceduralTexturePack} from './materials';
/** Original concrete service forecourts and segmented drainage shoulders.
 * All visual surfaces remain in the central flat terrain, outside the original
 * 10m roads and with no new collision or gameplay behavior. */
type Tile={x0:number,z0:number,x1:number,z1:number};
export const centralForecourts:readonly Tile[]=[
 {x0:-27,z0:-26,x1:-7,z1:-8},{x0:7,z0:-28,x1:30,z1:-8},
 {x0:-24,z0:25,x1:-8,z1:46},{x0:8,z0:25,x1:25,z1:46}
];
class Batch{
 p:number[]=[];u:number[]=[];c:number[]=[];i:number[]=[];
 quad(x0:number,z0:number,x1:number,z1:number,y:number,color:THREE.Color){
  if(x1-x0<.001||z1-z0<.001)return;const base=this.p.length/3;
  for(const [x,z] of [[x0,z0],[x0,z1],[x1,z1],[x1,z0]]){this.p.push(x,y,z);this.u.push(x/2.1,z/2.1);this.c.push(color.r,color.g,color.b);}
  this.i.push(base,base+1,base+2,base,base+2,base+3);
 }
 mesh(material:THREE.MeshStandardMaterial,name:string){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setIndex(this.i);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new THREE.Mesh(g,material);m.name=name;m.receiveShadow=true;return m;
 }
}
export function centralPavement(tex:ProceduralTexturePack){
 const root=new THREE.Group();root.name='central-weathered-service-pavement';
 const surface=new Batch(),metal=new Batch();
 const tone=new THREE.Color(0xa9aaa1),dark=new THREE.Color(0x40433e);
 let tileCount=0,curbCount=0;
 for(const pad of centralForecourts){
  for(let z=pad.z0;z<pad.z1;z+=2.75)for(let x=pad.x0;x<pad.x1;x+=2.75){
   // Distinct dry slabs and darker tropical dampness near the planted edge.
   // This is original vertex material response, not a new texture.
   const weather=.82+.16*(.5+.5*Math.sin(x*1.13+z*2.91));
   const damp=.5+.5*Math.sin(x*.42-z*.69),cool=new THREE.Color(0xcbd4c5);
   const c=tone.clone().multiplyScalar(weather*(.86+.14*damp)).lerp(cool,.08*damp);
   surface.quad(x+.019,z+.019,Math.min(x+2.75,pad.x1)-.019,Math.min(z+2.75,pad.z1)-.019,.019,c);tileCount++;
  }
 }
 // Flush shoulder slabs along the north-south route and a few east-west
 // service shoulders. They stop at central junction and never cover paint.
 for(const side of [-1,1])for(const axis of ['z','x'] as const){
  for(let a=-64;a<64;a+=2.1){
   const end=Math.min(a+2.1,64);if(a<7&&end> -7)continue;
   const low=side<0?-6.45:5.08,hi=side<0?-5.08:6.45;
   const f=(u:number,v:number,y:number,col:THREE.Color)=>axis==='z'?surface.quad(low,u,hi,v,y,col):surface.quad(u,low,v,hi,y,col);
   f(a+.015,end-.015,.018,tone.clone().multiplyScalar(.81+.16*(.5+.5*Math.sin(a*3.09+side))));
   // Original segmented kerb stone cap with narrow dark joint. Everything
   // remains a shallow, non-solid surface on the existing shoulder slab.
   const cap=(x0:number,x1:number,y:number,col:THREE.Color)=>axis==='z'
      ?surface.quad(x0,a+.032,x1,end-.032,y,col)
      :surface.quad(a+.032,x0,end-.032,x1,y,col);
   const inner=side<0?hi-.19:low+.025;
   const edge=side<0?hi-.025:low+.19;
   cap(inner,edge,.021,dark.clone().multiplyScalar(.92+.15*Math.sin(a*.83+side)));
   cap(inner+.026,edge-.026,.023,tone.clone().multiplyScalar(.96+.12*Math.sin(a*1.17+side)));
   curbCount++;
   // Small flush drain grate in selected slabs, dark base and visible bars.
   if(Math.round((a+64)/2.1)%7===5&&end-a>1.1){
    const l=(low+hi)/2-.26,h=l+.52,z0=a+.58,z1=z0+.65;
    const m=(x0:number,t0:number,x1:number,t1:number,y:number,col:THREE.Color)=>axis==='z'?metal.quad(x0,t0,x1,t1,y,col):metal.quad(t0,x0,t1,x1,y,col);
    m(l,z0,h,z1,.022,dark);
    for(let j=0;j<6;j++)m(l+.035,z0+.04+j*.102,h-.035,z0+.075+j*.102,.024,new THREE.Color(0x7f8279));
   }
  }
 }
 const concrete=tex.photo?.concrete;
 const mat=new THREE.MeshStandardMaterial({map:concrete?.map??tex.cobble,normalMap:concrete?.normalMap??null,roughnessMap:concrete?.roughnessMap??null,vertexColors:true,roughness:concrete?1:.87});
 mat.normalScale.set(.47,.47);
 const grille=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.28});
 root.add(surface.mesh(mat,'pavement-photographic-slabs'),metal.mesh(grille,'flush-drain-relief'));
 root.userData.forecourtTileCount=tileCount;root.userData.curbCapCount=curbCount;
 return root;
}
