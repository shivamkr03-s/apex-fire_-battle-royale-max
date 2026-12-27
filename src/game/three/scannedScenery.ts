import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** CC0 Poly Haven photogrammetry, positioned outside the playable boundary.
 *  All instances share one geometry and material; no collision or gameplay changes. */
export async function scannedCoast(radius:number,count:number){
  const {scene}=await new GLTFLoader().loadAsync('/ph-rock-face.glb');
  scene.updateMatrixWorld(true);
  const source=scene.getObjectByProperty('isMesh',true) as THREE.Mesh|undefined;
  if(!source)throw new Error('Scanned coast model is missing its mesh');
  const geometry=source.geometry.clone().applyMatrix4(source.matrixWorld);
  source.geometry.dispose();
  geometry.computeBoundingBox();
  const bounds=geometry.boundingBox!;
  const center=bounds.getCenter(new THREE.Vector3());
  geometry.translate(-center.x,-bounds.min.y,-center.z);
  const scale=24/Math.max(.01,bounds.max.x-bounds.min.x,bounds.max.z-bounds.min.z);
  const batch=new THREE.InstancedMesh(geometry,source.material,count);
  batch.name='cc0-photogrammetry-coast';batch.userData.airHidden=true;
  batch.receiveShadow=true;
  const t=new THREE.Object3D();
  for(let i=0;i<count;i++){
    const a=(i/count)*Math.PI*2+.65, r=Math.max(radius+45,radius<200?120:radius+45);
    t.position.set(Math.cos(a)*r,-5,Math.sin(a)*r);
    t.rotation.y=-a;
    const s=scale*(.86+i/count*.22);t.scale.set(s,s*.48,s*1.3);
    t.updateMatrix();batch.setMatrixAt(i,t.matrix);
  }
  batch.computeBoundingSphere();
  return batch;
}
