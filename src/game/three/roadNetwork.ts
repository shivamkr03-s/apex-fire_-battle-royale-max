import * as THREE from 'three';
export type RoadSegment={axis:'x'|'z';start:number;end:number;fixed:number;width:number};
type District=readonly [string,number,number];
export function islandRoadSegments(extended:boolean,sun:boolean,sites:readonly District[]):RoadSegment[]{
 const end=extended?(sun?1200:940):114;
 const segments:RoadSegment[]=[{axis:'x',start:-end,end,fixed:0,width:10},{axis:'z',start:-end,end,fixed:0,width:10}];
 if(extended)for(const [i,[,x,z]] of sites.entries()){
  if(!sun&&(i===3||i===7))continue;
  if(Math.abs(x)>.01)segments.push({axis:'x',start:Math.min(0,x),end:Math.max(0,x),fixed:z,width:7});
 }
 return segments;
}

type Corners=readonly [THREE.Color,THREE.Color,THREE.Color,THREE.Color];
class RibbonBatch{
 p:number[]=[];uv:number[]=[];colors:number[]=[];indices:number[]=[];
 add(x0:number,z0:number,x1:number,z1:number,y:number,c:THREE.Color|Corners){
  if(x1<=x0||z1<=z0)return;
  const base=this.p.length/3;
  const vertices=[[x0,z0],[x0,z1],[x1,z1],[x1,z0]];
  vertices.forEach(([x,z],i)=>{
   const shade=c instanceof THREE.Color?c:c[i];
   this.p.push(x,y,z);this.uv.push(x/5,z/5);this.colors.push(shade.r,shade.g,shade.b);
  });
  this.indices.push(base,base+1,base+2,base,base+2,base+3);
 }
 segment(s:RoadSegment,from:number,to:number,offset:number,width:number,y:number,c:THREE.Color){
  const k=s.fixed+offset;
  if(s.axis==='x')this.add(from,k-width/2,to,k+width/2,y,c);
  else this.add(k-width/2,from,k+width/2,to,y,c);
 }
 /** Shades at low/high cross-section offsets on the two ends of a strip. */
 strip(s:RoadSegment,from:number,to:number,lo:number,hi:number,y:number,c:Corners){
  if(s.axis==='x')this.add(from,s.fixed+lo,to,s.fixed+hi,y,c);
  else this.add(s.fixed+lo,from,s.fixed+hi,to,y,[c[0],c[3],c[2],c[1]]);
 }
 mesh(mat:THREE.MeshStandardMaterial,name:string){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));g.setIndex(this.indices);g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new THREE.Mesh(g,mat);mesh.name=name;mesh.receiveShadow=true;return mesh;
 }
}

// Original, deterministic weathering. The broad cross-section has worn tire
// tracks, a dirty outer edge and lighter asphalt between tracks. The local
// photographic normal/roughness remain in place at a continuous world scale.
const sections=[-.5,-.44,-.34,-.25,-.14,0,.14,.25,.34,.44,.5] as const;
const baseResponse=[.72,.91,.70,.97,.76,.90,.76,.97,.70,.91,.72] as const;
function weatherTone(s:RoadSegment,from:number,j:number,base:THREE.Color){
 const worldX=s.axis==='x'?from:s.fixed+sections[j]*s.width;
 const worldZ=s.axis==='z'?from:s.fixed+sections[j]*s.width;
 const f=.95+.05*Math.sin(worldX*.11+worldZ*.17)+.025*Math.sin(worldX*.41-worldZ*.26);
 const response=THREE.MathUtils.lerp(1,baseResponse[j],.74+.19*Math.sin(from*.023+s.fixed*.04));
 const color=base.clone().multiplyScalar(f*response);
 if(j===0||j===sections.length-1)color.multiply(new THREE.Color(0xe9dec5));
 return color;
}
function random01(seed:number){
 // Integer hash, not global Math.random; identical art in every recreation.
 let n=(seed|0)^0x5c9e42ad;
 n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);
 return ((n^(n>>>16))>>>0)/4294967295;
}
function roadBands(s:RoadSegment,y:number,batch:RibbonBatch,base:THREE.Color){
 // The main play area receives shorter longitudinal shading segments; distant
 // roads use longer interpolated segments for the same two draw calls.
 const knots=[s.start,s.end];
 for(let a=Math.ceil(s.start/52)*52;a<s.end;a+=52)if(a>s.start)knots.push(a);
 if(Math.abs(s.fixed)<.01)for(let a=-104;a<=104;a+=13)if(a>s.start&&a<s.end)knots.push(a);
 const points=[...new Set(knots)].sort((a,b)=>a-b);
 for(let k=1;k<points.length;k++){
  const a=points[k-1],b=points[k];
  const tonesA=sections.map((_,j)=>weatherTone(s,a,j,base)),tonesB=sections.map((_,j)=>weatherTone(s,b,j,base));
  for(let j=1;j<sections.length;j++)batch.strip(s,a,b,sections[j-1]*s.width,sections[j]*s.width,y,[tonesA[j-1],tonesA[j],tonesB[j],tonesB[j-1]]);
 }
}
/** Two batched meshes with continuous, photograph-backed road wear, flush
 * repaired asphalt and chipped original markings. No new collision geometry,
 * terrain edits, road footprint extensions or external assets. */
