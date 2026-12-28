import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import type {ProceduralTexturePack} from './materials';

export type CoastalOutpostPlacement={x:number;z:number;yaw:number;radiusX:number;radiusZ:number;houses:number};
export function coastalOutpostPlacement(arenaRadius:number,preset:string):CoastalOutpostPlacement|null{
 if(!Number.isFinite(arenaRadius)||arenaRadius<20||preset==='low')return null;
 const a=-1.26,r=arenaRadius+45;
 return {x:Math.cos(a)*r,z:Math.sin(a)*r,yaw:-a-Math.PI/2,radiusX:27,radiusZ:18,houses:preset==='medium'?0:2};
}
/** Shallow, irregular coastal sandbar surface beneath the real scene models.
 * It is outside every playable boundary: no new invisible blockers or cover,
 * no change to island topology, safe zone, navigation or sea behavior. */
export function buildOutpostBank(layout:CoastalOutpostPlacement,tex:ProceduralTexturePack){
 const p:number[]=[],uv:number[]=[],colors:number[]=[],ix:number[]=[],N=48,R=8;
 const wet=new THREE.Color(0x90897a),dry=new THREE.Color(0xe2d2b4);
 for(let j=0;j<=R;j++)for(let i=0;i<=N;i++){
  const a=i/N*Math.PI*2,t=j/R,variation=1+.05*Math.sin(a*5+.6)+.025*Math.cos(a*9);
  const x=Math.cos(a)*layout.radiusX*t*variation,z=Math.sin(a)*layout.radiusZ*t*variation;
  const y=.62-.86*THREE.MathUtils.smoothstep(t,.74,1),c=dry.clone().lerp(wet,THREE.MathUtils.smoothstep(t,.65,1));
  p.push(x,y,z);uv.push(x/2.8,z/2.8);colors.push(c.r,c.g,c.b);
 }
 for(let j=0;j<R;j++)for(let i=0;i<N;i++){
  const a=j*(N+1)+i,b=a+1,c=a+N+1,d=c+1;
  ix.push(a,b,c,b,d,c);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();
 const surf=tex.photo?.sandstone,mat=new THREE.MeshStandardMaterial({map:surf?.map??tex.sandstone,normalMap:surf?.normalMap??null,roughnessMap:surf?.roughnessMap??null,normalScale:new THREE.Vector2(.45,.45),vertexColors:true,roughness:1});
 const bank=new THREE.Mesh(g,mat);bank.name='original-photographic-sandbar';bank.receiveShadow=true;return bank;
}
function addModel(parent:THREE.Group,source:THREE.Group,x:number,z:number,scale:number,yaw:number,name:string){
 const model=source.clone(true);model.updateMatrixWorld(true);
 const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3());
 if(![size.x,size.y,size.z].every(v=>Number.isFinite(v)&&v>.001))return false;
 const center=bounds.getCenter(new THREE.Vector3());const root=new THREE.Group();
 root.name=name;root.position.set(x,.61,z);root.rotation.y=yaw;root.scale.setScalar(scale);
 model.position.sub(new THREE.Vector3(center.x,bounds.min.y,center.z));root.add(model);
 model.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=false;o.receiveShadow=true;}});
 parent.add(root);return true;
}
export function buildCoastalOutpost(layout:CoastalOutpostPlacement,tex:ProceduralTexturePack,lighthouse:THREE.Group,houses?:THREE.Group){
 const group=new THREE.Group();group.name='licensed-coastal-outpost';group.position.set(layout.x,0,layout.z);group.rotation.y=layout.yaw;
 group.add(buildOutpostBank(layout,tex));
 if(!addModel(group,lighthouse,0,-2,.78,.04,'cc0-lighthouse'))return null;
 let count=0;
 if(houses)for(let i=0;i<layout.houses;i++){
  const x=i===0?-16:16;
  if(addModel(group,houses,x,4,.67,i===0?.12:-.15,'cc0-adobe-house-'+i))count++;
 }
 group.userData.lighthouseCount=1;group.userData.houseCount=count;
 group.userData.visualOnly=true;
 return group;
}
const disposeTextures=(model:THREE.Group)=>{
 const materials=new Set<THREE.Material>(),textures=new Set<THREE.Texture>();
 model.traverse(n=>{if(n instanceof THREE.Mesh)for(const m of Array.isArray(n.material)?n.material:[n.material])materials.add(m);});
 for(const m of materials)for(const v of Object.values(m))if(v instanceof THREE.Texture)textures.add(v);
 let pending=materials.size;for(const m of materials)m.addEventListener('dispose',()=>{if(--pending===0)textures.forEach(t=>t.dispose());});
};
export async function loadCoastalOutpost(layout:CoastalOutpostPlacement,tex:ProceduralTexturePack){
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
 const [main,homes]=await Promise.all([loader.loadAsync('/coastal-lighthouse.glb'),layout.houses?loader.loadAsync('/coastal-adobe.glb').catch(()=>null):Promise.resolve(null)]);
 disposeTextures(main.scene);if(homes)disposeTextures(homes.scene);
 return buildCoastalOutpost(layout,tex,main.scene,homes?.scene);
}
