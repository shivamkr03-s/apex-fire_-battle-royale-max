import * as THREE from 'three';
import {loadSceneryAsset} from './landmarkVisual';
/** Licensed decor behind the avatar. No new lighting render passes. */
export function buildLobbyScenery(scene:THREE.Scene,isDisposed:()=>boolean){
 const placements=[
  {url:'/cargo-container.glb',x:-4.1,z:-5.2,height:1.75,yaw:.23},
  {url:'/cargo-container.glb',x:4.15,z:-5.7,height:1.75,yaw:-.30},
  {url:'/lobby-floodlight.glb',x:-4.65,z:-8.2,height:3.5,yaw:.4},
  {url:'/lobby-floodlight.glb',x:5.15,z:-8.8,height:3.7,yaw:-.3},
 ];
 for(const p of placements)void loadSceneryAsset(p.url).then(template=>{
  if(!template||isDisposed())return;const asset=template.clone(true);const hull=new THREE.Group();hull.add(asset);asset.rotation.y=p.yaw;hull.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(hull),size=box.getSize(new THREE.Vector3()),c=box.getCenter(new THREE.Vector3());if(!Number.isFinite(size.y)||size.y<.01)return;
  const k=p.height/size.y;hull.scale.setScalar(k);hull.position.set(p.x-c.x*k,-.105-box.min.y*k,p.z-c.z*k);
  hull.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=false;o.receiveShadow=true;}});scene.add(hull);
 });
}
