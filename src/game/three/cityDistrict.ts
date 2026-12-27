import * as THREE from 'three';
import { Details,tile } from './landscape';
import { attachLandmarkVisual } from './landmarkVisual';
import type {ObstacleBox} from './worldBuilder';

/** Four existing solid city blocks, now with a real streetscape.
 * This replaces only visual geometry. Their original AABB collision remains authoritative. */
export function addCityDistrict(group:THREE.Group,obstacles:ObstacleBox[],name:string,cx:number,cz:number,tint:number,
  concreteMaterial?:THREE.MeshStandardMaterial,roadMaterial?:THREE.MeshStandardMaterial) {
  const district=new THREE.Group();district.name=name+' streetscape';group.add(district);
  const trim=0x31434a;
  const paint=concreteMaterial??new THREE.MeshStandardMaterial({roughness:.94,color:tint});
  const street=roadMaterial??new THREE.MeshStandardMaterial({roughness:.9,color:0x43494c});
  const sidewalk=concreteMaterial??new THREE.MeshStandardMaterial({roughness:.94,color:0xa4a49a});
  for(let k=0;k<4;k++) {
    const h=13+k*3,x=cx-36+k*22,z=cz+44,id=name+k;
    const fallback=new THREE.Group();fallback.name='city-fallback-'+id;district.add(fallback);
    const solid=new THREE.Mesh(tile(new THREE.BoxGeometry(14,h,11),5),paint);
    solid.position.set(x,h/2,z);solid.castShadow=solid.receiveShadow=true;fallback.add(solid);
    const facade=new Details();
    for(let y=2;y<h;y+=3)for(const s of [-1,1])facade.box(x,y,z+s*5.51,12,1.4,.1,0x293f4a);
    facade.box(x,h+.27,z,14.5,.61,11.6,trim);facade.build(fallback);
    const o:ObstacleBox={id,minX:x-7,maxX:x+7,minZ:z-5.5,maxZ:z+5.5,minY:0,maxY:h,mesh:fallback};
    obstacles.push(o);attachLandmarkVisual(district,o);
  }
  // New textured city street and narrow pavements sit above the unchanged level terrain.
  const ground=(name:string,material:THREE.Material,z:number,d:number,y:number) => {
    const p=new THREE.Mesh(tile(new THREE.BoxGeometry(90,.04,d),5),material);
    p.name=name;p.position.set(cx-3,y,z);p.receiveShadow=true;district.add(p);
  };
  ground('city-road',street,cz+33,7,.032);
  ground('city-north-sidewalk',sidewalk,cz+37.2,1.4,.054);
  ground('city-south-sidewalk',sidewalk,cz+28.8,1.4,.054);
  const markings=new Details();
  for(let j=-40;j<=40;j+=7)markings.box(cx-3+j,.055,cz+33,3,.008,.115,0xdfd5a5);
  for(const side of [-1,1])markings.box(cx-3,.056,cz+33+side*3.34,88,.008,.11,0xe9e3d5);
  for(let j=-2;j<=2;j++)markings.box(cx-3+j*.55,.056,cz+33,.28,.008,5.7,0xddd9cf);
  markings.build(district);
  return district;
}
