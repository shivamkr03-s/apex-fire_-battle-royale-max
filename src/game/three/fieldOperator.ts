import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import type {HumanRig} from './characterBuilder';
import {galleryFingerCurl} from '../animation/galleryPosture';
export type FieldVariant='field'|'ranger'|'female'|'breacher'|'scout'|'commander'|'female-ranger'|'specter'|'vanguard';
const modelUrls:Record<FieldVariant,string>={field:'/assets/characters/field-operator.glb',ranger:'/assets/characters/coast-ranger.glb',female:'/assets/characters/female-operator.glb',breacher:'/assets/characters/breacher-operator.glb',scout:'/assets/characters/scout-operator.glb',commander:'/assets/characters/commander-operator.glb','female-ranger':'/assets/characters/female-ranger.glb',specter:'/assets/characters/arctic-specter.glb',vanguard:'/assets/characters/ember-vanguard.glb'};
const pending=new Map<FieldVariant,Promise<THREE.Group|null>>();
export function fieldVariantFor(heroId:string,outfitId:string):FieldVariant|null{
  // A sealed original full-body suit; cosmetics never change the selected hero's ability.
  if(outfitId==='arctic_specter')return 'specter';
  if(outfitId==='ember_vanguard')return 'vanguard';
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
    // Wrist rotations from the original animated visual skeleton must not
    // disappear at the boundary between fallback and licensed mesh. Retain
    // each model's rest pose and reuse the forearm's rest-axis alignment.
    const handPair=(side:'left'|'right',prefix:'L'|'R')=>{
      const source=rig.hips.getObjectByName(side+'Hand');
      const forearm=find('Bip01 '+prefix+' Forearm'),bone=find('Bip01 '+prefix+' Hand');
      if(!source||!forearm||!bone)return undefined;
      const direction=bone.getWorldPosition(new THREE.Vector3()).sub(forearm.getWorldPosition(new THREE.Vector3())).normalize();
      const align=new THREE.Quaternion().setFromUnitVectors(direction,new THREE.Vector3(0,-1,0));
      return {source,bone,rest:bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(align)};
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
    const mappings=[...connections,handPair('left','L'),handPair('right','R')].filter((x):x is NonNullable<typeof x>=>Boolean(x));
    // The licensed characters have slightly different sleeve and palm
    // proportions. Retarget the visible joint translations as well as their
    // rotations, with a small bounded correction spread over the sleeve
    // and wrist. This is purely mesh alignment to the original visual rig.
    const contactPairs=(['left','right'] as const).flatMap(side=>{
      const prefix=side==='left'?'L':'R',source=rig.hips.getObjectByName(side+'Hand');
      const forearm=find('Bip01 '+prefix+' Forearm'),hand=find('Bip01 '+prefix+' Hand'),
        finger=find('Bip01 '+prefix+' Finger2');
      if(!source||!forearm||!hand||!finger)return [];
      return [{source,forearm,hand,finger,forearmRest:forearm.position.clone(),handRest:hand.position.clone()}];
    });
    // Most licensed models preserve the original loose, almost straight
    // finger silhouette. Retain every local rest rotation, and give the
    // gallery a subtle cosmetic hand animation independent of its prop.
    const galleryDigits=rig.gallery?(['L','R'] as const).flatMap(side=>
      Array.from({length:5},(_,digit)=>Array.from({length:3},(_,segment)=>{
        const name='Bip01 '+side+' Finger'+digit+(segment||'');
        const bone=find(name);
        return bone?{bone,rest:bone.quaternion.clone(),digit,segment}:null;
      }).filter((x):x is NonNullable<typeof x>=>!!x)).flat()):[];
    const fingerAxis=new THREE.Vector3(0,0,1),fingerRotation=new THREE.Quaternion();
    const palm=new THREE.Vector3(),delta=new THREE.Vector3(),temp=new THREE.Vector3();
    const translateJoint=(joint:THREE.Object3D,offset:THREE.Vector3,fraction:number)=>{
      joint.getWorldPosition(temp).addScaledVector(offset,fraction);
      joint.position.copy(joint.parent!.worldToLocal(temp));
      joint.updateMatrixWorld(true);
    };
    const rWorld=new THREE.Quaternion(),invR=new THREE.Quaternion(),sourceQ=new THREE.Quaternion(),parentQ=new THREE.Quaternion(),desired=new THREE.Quaternion();
    model.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;if(o instanceof THREE.SkinnedMesh)o.frustumCulled=false;}});
    rig.root.add(model);
    rig.hips.traverse(o=>{if(o instanceof THREE.SkinnedMesh)o.visible=false;});
    rig.visualPose=()=>{
      for(const link of contactPairs){
        link.forearm.position.copy(link.forearmRest);
        link.hand.position.copy(link.handRest);
      }
      rig.root.updateMatrixWorld(true);
      rig.root.getWorldQuaternion(rWorld);invR.copy(rWorld).invert();
      root.position.copy(rig.hips.position);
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
      for(const link of galleryDigits){
        link.bone.quaternion.copy(link.rest).multiply(
          fingerRotation.setFromAxisAngle(fingerAxis,galleryFingerCurl(link.digit,link.segment,rig.galleryHandWeight)));
      }
      if(rig.weaponMount.visible&&rig.weaponMount.children.some(child=>child.visible)){
        for(const {source,forearm,hand,finger} of contactPairs){
          hand.getWorldPosition(palm).lerp(finger.getWorldPosition(temp),.5);
          source.localToWorld(delta.set(0,-.045,0)).sub(palm).clampLength(0,.102);
          translateJoint(forearm,delta,.45);
          translateJoint(hand,delta,.55);
        }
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
