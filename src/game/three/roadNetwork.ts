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
class RibbonBatch{
 p:number[]=[];uv:number[]=[];colors:number[]=[];indices:number[]=[];
 add(x0:number,z0:number,x1:number,z1:number,y:number,c:THREE.Color){
  if(x1<=x0||z1<=z0)return;
  const base=this.p.length/3;
  for(const [x,z] of [[x0,z0],[x0,z1],[x1,z1],[x1,z0]]){
   this.p.push(x,y,z);this.uv.push(x/5,z/5);this.colors.push(c.r,c.g,c.b);
  }
  this.indices.push(base,base+1,base+2,base,base+2,base+3);
 }
 segment(s:RoadSegment,from:number,to:number,offset:number,width:number,y:number,c:THREE.Color){
  const k=s.fixed+offset;
  if(s.axis==='x')this.add(from,k-width/2,to,k+width/2,y,c);
  else this.add(k-width/2,from,k+width/2,to,y,c);
 }
 mesh(mat:THREE.MeshStandardMaterial,name:string){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));g.setIndex(this.indices);g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,mat);mesh.name=name;mesh.receiveShadow=true;return mesh;
 }
}
/** Two flat world-space surface batches, with no new gameplay obstacles.
 * The footprints are the previous cross-island and district roads. */
export function buildIslandRoadNetwork(segments:RoadSegment[],tarmac:THREE.MeshStandardMaterial){
 const group=new THREE.Group();group.name='island-pbr-road-network';
 const surface=new RibbonBatch(),paint=new RibbonBatch(),white=new THREE.Color('#b4b1a1'),yellow=new THREE.Color('#e0c388');
 const north=segments[1];
 segments.forEach((s,i)=>{
  // Branches take a subtle higher surface at the intersection rather than z-fighting.
  const y=i===0?.028:i===1?.03:.038+i*.00012;
  const shade=new THREE.Color(i<2?'#e4e0d7':'#c8c8bd');
  surface.segment(s,s.start,s.end,0,s.width,y,shade);
  // Keep junction paint open; no raised curbs or collision geometry.
  const junctions=s.axis==='z'?segments.filter(t=>t.axis==='x'&&t.start<=s.fixed&&s.fixed<=t.end).map(t=>({at:t.fixed,half:t.width/2+.65})): [{at:north.fixed,half:north.width/2+.65}];
  const crosses=(a:number,b:number)=>junctions.some(j=>a<j.at+j.half&&b>j.at-j.half);
  for(let a=Math.ceil(s.start/8)*8;a<s.end;a+=8){
   const b=Math.min(s.end,a+2.8);
   if(b-a>.2&&!crosses(a,b))paint.segment(s,a,b,0,.135,y+.013,yellow);
  }
  // Cut the edge stripes at every perpendicular road so it reads as a real junction.
  const cuts=junctions.map(j=>[Math.max(s.start,j.at-j.half),Math.min(s.end,j.at+j.half)] as const).filter(([a,b])=>a<b).sort((a,b)=>a[0]-b[0]);
  let start=s.start;
  for(const [a,b] of [...cuts,[s.end,s.end] as const]){
   if(a>start)for(const side of [-1,1])paint.segment(s,start,a,side*(s.width/2-.28),.11,y+.012,white);
   start=Math.max(start,b);
  }
 });
 const roadMat=tarmac.clone();roadMat.vertexColors=true;roadMat.color.set(0xffffff);
 const paintMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.87,metalness:0});
 group.add(surface.mesh(roadMat,'road-photo-asphalt'),paint.mesh(paintMat,'road-surface-markings'));
 group.userData.segments=segments;group.userData.surfaceTriangles=surface.indices.length/3;group.userData.paintTriangles=paint.indices.length/3;
 return group;
}
