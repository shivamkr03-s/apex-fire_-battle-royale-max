import * as THREE from 'three';
import {Details,tile} from './landscape';
import {loadSceneryAsset} from './landmarkVisual';
import type {ObstacleBox} from './worldBuilder';

/** Original seven cover colliders, including the three former 5.6m towers. */
export function harborLayout(name:string,cx:number,cz:number):ObstacleBox[]{
  return Array.from({length:7},(_,i)=>{const k=i-3,x=cx+k*7,z=cz+38;return {id:name+k,minX:x-2,maxX:x+2,minY:0,maxY:2.8+(k%2===0?2.8:0),minZ:z-4.5,maxZ:z+4.5};});
}
type ContainerSlot={bounds:ObstacleBox;flip:boolean;color:number;fallbackColor:number};
export function harborSlots(name:string,cx:number,cz:number):ContainerSlot[]{
  const sun=name==='Container Harbor',tones=sun?[0xc8ae8e,0xf2e0c6,0xc8c1af,0xd5b491]:[0x9ca6a6,0xc6b2a4,0x99a1a0,0xd5c2b2];
  const fallback=sun?[0x9a563b,0xbf8c55,0x566a5f,0x865747]:[0x536d70,0x94563c,0x445b65,0x6d6e5d];
  return harborLayout(name,cx,cz).flatMap((o,i)=>Array.from({length:o.maxY/2.8},(_,j)=>({bounds:{...o,minY:j*2.8,maxY:(j+1)*2.8},flip:(i+j+(sun?1:0))%2===1,color:tones[(i+j)%tones.length],fallbackColor:fallback[(i+j)%fallback.length]})));
}

/** Source container's closed geometry/PBR is reused, with ten local instances
 * per source primitive and all transforms fitted to the old exact solid hulls. */
export function buildHarborBatch(template:THREE.Group,slots:ContainerSlot[]):THREE.Group|null{
  if(!slots.length)return null;
  const sample=template.clone(true);sample.updateMatrixWorld(true);
  let box=new THREE.Box3().setFromObject(sample);
  const initial=box.getSize(new THREE.Vector3());
  if(initial.x>initial.z){sample.rotation.y+=Math.PI/2;sample.updateMatrixWorld(true);box=new THREE.Box3().setFromObject(sample);}
  const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  if(![size.x,size.y,size.z].every(v=>Number.isFinite(v)&&v>.001))return null;
  const matrices=slots.map(({bounds:o,flip})=>{
    const s=new THREE.Vector3((o.maxX-o.minX)/size.x,(o.maxY-(o.minY??0))/size.y,(o.maxZ-o.minZ)/size.z);
    return new THREE.Matrix4().makeTranslation((o.minX+o.maxX)/2,o.minY??0,(o.minZ+o.maxZ)/2)
      .multiply(new THREE.Matrix4().makeRotationY(flip?Math.PI:0))
      .multiply(new THREE.Matrix4().makeScale(s.x,s.y,s.z))
      .multiply(new THREE.Matrix4().makeTranslation(-center.x,-box.min.y,-center.z));
  });
  const batch=new THREE.Group();batch.name='harbor-licensed-containers';
  sample.traverse(o=>{
    if(!(o instanceof THREE.Mesh))return;
    const m=new THREE.InstancedMesh(o.geometry,o.material,matrices.length);
    matrices.forEach((matrix,i)=>{m.setMatrixAt(i,matrix.clone().multiply(o.matrixWorld));m.setColorAt(i,new THREE.Color(slots[i].color));});
    m.castShadow=m.receiveShadow=true;m.computeBoundingSphere();batch.add(m);
  });
  return batch.children.length?batch:null;
}

/** Closed corrugated fallback has the same collision silhouette and visual doors
 * as the licensed asset, without any added gameplay doors or false open rooms. */
