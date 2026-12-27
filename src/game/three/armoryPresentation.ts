import * as THREE from 'three';
import type {RarityTier} from '../catalog';

/** Original small decorative finish texture, used only by the showroom.
 * No physical model dimensions, geometry, behavior or inventory data change.
 */
export function createShowroomFinish(){
  const size=128,data=new Uint8Array(size*size*4);
  let seed=0x39a74;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const brushing=10*Math.sin(x*.72+Math.sin(y*.06)*.2);
    const wear=((x+Math.floor(y/17)*9)%47===0)?17:0;
    const v=Math.round(Math.max(38,Math.min(244,174+brushing+wear+(seed/4294967296-.5)*18)));
    data.set([v,v,v,255],(y*size+x)*4);
  }
  const texture=new THREE.DataTexture(data,size,size);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(2,1);
  texture.generateMipmaps=true;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.magFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

/** Make the existing cached prop clone fully scene-local before styling.
 * The showcase must not change or dispose gameplay-cached geometry/materials.
 */
export function ownShowroomGeometry(root:THREE.Group,rarity:RarityTier,texture?:THREE.Texture){
  const geometries=new Map<THREE.BufferGeometry,THREE.BufferGeometry>();
  const materials=new Map<THREE.Material,THREE.Material>();
  const copyMaterial=(original:THREE.Material)=>{
    let local=materials.get(original);
    if(local)return local;
    local=original.clone();
    if(texture&&local instanceof THREE.MeshStandardMaterial&&local.opacity===1&&!local.transparent&&local.metalness>.4){
      local.roughness=THREE.MathUtils.clamp(local.roughness+(rarity==='artifact'?.03:.08),.24,.68);
      // A restrained visual-only satin grain. Preserve all existing glow/colors.
      local.roughnessMap=texture;local.bumpMap=texture;local.bumpScale=.0007;
    }
    materials.set(original,local);
    return local;
  };
  root.traverse(node=>{
    if(!(node instanceof THREE.Mesh))return;
    const originalGeometry=node.geometry as THREE.BufferGeometry;
    const geometry=geometries.get(originalGeometry)??originalGeometry.clone();
    geometries.set(originalGeometry,geometry);
    node.geometry=geometry;
    node.material=Array.isArray(node.material)?node.material.map(copyMaterial):copyMaterial(node.material);
    node.castShadow=false;node.receiveShadow=false;
  });
}
/** Center the abstract display model using its actual bounding sphere, rather
 * than genre/category-specific assumptions or physical units. */
export function fitShowroomProp(root:THREE.Group,targetRadius=.47):boolean{
  root.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(root);
  if(box.isEmpty())return false;
  const sphere=box.getBoundingSphere(new THREE.Sphere());
  if(!Number.isFinite(sphere.radius)||sphere.radius<.0001)return false;
  const scale=targetRadius/sphere.radius;
  root.scale.multiplyScalar(scale);
  root.position.sub(sphere.center).multiplyScalar(scale);
  return true;
}
export function showroomCameraDistance(aspect:number,verticalDegrees=36,radius=.57){
  const safe=Number.isFinite(aspect)?Math.max(.3,Math.min(5,aspect)):1;
  const vertical=THREE.MathUtils.degToRad(verticalDegrees)/2;
  const horizontal=Math.atan(Math.tan(vertical)*safe);
  return radius/Math.sin(Math.min(vertical,horizontal))*1.05;
}
