import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';

type CompanionKind='fox'|'robot'|'falcon';
const urls:Record<CompanionKind,string>={fox:'/companion-fox.glb',robot:'/companion-robot.glb',falcon:'/companion-falcon.glb'};
const pending=new Map<CompanionKind,ReturnType<GLTFLoader['loadAsync']>>();
const visuals:Record<CompanionKind,string>={fox:'cc0-animated-fox',robot:'cc0-articulated-utility-companion',falcon:'cc0-rigged-perched-falcon'};

/** An original idle head/look clip for a stationary, decorative utility robot. */
export function utilityCompanionIdle():THREE.AnimationClip{
  const keys=[
    [0,0,0],[.018,.12,0],[-.035,.02,.012],[.014,-.13,-.01],[0,0,0],
  ];
  const values=keys.flatMap(([x,y,z])=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z)).toArray());
  return new THREE.AnimationClip('UtilityCompanionIdle',6,[new THREE.QuaternionKeyframeTrack('head.quaternion',[0,1.5,3,4.5,6],values)]);
}

/** A small studio display stand, separate from the bird skin. */
export function createFalconPerch(){
  const perch=new THREE.Group();perch.name='falcon-perch';
  const dark=new THREE.MeshStandardMaterial({color:0x31404a,roughness:.64,metalness:.42});
  const grip=new THREE.MeshStandardMaterial({color:0x6b4e37,roughness:.92,metalness:0});
  const base=new THREE.Mesh(new THREE.CylinderGeometry(.104,.123,.036,16),dark);
  base.position.set(0,.018,.08);
  const post=new THREE.Mesh(new THREE.CylinderGeometry(.019,.027,.20,12),dark);
  post.position.set(0,.12,.08);
  const bar=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,.27,14),grip);
  bar.rotation.z=Math.PI/2;bar.position.set(0,.244,.08);
  perch.add(base,post,bar);
  perch.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;}});
  return perch;
}

function load(kind:CompanionKind){
  let task=pending.get(kind);
  if(!task){
    task=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(urls[kind]);
    pending.set(kind,task);
  }
  return task;
}

/** Cosmetic-only models, fetched lazily for the selected pet. The procedural
 * silhouette remains visible until a valid sized local asset and idle clip load.
 */
function attachCompanion(group:THREE.Group,kind:CompanionKind){
  group.userData.petVisual='procedural-fallback';
  if(typeof document==='undefined')return;
  const fallback=group.children.filter(o=>o.name!=='falcon-perch');
  const task=load(kind);
  void task.then(g=>{
    if(!group.parent)return;
    const pet=clone(g.scene);pet.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(pet),height=box.getSize(new THREE.Vector3()).y;
    if(!Number.isFinite(height)||height<.01)return;
    const idle=kind==='robot'
      ? (pet.getObjectByName('head')?utilityCompanionIdle():undefined)
      : g.animations.find(a=>kind==='falcon'?a.name==='PerchedIdle':a.name==='idle');
    if(!idle)return;
    const targetHeight=kind==='fox'?.54:kind==='robot'?.48:.61;
    const k=targetHeight/height,center=box.getCenter(new THREE.Vector3());
    // Falcon tail reaches slightly below its feet. Position the perched model
    // on a fixed studio support instead of pretending a folded wing can fly.
    pet.scale.setScalar(k);
    pet.position.set(-center.x*k,-box.min.y*k+(kind==='falcon'?.233:0),-center.z*k);
    pet.name=visuals[kind];
    pet.traverse(o=>{
      if(o instanceof THREE.Mesh){
        o.castShadow=true;o.receiveShadow=true;
        // Scene-local disposable geometry/materials; loaded texture templates
        // remain cacheable when the player switches previews.
        o.geometry=o.geometry.clone();
        o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();
      }
    });
    const mixer=new THREE.AnimationMixer(pet);mixer.clipAction(idle).play();
    group.add(pet);fallback.forEach(o=>o.visible=false);
    group.userData.petMixer=mixer;group.userData.petVisual=visuals[kind];
  }).catch(()=>{if(pending.get(kind)===task)pending.delete(kind);});
}
export const attachFoxCompanion=(group:THREE.Group)=>attachCompanion(group,'fox');
export const attachRobotCompanion=(group:THREE.Group)=>attachCompanion(group,'robot');
export const attachFalconCompanion=(group:THREE.Group)=>attachCompanion(group,'falcon');
