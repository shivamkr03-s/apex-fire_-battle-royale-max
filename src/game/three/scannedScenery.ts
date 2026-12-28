import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

/** Deterministic, original coastal silhouette layout. All major pieces stand
 * beyond the old playable and shoreline radius; the actual CC0 scan supplies
 * the textured rock shape instead of a sphere. No gameplay objects involved. */
export const coastScanBudget=(preset:string)=>preset==='ultra'?18:preset==='high'?14:preset==='medium'?8:0;
export function scannedCoastLayout(radius:number,count:number){
 const cap=Math.max(0,Math.min(18,Math.floor(Number.isFinite(count)?count:0)));
 if(!Number.isFinite(radius)||radius<=0||!cap)return [];
 return Array.from({length:cap},(_,i)=>{
  const a=2*Math.PI*i/cap+.24+.08*Math.sin(i*2.13);
  const r=Math.max(radius+58,radius<80?120:0)+8*(.5+.5*Math.sin(i*3.41));
  const width=36+10*(.5+.5*Math.sin(i*2.67));
  return {x:Math.cos(a)*r,y:-3.5,z:Math.sin(a)*r,yaw:-a+.21*Math.sin(i*1.27),width,vertical:.83+.17*(.5+.5*Math.cos(i*1.9)),depth:1.06+.1*(.5+.5*Math.cos(i*2.4))};
 });
}

/** CC0 Poly Haven photo-scanned, PBR rock geometry. A decimated 3,546-triangle
 * derivative permits many more prominent textured cliffs at lower total
 * triangles than four original 29,566-triangle scans. */
export async function scannedCoast(radius:number,count:number){
 const layout=scannedCoastLayout(radius,count);
 const {scene}=await new GLTFLoader().loadAsync('/ph-rock-face-lod.glb');
 scene.updateMatrixWorld(true);
 const source=scene.getObjectByProperty('isMesh',true) as THREE.Mesh|undefined;
 if(!source)throw new Error('Scanned coast model is missing its mesh');
 const geometry=source.geometry.clone().applyMatrix4(source.matrixWorld);
 source.geometry.dispose();
 geometry.computeBoundingBox();
 const bounds=geometry.boundingBox!,center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
 geometry.translate(-center.x,-bounds.min.y,-center.z);
 const horizontal=Math.max(.01,size.x,size.z);
 const batch=new THREE.InstancedMesh(geometry,source.material,layout.length);
 batch.name='cc0-photogrammetry-coast';batch.userData.airHidden=true;
 batch.userData.cliffCount=layout.length;batch.userData.lodTriangles=3546;
 batch.castShadow=false;batch.receiveShadow=true;
 const t=new THREE.Object3D();
 layout.forEach((p,i)=>{
  t.position.set(p.x,p.y,p.z);t.rotation.y=p.yaw;
  const s=p.width/horizontal;t.scale.set(s,s*p.vertical,s*p.depth);
  t.updateMatrix();batch.setMatrixAt(i,t.matrix);
 });
 batch.computeBoundingSphere();return batch;
}