function originalContainers(parent:THREE.Group,slots:ContainerSlot[]){
  const shell=new Details(),frame=new Details();
  for(const {bounds:o,flip,fallbackColor} of slots){
    const x=(o.minX+o.maxX)/2,z=(o.minZ+o.maxZ)/2,y=o.minY??0,c=fallbackColor;
    shell.box(x,y+1.4,z,3.88,2.8,8.88,c);
    // Corrugated ridges and heavy edge posts entirely within the old volume.
    for(const side of [-1,1]){
      for(let k=-12;k<=12;k++)shell.box(x+side*1.965,y+1.4,z+k*.324,.07,2.55,.097,c);
      for(const dz of [-1,1])frame.box(x+side*1.93,y+1.4,z+dz*4.43,.14,2.8,.14,0x4f5551);
      frame.box(x+side*1.94,y+.085,z,.12,.17,9,0x555f54);
      frame.box(x+side*1.94,y+2.715,z,.12,.17,9,0x555f54);
      frame.box(x,y+.085,z+side*4.43,4,.17,.14,0x555f54);
      frame.box(x,y+2.715,z+side*4.43,4,.17,.14,0x555f54);
    }
    const door=flip?-1:1;
    for(const side of [-1,1]){
      shell.box(x+side*.92,y+1.4,z+door*4.46,1.78,2.48,.08,c);
      frame.box(x+side*1.38,y+1.4,z+door*4.486,.052,2.43,.028,0x828b81);
      frame.box(x+side*.49,y+1.4,z+door*4.486,.052,2.43,.028,0x828b81);
      frame.box(x+side*.89,y+1.12,z+door*4.485,.28,.055,.03,0x9ba49a);
    }
    frame.box(x,y+1.4,z+door*4.485,.065,2.47,.03,0x45504a);
  }
  shell.build(parent,new THREE.MeshStandardMaterial({roughness:.77,metalness:.28}));
  frame.build(parent,new THREE.MeshStandardMaterial({roughness:.56,metalness:.5}));
}

export function addHarborDistrict(group:THREE.Group,obstacles:ObstacleBox[],name:string,cx:number,cz:number,asphalt?:THREE.MeshStandardMaterial){
  const d=new THREE.Group();d.name=name+' container quay';group.add(d);
  const old=harborLayout(name,cx,cz),slots=harborSlots(name,cx,cz);obstacles.push(...old);
  d.userData.harborStackCount=7;d.userData.harborContainerCount=slots.length;
  const fallback=new THREE.Group();fallback.name='harbor-corrugated-fallback';d.add(fallback);originalContainers(fallback,slots);
  // Cosmetic millimetre-high yard slab entirely inside the old row's overall
  // bounds; open 3m alleys remain physically flat and unobstructed.
  const pavement=new THREE.Mesh(tile(new THREE.BoxGeometry(46,.02,9),2.4),asphalt??new THREE.MeshStandardMaterial({color:0x565a57,roughness:.91}));
  pavement.name='harbor-paved-quay';pavement.position.set(cx,.011,cz+38);pavement.receiveShadow=true;d.add(pavement);
  const markings=new Details(),color=name==='Container Harbor'?0xd9be65:0xd7d2b5;
  for(let i=0;i<6;i++)for(let j=-2;j<=2;j++)markings.box(cx-17.5+i*7,.024,cz+38+j*1.65,.12,.006,.85,color);
  const paint=new THREE.Group();paint.name='harbor-yard-markings';d.add(paint);
  markings.build(paint,new THREE.MeshStandardMaterial({roughness:.88}));
  if(typeof document!=='undefined')void attachHarborVisual(d,fallback,slots,loadSceneryAsset('/cargo-container.glb'));
  return d;
}

/** A removed/disposed world must not acquire late GLB instances. The fallback
 * owns its materials even while hidden, so their disposal is authoritative. */
export async function attachHarborVisual(d:THREE.Group,fallback:THREE.Group,slots:ContainerSlot[],job:Promise<THREE.Group|null>){
  let disposed=false;
  const materials=new Set<THREE.Material>();
  fallback.traverse(o=>{if(o instanceof THREE.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);});
  const stop=()=>{disposed=true;};
  for(const mat of materials)mat.addEventListener('dispose',stop);
  try{
    const template=await job.catch(()=>null);
    if(disposed||!template||fallback.parent!==d)return;
    const visual=buildHarborBatch(template,slots);if(!visual)return;
    d.add(visual);fallback.visible=false;
  }finally{for(const mat of materials)mat.removeEventListener('dispose',stop);}
}
