import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
let pending:ReturnType<GLTFLoader['loadAsync']>|undefined;
/** A real skinned fox for the original kitsune pet; keep procedural fallback until ready. */
export function attachFoxCompanion(group:THREE.Group){
  if(typeof document==='undefined')return;
  const fallback=[...group.children];
  pending??=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/companion-fox.glb');
  void pending.then(g=>{
    if(!group.parent)return;
    const pet=clone(g.scene);pet.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(pet),height=box.getSize(new THREE.Vector3()).y;
    if(!Number.isFinite(height)||height<.01)return;
    const k=.54/height,center=box.getCenter(new THREE.Vector3());
    pet.scale.setScalar(k);pet.position.set(-center.x*k,-box.min.y*k,-center.z*k);
    pet.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=true;o.receiveShadow=true;}});
    const idle=g.animations.find(a=>a.name==='idle');if(!idle)return;
    const mixer=new THREE.AnimationMixer(pet);mixer.clipAction(idle).play();
    group.add(pet);fallback.forEach(o=>o.visible=false);group.userData.petMixer=mixer;group.userData.petVisual='cc0-animated-fox';
  }).catch(()=>{pending=undefined;});
}
