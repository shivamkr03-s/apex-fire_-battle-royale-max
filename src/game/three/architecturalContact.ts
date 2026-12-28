import * as THREE from 'three';
import type {ObstacleBox} from './worldBuilder';

/** World-space, baked contact occlusion. A compact feathered strip around
 * grounded architecture adds depth without more shadow cameras, textures,
 * post-process targets, collision shapes, or per-frame updates. */
export type ContactFootprint={minX:number;minZ:number;maxX:number;maxZ:number;reach:number;strength:number};
class ContactBatch{
  p:number[]=[];c:number[]=[];uv:number[]=[];idx:number[]=[];
  ring(points:(r:number)=>readonly (readonly [number,number])[],y:number,reach:number,strength:number){
    const base=this.p.length/3,n=points(0).length;
    // Inner/base contact; second band is a soft penumbra; outer is transparent.
    for(const [dist,alpha] of [[0,strength],[reach*.43,strength*.34],[reach,0]]){
      for(const [x,z] of points(dist)){
        this.p.push(x,y,z);this.c.push(.012,.017,.019,alpha);this.uv.push(x,z);
      }
    }
    for(let b=0;b<2;b++)for(let i=0;i<n;i++){
      const a=base+b*n+i,j=base+b*n+(i+1)%n,c=a+n,d=j+n;
      this.idx.push(a,c,d,a,d,j);
    }
  }
  rectangle(f:ContactFootprint,y:number){
    this.ring(r=>[[f.minX-r,f.minZ-r],[f.minX-r,f.maxZ+r],[f.maxX+r,f.maxZ+r],[f.maxX+r,f.minZ-r]],y,f.reach,f.strength);
  }
  circle(x:number,z:number,radius:number,reach:number,y:number,strength:number){
    this.ring(r=>Array.from({length:48},(_,i)=>{
      const a=-i*Math.PI*2/48;return [x+Math.cos(a)*(radius+r),z+Math.sin(a)*(radius+r)] as const;
    }),y,reach,strength);
  }
  mesh(material:THREE.MeshBasicMaterial,name:string){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,4));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
    g.setIndex(this.idx);g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();
    const m=new THREE.Mesh(g,material);m.name=name;m.renderOrder=2;
    return m;
  }
}
const material=()=>new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
const finite=(...v:number[])=>v.every(Number.isFinite);
export function architecturalFootprint(o:ObstacleBox,height:(x:number,z:number)=>number):ContactFootprint|null{
  // Avoid animated/deletable objects, tree trunks, elevated balconies, steps
  // and small interior details. Existing scene lighting handles those.
  if(o.door||o.destructible||o.id==='trunk'||o.id.endsWith('-step')||
     !finite(o.minX,o.minZ,o.maxX,o.maxZ,o.minY??0,o.maxY)||
     Math.abs(o.minY??0)>.065||o.maxY<.95)return null;
  const w=o.maxX-o.minX,d=o.maxZ-o.minZ;
  if(Math.min(w,d)<.20||Math.max(w,d)<2.2||w*d<.50||Math.max(w,d)>100)return null;
  const reach=THREE.MathUtils.clamp(.23+o.maxY*.12,.38,1.25);
  // Districts have explicit flat terrain pads. Restrict patches to these pads;
  // no planar decals floating over sloping terrain or sea-level cliffs.
  for(const x of [o.minX-reach,(o.minX+o.maxX)/2,o.maxX+reach])
    for(const z of [o.minZ-reach,(o.minZ+o.maxZ)/2,o.maxZ+reach])
      if(!(Math.abs(height(x,z))<.012))return null;
  return {minX:o.minX,minZ:o.minZ,maxX:o.maxX,maxZ:o.maxZ,reach,strength:THREE.MathUtils.clamp(.23+o.maxY*.014,.26,.40)};
}
export function buildArchitecturalContact(obstacles:readonly ObstacleBox[],height:(x:number,z:number)=>number){
  const root=new THREE.Group();root.name='coastal-architectural-contact';root.userData.airHidden=true;
  const chunks=new Map<string,ContactBatch>(),seen=new Set<string>();let count=0;
  for(const o of obstacles){
    const f=architecturalFootprint(o,height);if(!f)continue;
    const key=[f.minX,f.minZ,f.maxX,f.maxZ].map(v=>Math.round(v*100)).join(':');
    if(seen.has(key))continue;seen.add(key);
    const cell=Math.floor((f.minX+f.maxX)/512)+':'+Math.floor((f.minZ+f.maxZ)/512);
    const b=chunks.get(cell)??new ContactBatch();chunks.set(cell,b);
    b.rectangle(f,.033);count++;
  }
  const mat=material();
  for(const [key,b] of chunks)root.add(b.mesh(mat,'coastal-contact-'+key));
  if(!count)mat.dispose();
  root.userData.footprintCount=count;return root;
}
/** Subtle architectural contact under the atrium's real stage and pilasters.
 * One combined batch for the entire lobby, including the podium's curved base. */
export function buildAtriumContact(){
  const b=new ContactBatch(),y=-.009;
  b.circle(0,0,1.91,.46,y,.40);
  for(const side of [-1,1]){
    const x=side*2.44; b.rectangle({minX:x-.475,maxX:x+.475,minZ:-5.78,maxZ:-4.68,reach:.44,strength:.43},y);
    const wall=side*4.62;b.rectangle({minX:wall-1.1,maxX:wall+1.1,minZ:-6.35,maxZ:-5.19,reach:.56,strength:.40},y);
  }
  return b.mesh(material(),'atrium-architectural-contact');
}
