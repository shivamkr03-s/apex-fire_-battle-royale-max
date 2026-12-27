import * as THREE from 'three';
import {Details,tile} from './landscape';
import {loadSceneryAsset} from './landmarkVisual';
import type {ObstacleBox} from './worldBuilder';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const solarLayout=(name:string,cx:number,cz:number):ObstacleBox[]=>{
  const parts:ObstacleBox[]=[];
  for(let row=0;row<3;row++)for(let k=-5;k<6;k++){
    const x=cx+k*8,z=cz+34+row*6;
    parts.push({id:name,minX:x-3,maxX:x+3,minY:0,maxY:1.14,minZ:z-1.5,maxZ:z+1.5});
  }
  return parts;
};

/** Only the source photovoltaic surface/table node is used; no external fence,
 * inverter, posts or other source props enter the scene. Flatten and fit entirely
 * inside the old 5cm-high panel visual envelope, on top of solid game covers. */
export function buildSolarPanelBatch(template:THREE.Group,targets:ObstacleBox[]):THREE.Group|null{
  const source=template.getObjectByName('panel_table_mesh');
  if(!source||!targets.length)return null;
  const sample=source.clone(true);sample.position.set(0,0,0);sample.quaternion.identity();sample.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(sample),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
  if(![size.x,size.y,size.z].every(v=>Number.isFinite(v)&&v>.001))return null;
  const matrices=targets.map(o=>{
    const scale=new THREE.Vector3((o.maxX-o.minX)/size.x,.045/size.y,(o.maxZ-o.minZ)/size.z);
    return new THREE.Matrix4().makeScale(scale.x,scale.y,scale.z).setPosition((o.minX+o.maxX)/2-center.x*scale.x,o.maxY-bounds.min.y*scale.y,(o.minZ+o.maxZ)/2-center.z*scale.z);
  });
  const batch=new THREE.Group();batch.name='solar-licensed-panel-tables';
  sample.traverse(o=>{
    if(!(o instanceof THREE.Mesh))return;
    const m=new THREE.InstancedMesh(o.geometry,o.material,matrices.length);
    matrices.forEach((matrix,i)=>m.setMatrixAt(i,matrix.clone().multiply(o.matrixWorld)));
    m.castShadow=false;m.receiveShadow=true;m.computeBoundingSphere();batch.add(m);
  });
  return batch.children.length?batch:null;
}

/** Real licensed photovoltaic textures and geometry replace simple stripes on
 * the existing 33 solid cover volumes, retaining all physical routes. */
export function addSolarDistrict(group:THREE.Group,obstacles:ObstacleBox[],name:string,cx:number,cz:number,concrete?:THREE.MeshStandardMaterial){
  const district=new THREE.Group();district.name=name+' photovoltaic field';group.add(district);
  const targets=solarLayout(name,cx,cz);district.userData.panelTableCount=targets.length;
  const bases:THREE.BufferGeometry[]=[],fallback=new THREE.Group();fallback.name='solar-panel-fallback';district.add(fallback);
  const panels=new Details(),rims=new Details();
  for(const [i,o] of targets.entries()){
    obstacles.push(o);const x=(o.minX+o.maxX)/2,z=(o.minZ+o.maxZ)/2;
    // Exact original solid box supports the cosmetic photovoltaic surface.
    bases.push(tile(new THREE.BoxGeometry(6,1.14,3),2).translate(x,.57,z));
    for(let u=0;u<10;u++)for(let v=0;v<4;v++)panels.box(x+(u-4.5)*.592,1.16,z+(v-1.5)*.727,.577,.04,.712,(i+u+v)%3===0?0x213e59:0x1c344d);
    for(const side of [-1,1]){
      rims.box(x+side*2.976,1.1625,z,.048,.045,3,0xb2bdba);
      rims.box(x,1.1625,z+side*1.476,6,.045,.048,0xb2bdba);
    }
  }
  const baseGeometry=mergeGeometries(bases)!;bases.forEach(g=>g.dispose());
  const baseMat=concrete?.clone()??new THREE.MeshStandardMaterial({roughness:.88});baseMat.color.set(0x7e9298);
  const base=new THREE.Mesh(baseGeometry,baseMat);base.name='solar-panel-solid-plinths';base.castShadow=base.receiveShadow=true;district.add(base);
  panels.build(fallback,new THREE.MeshStandardMaterial({roughness:.35,metalness:.22}));
  rims.build(fallback,new THREE.MeshStandardMaterial({roughness:.5,metalness:.45}));
  if(typeof document!=='undefined')void loadSceneryAsset('/solar-farm-panel.glb').then(template=>{
    if(!template||!fallback.parent)return;
    const batch=buildSolarPanelBatch(template,targets);if(!batch)return;district.add(batch);fallback.visible=false;
  });
  return district;
}
