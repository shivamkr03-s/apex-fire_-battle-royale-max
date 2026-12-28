import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import type {ObstacleBox} from './worldBuilder';
import type {ProceduralTexturePack} from './materials';

type Point={x:number;z:number};
export type VergePlant=Point&{height:number;width:number;yaw:number};
type Bed={x0:number;x1:number;z0:number;z1:number};
export type StreetscapeLayout={beds:Bed[];plants:VergePlant[];walks:Bed[]};
const near=(p:Point,o:ObstacleBox,m:number)=>p.x>o.minX-m&&p.x<o.maxX+m&&p.z>o.minZ-m&&p.z<o.maxZ+m;
/** Original landscaping, bounded to the flat central zone of the three island
 * maps. Only shallow foliage and flush surfaces: no collider, cover or road
 * change. The old loot, vehicles and building entrances retain clear access. */
export function streetscapeLayout(obstacles:readonly ObstacleBox[],keepClear:readonly Point[]):StreetscapeLayout{
 const beds:Bed[]=[],plants:VergePlant[]=[],walks:Bed[]=[];
 const clear=(x:number,z:number,m:number)=>!obstacles.some(o=>near({x,z},o,m))&&!keepClear.some(p=>Math.hypot(x-p.x,z-p.z)<m+1.1);
 for(const s of [-1,1]){
  // The pale pedestrian strip extends the existing 1.37m shoulder, not the asphalt.
  for(let z=-72;z<72;z+=3){
   if(z<8&&z+3> -8)continue;
   const x0=s<0?-8.65:6.45,x1=s<0?-6.45:8.65;
   if(clear(s*7.55,z+1.5,1.45))walks.push({x0,x1,z0:z+.025,z1:z+2.975});
  }
  for(let z=-66;z<=66;z+=7.4){
   if(Math.abs(z)<11)continue;
   const x=10.7*s;
   if(!clear(x,z,2.05))continue;
   beds.push({x0:x-1.55,x1:x+1.55,z0:z-2.1,z1:z+2.1});
   for(const [i,d] of [-1.25,.45,1.4].entries()){
    const p={x:x+s*(i%2===0?-.31:.46),z:z+d};
    if(!clear(p.x,p.z,1.25))continue;
    plants.push({...p,height:.58+.22*(.5+.5*Math.sin(z*1.57+s+i)),width:.94+.38*(.5+.5*Math.cos(z*.71+i)),yaw:z*.71+i*2.4+s});
   }
  }
 }
 return {beds,plants,walks};
}
class Surfaces{
 readonly p:number[]=[];readonly uv:number[]=[];readonly colors:number[]=[];readonly ix:number[]=[];
 quad(b:Bed,y:number,col:THREE.Color){
  if(b.x1<=b.x0||b.z1<=b.z0)return;
  const n=this.p.length/3;
  for(const [x,z] of [[b.x0,b.z0],[b.x0,b.z1],[b.x1,b.z1],[b.x1,b.z0]]){
   this.p.push(x,y,z);this.uv.push(x/1.65,z/1.65);this.colors.push(col.r,col.g,col.b);
  }
  this.ix.push(n,n+1,n+2,n,n+2,n+3);
 }
 mesh(mat:THREE.MeshStandardMaterial,name:string){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
  g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
  g.setIndex(this.ix);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new THREE.Mesh(g,mat);m.name=name;m.receiveShadow=true;return m;
 }
}
export function buildTropicalStreetscape(layout:StreetscapeLayout,tex:ProceduralTexturePack){
 const group=new THREE.Group();group.name='tropical-pedestrian-streetscape';
 const slabs=new Surfaces(),earth=new Surfaces(),edges=new Surfaces();
 const stone=new THREE.Color(0xe7e5d9),soil=new THREE.Color(0xadac86),edge=new THREE.Color(0xd8d5ba);
 for(const b of layout.walks){
  // Two rows of differently weathered pavers, visible even at a mobile render scale.
  const mid=(b.x0+b.x1)/2;
  for(let j=0;j<3;j++){
   const z0=b.z0+j*(b.z1-b.z0)/3,z1=b.z0+(j+1)*(b.z1-b.z0)/3;
   for(const [k,[x0,x1]] of [[b.x0,mid],[mid,b.x1]].entries()){
    const w=.83+.17*(.5+.5*Math.sin(z0*3.27+k*4.1));
    slabs.quad({x0:x0+.016,x1:x1-.016,z0:z0+.012,z1:z1-.012},.024,stone.clone().multiplyScalar(w));
   }
  }
 }
 for(const b of layout.beds){
  earth.quad(b,.021,soil.clone().multiplyScalar(.92+.08*Math.cos(b.z0*1.8)));
  const t=.18;
  edges.quad({...b,x1:b.x0+t},.027,edge);
  edges.quad({...b,x0:b.x1-t},.027,edge);
  edges.quad({...b,x0:b.x0+t,x1:b.x1-t,z1:b.z0+t},.027,edge);
  edges.quad({...b,x0:b.x0+t,x1:b.x1-t,z0:b.z1-t},.027,edge);
 }
 const concrete=tex.photo?.concrete,grass=tex.photo?.grass;
 const sm=new THREE.MeshStandardMaterial({map:concrete?.map??tex.cobble,normalMap:concrete?.normalMap??null,roughnessMap:concrete?.roughnessMap??null,vertexColors:true,roughness:concrete?1:.86});
 sm.normalScale.set(.48,.48);
 const gm=new THREE.MeshStandardMaterial({map:grass?.map??tex.grass,normalMap:grass?.normalMap??null,roughnessMap:grass?.roughnessMap??null,vertexColors:true,roughness:1});
 gm.normalScale.set(.38,.38);
 group.add(slabs.mesh(sm,'pedestrian-paving'),earth.mesh(gm,'planted-grass-verges'),edges.mesh(sm,'flush-planter-border'));
 group.userData.walkTiles=layout.walks.length;group.userData.planterBeds=layout.beds.length;
 return group;
}
export function streetscapePlantBudget(preset:string,software:boolean){
 return software||preset==='low'?0:preset==='medium'?18:preset==='high'?36:48;
}
/** Existing, genuinely modeled CC0 Tree Fern. Bake its transform and give each
 * small ornamental fern a different orientation and scale. No live physics,
 * no per-frame allocation and a single shared instanced draw. */