export function buildIslandRoadNetwork(segments:RoadSegment[],tarmac:THREE.MeshStandardMaterial){
 const group=new THREE.Group();group.name='island-pbr-road-network';
 const surface=new RibbonBatch(),paint=new RibbonBatch(),white=new THREE.Color('#b4b1a1'),yellow=new THREE.Color('#e0c388');
 const north=segments[1];
 let repairCount=0,crosswalkBars=0,baseTriangles=0;
 segments.forEach((s,i)=>{
  // Branches take a subtle higher surface at the intersection rather than z-fighting.
  const y=i===0?.028:i===1?.03:.038+i*.00012;
  const shade=new THREE.Color(i<2?'#e4e0d7':'#c8c8bd');
  const before=surface.indices.length/3;
  roadBands(s,y,surface,shade);
  baseTriangles+=surface.indices.length/3-before;
  // Keep junction paint open; no raised curbs or collision geometry.
  const junctions=s.axis==='z'?segments.filter(t=>t.axis==='x'&&t.start<=s.fixed&&s.fixed<=t.end).map(t=>({at:t.fixed,half:t.width/2+.65})): [{at:north.fixed,half:north.width/2+.65}];
  const crosses=(a:number,b:number)=>junctions.some(j=>a<j.at+j.half&&b>j.at-j.half);
  // Small dark repair seams and slightly newer asphalt panels. Both layers
  // are inside the previous roadway and below its existing paint elevation.
  const repairAt=new Set<number>();
  for(let a=Math.ceil(s.start/86)*86+19;a<s.end-3;a+=86)repairAt.add(a);
  if(i<2)for(let a=-91;a<=91;a+=23)if(a>s.start+3&&a<s.end-3)repairAt.add(a);
  let lastRepairEnd=-Infinity;
  for(const a of [...repairAt].sort((a,b)=>a-b)){
    const seed=Math.round(a*31+s.fixed*17+i*997);
    const length=2.2+random01(seed)*3.5,b=a+length;
    if(a<lastRepairEnd+.15||b>s.end-.3||crosses(a-.15,b+.15))continue;
    lastRepairEnd=b;
    const off=(random01(seed+1)<.5?-1:1)*s.width*(.185+random01(seed+2)*.11);
    const width=Math.min(s.width*.24,.65+random01(seed+3)*1.15);
    const seam=shade.clone().multiplyScalar(.47);
    const fresher=shade.clone().multiplyScalar(.76+random01(seed+4)*.115);
    surface.segment(s,a,b,off,width+.09,y+.0035,seam);
    surface.segment(s,a+.055,b-.055,off,width-.035,y+.005,fresher);
    repairCount++;
  }
  for(let a=Math.ceil(s.start/8)*8;a<s.end;a+=8){
   const b=Math.min(s.end,a+2.8);
   const worn=yellow.clone().multiplyScalar(.66+.33*random01(Math.round(a*29+i*157)));
   const atCrosswalk=i<2&&((a< -6.95&&b> -9.15)||(a<9.15&&b>6.95));
   if(b-a>.2&&!crosses(a,b)&&!atCrosswalk){
    // Occasional asymmetric chip keeps the road marking visibly weathered.
    if(random01(Math.round(a*47+i*359))<.23&&b-a>1.5){
     paint.segment(s,a,a+.95,0,.135,y+.013,worn);
     paint.segment(s,a+1.07,b,0,.115,y+.013,worn.clone().multiplyScalar(.85));
    }else paint.segment(s,a,b,0,.135,y+.013,worn);
   }
  }
  // Cut the edge stripes at every perpendicular road so it reads as a real junction.
  const cuts=junctions.map(j=>[Math.max(s.start,j.at-j.half),Math.min(s.end,j.at+j.half)] as const).filter(([a,b])=>a<b).sort((a,b)=>a[0]-b[0]);
  let start=s.start;
  for(const [a,b] of [...cuts,[s.end,s.end] as const]){
   if(a>start)for(const side of [-1,1])for(let u=start;u<a;u+=34){
    const v=Math.min(a,u+34),seed=Math.round(u*43+side*211+i*619),chip=random01(seed)<.28?.135:0;
    const shade=white.clone().multiplyScalar(.72+.27*random01(seed+1));
    paint.segment(s,u,Math.max(u,v-chip),side*(s.width/2-.28),.11,y+.012,shade);
   }
   start=Math.max(start,b);
  }
  // The primary service junction has faded pedestrian bars on both approaches.
  // All bars stay within the original asphalt, leaving the cross itself clear.
  if(i<2)for(const side of [-1,1]){
   const a=side<0?-9.15:6.95,b=a+2.2;
   if(a<s.start||b>s.end||crosses(a,b))continue;
   for(let x=-s.width/2+.83;x<=s.width/2-.83;x+=.97){
    const color=white.clone().multiplyScalar(.61+.34*random01(Math.round(x*614+side*17+i*907)));
    paint.segment(s,a,b,x,.52,y+.014,color);crosswalkBars++;
   }
  }
 });
 const roadMat=tarmac.clone();roadMat.vertexColors=true;roadMat.color.set(0xffffff);
 // Paint gets the same very faint micro-normal response as the underlying road.
 const paintMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.87,metalness:0,normalMap:tarmac.normalMap});
 paintMat.normalScale.set(.19,.19);
 group.add(surface.mesh(roadMat,'road-photo-asphalt'),paint.mesh(paintMat,'road-surface-markings'));
 group.userData.segments=segments;group.userData.surfaceTriangles=surface.indices.length/3;group.userData.baseTriangles=baseTriangles;
 group.userData.paintTriangles=paint.indices.length/3;group.userData.roadRepairCount=repairCount;group.userData.crosswalkBars=crosswalkBars;
 return group;
}
