import * as THREE from 'three';
import type {GraphicsPreset} from '../catalog';
type Chunk={mesh:THREE.Mesh;box:THREE.Box3};
const active=new WeakMap<THREE.Object3D,GrassDetail>();
export function grassRadius(preset:GraphicsPreset,software:boolean){
 return software||preset==='low'?28:preset==='medium'?42:preset==='high'?60:76;
}
/** Original grass triangle positions/colours, grouped into 32m cells for
 * frustum and distance culling. The one shared material/wind uniform retains
 * the exact original shader and avoids a draw for the remote island center. */
export class GrassDetail{
 readonly group=new THREE.Group();readonly chunks:Chunk[]=[];
 private lastX=Infinity;private lastZ=Infinity;private lastRadius=-1;
 readonly wind={value:0};
 constructor(blades:readonly number[],shades:readonly number[]){
  this.group.name='grass';this.group.userData.airHidden=true;this.group.userData.wind=this.wind;
  const cells=new Map<string,{positions:number[];colors:number[]}>();
  for(let i=0;i<blades.length;i+=9){
   const key=Math.floor(blades[i]/32)+':'+Math.floor(blades[i+2]/32),cell=cells.get(key)??{positions:[],colors:[]};
   for(let j=0;j<9;j++){cell.positions.push(blades[i+j]);cell.colors.push(shades[i+j]);}
   cells.set(key,cell);
  }
  const mat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,vertexColors:true});
  mat.onBeforeCompile=shader=>{
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.x += sin(position.x*.75+position.z+wind*1.8)*position.y*.23;');
   shader.vertexShader='uniform float wind;\n'+shader.vertexShader;shader.uniforms.wind=this.wind;
  };
  for(const {positions,colors} of cells.values()){
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
   g.computeBoundingBox();g.computeBoundingSphere();
   // The original lateral wind amplitude is <0.1m; include it in culling.
   g.boundingBox!.expandByScalar(.12);g.boundingSphere!.radius+=.12;
   const mesh=new THREE.Mesh(g,mat);mesh.name='grass-cell';this.group.add(mesh);this.chunks.push({mesh,box:g.boundingBox!});
  }
  this.group.userData.totalGrassTriangles=blades.length/9;
  this.update(0,0,'low',false,false);
 }
 update(x:number,z:number,preset:GraphicsPreset,airborne:boolean,software:boolean){
  const r=airborne?0:grassRadius(preset,software);
  if(this.lastRadius===r&&Math.hypot(x-this.lastX,z-this.lastZ)<4)return;
  this.lastRadius=r;this.lastX=x;this.lastZ=z;
  this.group.visible=r>0;
  let visible=0;
  for(const {mesh,box} of this.chunks){
   const dx=Math.max(box.min.x-x,x-box.max.x,0),dz=Math.max(box.min.z-z,z-box.max.z,0);
   mesh.visible=r>0&&dx*dx+dz*dz<=r*r;
   if(mesh.visible)visible+=mesh.geometry.attributes.position.count/3;
  }
  this.group.userData.visibleGrassTriangles=visible;
 }
}
export function addGrassChunks(world:THREE.Group,blades:readonly number[],shades:readonly number[]){
 const detail=new GrassDetail(blades,shades);active.set(world,detail);world.add(detail.group);
}
export function updateGrassDetail(world:THREE.Object3D,x:number,z:number,preset:GraphicsPreset,airborne:boolean,software:boolean){
 active.get(world)?.update(x,z,preset,airborne,software);
}
