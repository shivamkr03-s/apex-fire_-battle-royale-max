import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import type {ObstacleBox} from './worldBuilder';
export function cityLandmarkAsset(id:string):string|null {
 const m=/^(?:Suryagarh City|Ashfall City)([0-3])$/.exec(id);
 return m?Number(m[1])%2===0?'/city-apartment.glb':'/city-tenant.glb':null;
}
export const landmarkAsset=(id:string)=>id==='mil_hq'?'/landmark-shop.glb':id==='mil_hangar'?'/landmark-workshop.glb':/^(cont_[1-4]|br_cont[1-3])$/.test(id)?'/cargo-container.glb':cityLandmarkAsset(id);
const jobs=new Map<string,Promise<THREE.Group|null>>();
export function loadSceneryAsset(url:string){let job=jobs.get(url);if(!job){job=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url).then(g=>g.scene).catch(()=>null);jobs.set(url,job);}return job;}
/** The source AABB remains authoritative; visual meshes are fitted to the existing solid landmarks. */
export function attachLandmarkVisual(group:THREE.Group,o:ObstacleBox){
 const url=landmarkAsset(o.id);if(!url||!o.mesh||typeof document==='undefined')return;
 void loadSceneryAsset(url).then(template=>{
  if(!template||!o.mesh?.parent)return;const model=new THREE.Group();const visual=template.clone(true);
  if(url==='/cargo-container.glb'&&(o.maxX-o.minX)>(o.maxZ-o.minZ))visual.rotation.y=Math.PI/2;
  if(cityLandmarkAsset(o.id))visual.rotation.y=Math.PI;
  model.add(visual);if(!fitLandmarkBounds(model,o))return;
  model.traverse(n=>{if(n instanceof THREE.Mesh){n.castShadow=n.receiveShadow=true;const one=(m:THREE.Material)=>{if(cityLandmarkAsset(o.id)&&m instanceof THREE.MeshStandardMaterial){const c=m.clone();c.emissiveIntensity=Math.min(c.emissiveIntensity,.15);return c;}if(m instanceof THREE.MeshPhysicalMaterial&&m.transmission>0){const c=m.clone();c.transmission=0;c.thickness=0;c.transparent=false;c.opacity=1;c.color.set('#384b53');c.roughness=.4;return c;}return m;};n.material=Array.isArray(n.material)?n.material.map(one):one(n.material);}});
  model.name='licensed-landmark-'+o.id;group.add(model);o.mesh.visible=false;const old=o.mesh.userData.landmarkFallback as THREE.Group|undefined;if(old)old.visible=false;
 });
}

/** Fit the render-only shell to the unchanged obstacle extents. */
export function fitLandmarkBounds(model:THREE.Group,o:ObstacleBox):boolean {
 model.updateMatrixWorld(true);
 const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
 if(![size.x,size.y,size.z].every(v=>Number.isFinite(v)&&v>.01))return false;
 const scale=new THREE.Vector3((o.maxX-o.minX)/size.x,(o.maxY-(o.minY??0))/size.y,(o.maxZ-o.minZ)/size.z);
 model.scale.copy(scale);model.position.set((o.minX+o.maxX)/2-center.x*scale.x,(o.minY??0)-box.min.y*scale.y,(o.minZ+o.maxZ)/2-center.z*scale.z);
 return true;
}
