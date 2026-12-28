import * as THREE from 'three';
import type {GraphicsPreset} from '../catalog';
import type {PhotoSurface} from './materials';

type Palm={x:number;y:number;z:number;scale:number};
const pending=new WeakMap<THREE.Object3D,Palm[]>();
const active=new WeakMap<THREE.Object3D,PalmDetail>();
const rng=(seed:number)=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
export const palmDetailPolicy=(preset:GraphicsPreset,airborne:boolean,software:boolean)=>{
 if(airborne)return {budget:0,radius:0};
 if(software||preset==='low')return {budget:3,radius:17};
 if(preset==='medium')return {budget:6,radius:28};
 if(preset==='high')return {budget:12,radius:42};
 return {budget:20,radius:60};
};
/** Preserve the original 20 fronds, bends, colours and random sequence. The
 * budget version samples their exact ribs at longer intervals. */
export function palmCrownGeometry(detail:boolean){
 const rand=rng(140),points:number[]=[],colors:number[]=[],up=new THREE.Vector3(0,1,0);
 for(let i=0;i<20;i++){
  const a=i*2.4,length=2.1+rand()*1.48;
  const radial=new THREE.Vector3(Math.sin(a),0,Math.cos(a)),tangent=radial.clone().cross(up);
  const tilt=i/20*1.22-.26,color=new THREE.Color().setHSL(.205+rand()*.054,.41,.19+rand()*.126);
  const rib=(t:number)=>radial.clone().multiplyScalar(t*length).addScaledVector(up,length*(tilt*t-.98*t*t+.41*t));
  const stride=detail?1:4;
  for(let j=0;j<26;j++){
   const t=j/26;
   // Consume exactly the original PRNG, even when using budget detail.
   const widths=[-1,1].map(()=> (.09+.34*Math.sin(t*Math.PI))*(.8+rand()*.4));
   if(j%stride)continue;
   const start=rib(t),end=rib(Math.min(26,j+stride)/26);
   for(const [k,side] of [-1,1].entries()){
    const w=widths[k],tip=end.clone().addScaledVector(tangent,w*side).addScaledVector(radial,w*.75).addScaledVector(up,-w*.9);
    const base=start.clone().addScaledVector(tangent,side*.025);
    for(const v of [start,base,end,base,tip,end]){
     points.push(v.x,v.y,v.z);const f=(v===tip?1.5:.69)+t*.4;colors.push(color.r*f,color.g*f,color.b*f);
    }
   }
  }
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
}
export function palmTrunkGeometry(detail:boolean,photographic=false){
 const g=new THREE.CylinderGeometry(.127,.245,6.6,9,detail?48:10),p=g.attributes.position,colors:number[]=[];
 for(let i=0;i<p.count;i++){
  const h=p.getY(i)+3.3,v=.56+.34*Math.sin(h*22.84);
  if(photographic){const shade=.75+.22*v;colors.push(shade,shade*.97,shade*.91);}else colors.push(.29*v,.18*v,.091*v);p.setX(i,p.getX(i)+.014*h*h);
 }
 if(photographic){const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*1.3,uv.getY(i)*6.6);}
 g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
}
type Pair={trunk:THREE.InstancedMesh;crown:THREE.InstancedMesh};
export class PalmDetail{
 readonly group=new THREE.Group();
 readonly low:Pair[];readonly high:Pair;
 private readonly cellFor:number[]=[];
 private lastX=Infinity;private lastZ=Infinity;private lastKey='';
 private readonly transforms:{trunk:THREE.Matrix4;crown:THREE.Matrix4}[];
 constructor(readonly trees:readonly Palm[],photo?:PhotoSurface){
  this.group.name='palm-detail-batches';this.group.userData.palmCount=trees.length;
  // Real laptop daylight audit found washed-out pale leaves from the prior
  // white base multiplier under HDR outdoor illumination. Material-only
  // olive/ochre albedo retains the original vertex variation and every LOD.
  const trunkMat=new THREE.MeshStandardMaterial({vertexColors:true,color:photo?0xffffff:0xb79b7d,roughness:photo?1:.96,envMapIntensity:.65,map:photo?.map??null,normalMap:photo?.normalMap??null,roughnessMap:photo?.roughnessMap??null,normalScale:new THREE.Vector2(.65,.65)}),crownMat=new THREE.MeshStandardMaterial({vertexColors:true,color:0x9bb77a,side:THREE.DoubleSide,roughness:.89,envMapIntensity:.58});
  const lowTrunk=palmTrunkGeometry(false,!!photo),lowCrown=palmCrownGeometry(false),highTrunk=palmTrunkGeometry(true,!!photo),highCrown=palmCrownGeometry(true);
  const create=(detail:boolean,capacity:number):Pair=>{
   const trunk=new THREE.InstancedMesh(detail?highTrunk:lowTrunk,trunkMat,capacity),crown=new THREE.InstancedMesh(detail?highCrown:lowCrown,crownMat,capacity);
   trunk.name=detail?'palm-near-trunk':'palm-far-trunk';crown.name=detail?'palm-near-crown':'palm-far-crown';
   trunk.castShadow=crown.castShadow=detail;trunk.receiveShadow=crown.receiveShadow=true;
   trunk.instanceMatrix.setUsage(THREE.DynamicDrawUsage);crown.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
   this.group.add(trunk,crown);return {trunk,crown};
  };
  const cells=new Map<string,number>(),sizes:number[]=[];
  for(const t of trees){
   const label=Math.floor(t.x/96)+':'+Math.floor(t.z/96);
   let idx=cells.get(label);
   if(idx===undefined){idx=cells.size;cells.set(label,idx);sizes.push(0);}
   this.cellFor.push(idx);sizes[idx]++;
  }
  this.low=sizes.map(n=>create(false,n));this.high=create(true,Math.min(trees.length,20));
  const m=new THREE.Matrix4(),q=new THREE.Quaternion(),axis=new THREE.Vector3(0,1,0),s=new THREE.Vector3(),pos=new THREE.Vector3();
  this.transforms=trees.map(t=>{
   q.setFromAxisAngle(axis,t.x*2.5+t.z);m.compose(pos.set(t.x,t.y,t.z),q,s.setScalar(t.scale));
   return {trunk:m.clone().multiply(new THREE.Matrix4().makeTranslation(0,3.26,0)),crown:m.clone().multiply(new THREE.Matrix4().makeTranslation(.61,6.52,0))};
  });
  this.update(0,0,'low',true,false);
 }
 update(x:number,z:number,preset:GraphicsPreset,airborne:boolean,software:boolean){
  const p=palmDetailPolicy(preset,airborne,software),key=p.budget+':'+p.radius;
  if(key===this.lastKey&&Math.hypot(x-this.lastX,z-this.lastZ)<4)return;
  this.lastKey=key;this.lastX=x;this.lastZ=z;
  const candidates=p.budget?this.trees.map((t,i)=>({i,d:(t.x-x)**2+(t.z-z)**2})).filter(v=>v.d<=p.radius**2).sort((a,b)=>a.d-b.d||a.i-b.i):[];
  const near=new Set(candidates.slice(0,p.budget).map(v=>v.i));let hi=0;const counts=this.low.map(()=>0);
  this.transforms.forEach((m,i)=>{
   const detailed=near.has(i),cell=this.cellFor[i],pair=detailed?this.high:this.low[cell],k=detailed?hi++:counts[cell]++;
   pair.trunk.setMatrixAt(k,m.trunk);pair.crown.setMatrixAt(k,m.crown);
  });
  for(const [pair,count] of [...this.low.map((pair,i)=>[pair,counts[i]] as const),[this.high,hi] as const]){
   for(const mesh of [pair.trunk,pair.crown]){
    mesh.count=count;mesh.visible=count>0;mesh.instanceMatrix.needsUpdate=true;
    if(count)mesh.computeBoundingSphere();
   }
  }
  this.group.userData.nearPalmCount=hi;
 }
}
export function addPalmTree(group:THREE.Group,x:number,y:number,z:number,scale=1){
 const entries=pending.get(group)??[];entries.push({x,y,z,scale});pending.set(group,entries);
}
export function finishPalmTrees(group:THREE.Group,photo?:PhotoSurface){
 const trees=pending.get(group);if(!trees?.length)return;
 pending.delete(group);const detail=new PalmDetail(trees,photo);active.set(group,detail);group.add(detail.group);
}
export function updatePalmDetail(group:THREE.Object3D,x:number,z:number,preset:GraphicsPreset,airborne:boolean,software:boolean){
 active.get(group)?.update(x,z,preset,airborne,software);
}
