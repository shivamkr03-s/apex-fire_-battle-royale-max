import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import type {HumanRig} from './characterBuilder';
export type FieldVariant='field'|'ranger'|'female'|'breacher'|'scout'|'commander'|'female-ranger'|'specter';
const modelUrls:Record<FieldVariant,string>={field:'/assets/characters/field-operator.glb',ranger:'/assets/characters/coast-ranger.glb',female:'/assets/characters/female-operator.glb',breacher:'/assets/characters/breacher-operator.glb',scout:'/assets/characters/scout-operator.glb',commander:'/assets/characters/commander-operator.glb','female-ranger':'/assets/characters/female-ranger.glb',specter:'/assets/characters/arctic-specter.glb'};
const pending=new Map<FieldVariant,Promise<THREE.Group|null>>();
export function fieldVariantFor(heroId:string,outfitId:string):FieldVariant|null{
  // A sealed original full-body suit; cosmetics never change the selected hero's ability.
  if(outfitId==='arctic_specter')return 'specter';
  if(outfitId!=='field_operator'&&outfitId!=='coast_ranger')return null;
  if(heroId==='kira')return outfitId==='coast_ranger'?'female-ranger':'female';
  if(outfitId==='coast_ranger')return 'ranger';
  return heroId==='ryder'?'breacher':heroId==='sora'?'scout':heroId==='titan'?'commander':'field';
}
export function preloadFieldOperator(variant:FieldVariant='field'){
  if(typeof document==='undefined')return Promise.resolve(null);
  let job=pending.get(variant);
  if(!job){job=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelUrls[variant]).then(g=>g.scene).catch(()=>{pending.delete(variant);return null;});pending.set(variant,job);}
  return job;
}
const normalize=(name:string)=>name.replace(/[^a-z0-9]/gi,'').toLowerCase();
/** Retarget the existing, tested gameplay pose to the external Biped skin.
 * The control skeleton, weapon mounts, hit boxes and collision stay unchanged.
 */
// Track active requests so a distant bot or disposed scene cannot be mutated
// by an asynchronous asset load from an earlier selection.
const requests=new WeakMap<HumanRig,{variant:FieldVariant;model?:THREE.Group}>();
export function detachFieldOperator(rig:HumanRig){
  const active=requests.get(rig);if(!active)return;
  requests.delete(rig);rig.visualPose=undefined;
  if(active.model){
    active.model.removeFromParent();
    // Skeletons belong to each clone; geometries/materials are shared with the cache.
    active.model.traverse(o=>{if(o instanceof THREE.SkinnedMesh)o.skeleton.dispose();});
  }
  rig.hips.traverse(o=>{if(o instanceof THREE.SkinnedMesh)o.visible=true;});
}
export function attachFieldOperator(rig:HumanRig,variant:FieldVariant){
  if(requests.get(rig)?.variant===variant)return;
  detachFieldOperator(rig);
  const entry:{variant:FieldVariant;model?:THREE.Group}={variant};requests.set(rig,entry);
  void preloadFieldOperator(variant).then(template=>{
    if(requests.get(rig)!==entry)return;
    if(!template||!rig.root.parent){requests.delete(rig);return;}
    const model=bindFieldOperator(rig,template,variant);
    if(model)entry.model=model;else requests.delete(rig);
  });
}
/** Bind a loaded shared template to a rig. Kept synchronous for model regression tests. */
export function bindFieldOperator(rig:HumanRig,template:THREE.Group,variant:FieldVariant):THREE.Group|undefined{
    const model=clone(template) as THREE.Group;
    model.name='field-operator-visual';model.userData.variant=variant;model.updateMatrixWorld(true);
    const find=(name:string)=>{let result:THREE.Object3D|undefined;model.traverse(o=>{if(normalize(o.name)===normalize(name))result=o;});return result;};
    const pair=(source:THREE.Object3D,target:string,child?:string)=>{
      const bone=find('Bip01 '+target);
      if(!bone)return undefined;
      const quat=bone.getWorldQuaternion(new THREE.Quaternion());
      if(child){
        const end=find('Bip01 '+child);if(!end)return undefined;
        const direction=end.getWorldPosition(new THREE.Vector3()).sub(bone.getWorldPosition(new THREE.Vector3())).normalize();
        quat.premultiply(new THREE.Quaternion().setFromUnitVectors(direction,new THREE.Vector3(0,-1,0)));
      }
      return {source,bone,rest:quat};
    };
    const root=find('Bip01');
    const connections=[
      pair(rig.hips,'Pelvis'),pair(rig.torso,'Spine'),pair(rig.head,'Head'),
      pair(rig.leftLeg,'L Thigh','L Calf'),pair(rig.leftShin,'L Calf','L Foot'),pair(rig.leftAnkle,'L Foot'),
      pair(rig.rightLeg,'R Thigh','R Calf'),pair(rig.rightShin,'R Calf','R Foot'),pair(rig.rightAnkle,'R Foot'),
      pair(rig.leftArm,'L UpperArm','L Forearm'),pair(rig.leftForearm,'L Forearm','L Hand'),
      pair(rig.rightArm,'R UpperArm','R Forearm'),pair(rig.rightForearm,'R Forearm','R Hand')
    ];
    if(!root||connections.some(x=>!x))return;
    const mappings=connections.filter((x):x is NonNullable<typeof x>=>Boolean(x));
    const rWorld=new THREE.Quaternion(),invR=new THREE.Quaternion(),sourceQ=new THREE.Quaternion(),parentQ=new THREE.Quaternion(),desired=new THREE.Quaternion();
    model.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;if(o instanceof THREE.SkinnedMesh)o.frustumCulled=false;}});
    rig.root.add(model);
    rig.hips.traverse(o=>{if(o instanceof THREE.SkinnedMesh)o.visible=false;});
    rig.visualPose=()=>{
      rig.root.updateMatrixWorld(true);
      rig.root.getWorldQuaternion(rWorld);invR.copy(rWorld).invert();
      root.position.y=rig.hips.position.y;
      root.updateMatrixWorld(true);
      for(const {source,bone,rest} of mappings){
        // Source quaternions are in the gameplay-avatar frame; align rest
        // directions first, then transform back to each target parent.
        source.getWorldQuaternion(sourceQ).premultiply(invR);
        desired.copy(rWorld).multiply(sourceQ).multiply(rest);
        bone.parent!.getWorldQuaternion(parentQ).invert();
        bone.quaternion.copy(parentQ.multiply(desired));
        bone.updateMatrixWorld(true);
      }
    };
    rig.visualPose();
    return model;
}

export type NearbyOperator={id:string;distance:number;active:boolean};
/** Bounded near-field visual LOD; existing nearby skins get hysteresis. */
export function selectNearbyOperators(candidates:readonly NearbyOperator[],budget:number):string[]{
  return candidates.filter(c=>Number.isFinite(c.distance)&&c.distance>=0&&c.distance<=(c.active?38:30))
    .sort((a,b)=>(a.distance-(a.active?5:0))-(b.distance-(b.active?5:0))||a.id.localeCompare(b.id))
    .slice(0,Math.max(0,Math.trunc(budget))).map(c=>c.id);
}