export function buildFernBatch(source:THREE.Group,plants:readonly VergePlant[],budget:number){
 source.updateMatrixWorld(true);
 const mesh=source.getObjectByProperty('isMesh',true) as THREE.Mesh|undefined;
 if(!mesh||Array.isArray(mesh.material))return null;
 const geo=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
 geo.computeBoundingBox();
 const box=geo.boundingBox!,center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
 if(![size.x,size.y,size.z].every(n=>Number.isFinite(n)&&n>0.001)){geo.dispose();return null;}
 geo.translate(-center.x,-box.min.y,-center.z);
 const horizontal=Math.max(size.x,size.z);
 // Closest to the primary village route first, balanced across both sides.
 const slots=[...plants].sort((a,b)=>Math.abs(a.z-41)-Math.abs(b.z-41)||a.x-b.x).slice(0,Math.max(0,Math.min(48,Math.floor(budget))));
 if(!slots.length){geo.dispose();return null;}
 const mat=mesh.material.clone();const batch=new THREE.InstancedMesh(geo,mat,slots.length);
 const m=new THREE.Object3D();
 slots.forEach((p,i)=>{
  m.position.set(p.x,.024,p.z);m.rotation.y=p.yaw;
  m.scale.set(p.width/horizontal,p.height/size.y,p.width/horizontal);m.updateMatrix();
  batch.setMatrixAt(i,m.matrix);
 });
 batch.name='cc0-ornamental-fern-verges';batch.userData.airHidden=true;batch.userData.fernCount=slots.length;
 batch.castShadow=false;batch.receiveShadow=true;batch.computeBoundingSphere();
 return batch;
}
export async function loadStreetscapeFerns(plants:readonly VergePlant[],budget:number){
 if(!plants.length||budget<=0)return null;
 const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/forest-fern.glb');
 const batch=buildFernBatch(scene,plants,budget);
 // A new per-world model, no shared asset cache. Keep its source textures
 // alive until the batch is disposed, including late/cancelled load results.
 const textures=new Set<THREE.Texture>();
 scene.traverse(n=>{if(n instanceof THREE.Mesh){
  n.geometry.dispose();
  for(const mat of Array.isArray(n.material)?n.material:[n.material]){
   for(const value of Object.values(mat))if(value instanceof THREE.Texture)textures.add(value);
   mat.dispose();
  }
 }});
 const cleanup=()=>textures.forEach(t=>t.dispose());
 if(batch)batch.material.addEventListener('dispose',cleanup);else cleanup();
 return batch;
}
