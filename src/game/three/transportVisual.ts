import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

let cached:Promise<THREE.Group|null>|undefined;
export function preloadTransportVisual(){
  if(typeof document==='undefined')return Promise.resolve(null);
  return cached??=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/transport-aircraft.glb').then(g=>g.scene).catch(()=>null);
}
export function fitTransportModel(asset:THREE.Object3D):boolean{
  const bounds=new THREE.Box3().setFromObject(asset);
  const size=bounds.getSize(new THREE.Vector3());
  if(!Number.isFinite(size.x)||size.x<.01)return false;
  const center=bounds.getCenter(new THREE.Vector3());
  const k=24/size.x;
  asset.scale.setScalar(k);
  asset.position.copy(center.multiplyScalar(-k));
  asset.position.y+=1.05;
  return true;
}
/** Decorative replacement only; traversal, camera and flight logic stay on the existing group. */
export async function attachTransportVisual(group:THREE.Group,propellers:THREE.Object3D[]):Promise<boolean>{
  const fallback=[...group.children];
  const template=await preloadTransportVisual();
  if(!template||!group.parent)return false;
  const asset=template.clone(true);
  if(!fitTransportModel(asset))return false;
  asset.name='licensed-cargo-transport';
  const newProps:THREE.Object3D[]=[];
  asset.traverse(o=>{
    if(/^propeller_[LR]_(inner|outer)$/.test(o.name))newProps.push(o);
    // Visual-only hidden landing gear and interior for the airborne model.
    if(/^gear_(nose|main)/.test(o.name)||o.name==='interior')o.visible=false;
    if(o instanceof THREE.Mesh){
      o.castShadow=true;o.receiveShadow=true;
      // Glass transmission invokes an extra full-scene render, especially costly in flight.
      // Keep an opaque tinted visual material instead of real-time refraction.
      for(const material of Array.isArray(o.material)?o.material:[o.material]){
        if(material instanceof THREE.MeshPhysicalMaterial&&material.transmission>0){
          material.transmission=0;material.thickness=0;material.transparent=false;material.opacity=1;
          material.color.set('#293d46');material.roughness=.26;material.metalness=.18;material.needsUpdate=true;
        }
      }
    }
  });
  if(newProps.length!==4)return false;
  propellers.splice(0,propellers.length,...newProps);
  group.add(asset);
  fallback.forEach(o=>o.visible=false);
  group.userData.transportVisual='cc0-pbr';
  return true;
}
