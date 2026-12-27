import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import type {ObstacleBox} from './worldBuilder';
import {landmarkAsset} from './landmarkVisual';

type WindowPlacement={x:number,y:number,z:number,yaw:number,scale:number};
/** Decoration only: apply licensed window modules to already-solid building
 * faces, never to existing open doors, stairs, collision or traversal paths. */
export function facadePlacements(obstacles:ObstacleBox[],max=156):WindowPlacement[]{
  const result:WindowPlacement[]=[];
  const buildings=obstacles.filter(o=>!landmarkAsset(o.id)&&!o.door&&!o.destructible && (o.minY??0)<.08 && o.maxY>=5 &&
    o.maxX-o.minX>=8 && o.maxZ-o.minZ>=6)
    .sort((a,b)=>Math.hypot((a.minX+a.maxX)/2,(a.minZ+a.maxZ)/2)-Math.hypot((b.minX+b.maxX)/2,(b.minZ+b.maxZ)/2));
  for(const o of buildings.slice(0,22)){
    const cx=(o.minX+o.maxX)/2,cz=(o.minZ+o.maxZ)/2,w=o.maxX-o.minX,d=o.maxZ-o.minZ;
    const floors=Math.min(3,Math.floor(o.maxY/3));
    for(let f=0;f<floors;f++){
      const y=2.02+f*2.95;
      if(y+1>o.maxY)break;
      for(const sign of [-1,1]){
        for(const off of [-.24,.24]){
          if(result.length>=max)return result;
          result.push({x:cx+w*off,y,z:cz+sign*(d/2+.16),yaw:sign===1?Math.PI:0,scale:Math.min(1,w/10)});
          if(result.length>=max)return result;
          result.push({x:cx+sign*(w/2+.16),y,z:cz+d*off,yaw:sign===1?-Math.PI/2:Math.PI/2,scale:Math.min(1,d/10)});
        }
      }
    }
  }
  return result;
}
export async function loadFacadeWindows(obstacles:ObstacleBox[]){
  const placements=facadePlacements(obstacles);
  if(!placements.length)return null;
  const {scene}=await new GLTFLoader().loadAsync('/ph-facade-windows.glb');
  scene.updateMatrixWorld(true);
  const large=scene.getObjectByName('window_centered_large_02');
  if(!large)throw new Error('Licensed facade module missing');
  const bounds=new THREE.Box3().setFromObject(large);
  const center=bounds.getCenter(new THREE.Vector3());
  const group=new THREE.Group();group.name='licensed-facade-windows';group.userData.airHidden=true;group.userData.windowCount=placements.length;
  const subdivisions=new Map<string,WindowPlacement[]>();
  for(const p of placements){const key=Math.floor(p.x/180)+':'+Math.floor(p.z/180);const a=subdivisions.get(key)??[];a.push(p);subdivisions.set(key,a);}
  large.traverse(o=>{
    if(!(o instanceof THREE.Mesh))return;
    const geometry=o.geometry.clone().applyMatrix4(o.matrixWorld).translate(-center.x,-center.y,-center.z);
    const instance=new THREE.Object3D();
    for(const positions of subdivisions.values()){
      const batch=new THREE.InstancedMesh(geometry,o.material,positions.length);
      positions.forEach((p,i)=>{
        instance.position.set(p.x,p.y,p.z);instance.rotation.y=p.yaw;
        instance.scale.set(p.scale,.76,.35);
        instance.updateMatrix();batch.setMatrixAt(i,instance.matrix);
      });
      batch.receiveShadow=true;batch.computeBoundingSphere();group.add(batch);
    }
  });
  return group;
}
