import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
const urls={detail:'/vehicle-pickup-detail.glb',small:'/vehicle-pickup-small.glb',motoDetail:'/vehicle-moto-detail.glb',motoSmall:'/vehicle-moto-small.glb'};
const jobs=new Map<string,Promise<THREE.Group|null>>();
function load(kind:keyof typeof urls){const url=urls[kind];let job=jobs.get(url);if(!job){job=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url).then(g=>g.scene).catch(()=>null);jobs.set(url,job);}return job;}
/** Licensed civilian pickup is decorative only. Existing collision and drive simulation remain unchanged. */
export function attachPickupVisual(group:THREE.Group,wheels:THREE.Object3D[],color?:string){
 if(typeof document==='undefined')return;const fallback=[...group.children];
 void load(color?'detail':'small').then(template=>{
  if(!template||!group.parent)return;const model=template.clone(true);model.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());if(!Number.isFinite(size.z)||size.z<.01)return;
  const s=4.1/size.z;model.scale.setScalar(s);model.position.set(-center.x*s,-box.min.y*s,-center.z*s);
  const animated:THREE.Object3D[]=[];model.traverse(o=>{
    if(/^wheel_[FR][LR]$/.test(o.name))animated.push(o);
    if(o instanceof THREE.Mesh){o.castShadow=o.receiveShadow=true;const one=(m:THREE.Material)=>{
      if(m.name==='paint'&&m instanceof THREE.MeshStandardMaterial){const c=m.clone();c.color.set(color??'#737d69');return c;}
      if(m instanceof THREE.MeshPhysicalMaterial&&m.transmission>0){const c=m.clone();c.transmission=0;c.thickness=0;c.transparent=false;c.opacity=1;c.color.set('#32434a');c.roughness=.3;return c;}
      return m;};o.material=Array.isArray(o.material)?o.material.map(one):one(o.material);}
   });if(animated.length!==4)return;wheels.splice(0,wheels.length,...animated);group.add(model);fallback.forEach(o=>o.visible=false);group.userData.vehicleVisual='cc0-pickup';
 });
}

/** Licensed civilian motorcycle geometry; existing driving and collision stay untouched.
 * Detail art is reserved for explicitly placed hero vehicles; spread-out map spawns use LOD2. */
export function attachMotorcycleVisual(group:THREE.Group,wheels:THREE.Object3D[],detail=false):void{
  if(typeof document==='undefined')return;
  const fallback=[...group.children];
  void load(detail?'motoDetail':'motoSmall').then(template=>{
    if(!template||!group.parent)return;
    const model=template.clone(true);
    // The upright game vehicle has no deployed stand; do not show a ground-striking prop.
    model.getObjectByName('kickstand')?.removeFromParent();
    model.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(model);
    const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
    if(!Number.isFinite(size.z)||size.z<.01)return;
    const front=model.getObjectByName('wheel_F'),rear=model.getObjectByName('wheel_R');
    if(!front||!rear)return;
    // The model's local +Z is forward, and the existing wheel simulation rotates local X.
    const s=2.4/size.z;
    model.scale.setScalar(s);model.position.set(-center.x*s,-box.min.y*s,-center.z*s);
    model.traverse(o=>{
      if(o instanceof THREE.Mesh){
        o.castShadow=o.receiveShadow=true;
        const opaque=(m:THREE.Material)=>{
          // Transmission triggers a costly secondary scene pass; opaque tinted glazing keeps the silhouette.
          if(m instanceof THREE.MeshPhysicalMaterial&&m.transmission>0){
            const c=m.clone();c.transmission=0;c.thickness=0;c.transparent=false;c.opacity=1;
            c.color.set(m.name==='glass'?'#6b8089':'#24333a');c.roughness=.26;
            return c;
          }
          return m;
        };
        o.material=Array.isArray(o.material)?o.material.map(opaque):opaque(o.material);
      }
    });
    front.rotation.x+=wheels[0]?.rotation.x??0;
    rear.rotation.x+=wheels[1]?.rotation.x??0;
    wheels.splice(0,wheels.length,front,rear);
    group.add(model);fallback.forEach(o=>o.visible=false);
    group.userData.vehicleVisual=detail?'cc0-moto-detail':'cc0-moto-small';
  });
}
