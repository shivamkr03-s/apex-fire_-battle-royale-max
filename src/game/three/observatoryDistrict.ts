import * as THREE from 'three';
import {Details,tile} from './landscape';
import {loadSceneryAsset} from './landmarkVisual';
import type {ObstacleBox} from './worldBuilder';

const dishUrl='/observatory-dish.glb';
const envelope=Object.freeze({width:5.8,height:6,base:13});
export const observatoryObstacle=(name:string,x:number,z:number):ObstacleBox=>
  ({id:name,minX:x-3,maxX:x+3,minY:0,maxY:13,minZ:z-3,maxZ:z+3});

/** Ground clearance and physical silhouette are unchanged: the dish is art only,
 * on top of the pre-existing solid tower, within the old dome's visual envelope. */
export function fitObservatoryDish(template:THREE.Group,x:number,z:number,yaw:number):THREE.Group|null {
  const model=new THREE.Group(),visual=template.clone(true);visual.rotation.y+=yaw;model.add(visual);model.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  if(![size.x,size.y,size.z].every(v=>Number.isFinite(v)&&v>.001))return null;
  const scale=Math.min(envelope.width/size.x,envelope.width/size.z,envelope.height/size.y);
  model.scale.setScalar(scale);model.position.set(x-center.x*scale,envelope.base-box.min.y*scale,z-center.z*scale);
  return model;
}

/** Compact original fallback dish for offline or failed asset loads, not a scientific simulation. */
function fallbackDish():THREE.Group {
  const group=new THREE.Group();
  const steel=new THREE.MeshStandardMaterial({color:0x65747a,metalness:.7,roughness:.49});
  const shell=new THREE.MeshStandardMaterial({color:0xdde0dd,metalness:.22,roughness:.58,side:THREE.DoubleSide});
  const box=(w:number,h:number,d:number,x:number,y:number,z:number)=>{
    const part=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),steel);part.position.set(x,y,z);group.add(part);
  };
  box(2.3,.22,2.3,0,.11,0);
  box(.32,1.13,.32,0,.78,0);
  const profile=[new THREE.Vector2(0,0),new THREE.Vector2(.38,.055),new THREE.Vector2(.77,.2),new THREE.Vector2(1.17,.43),new THREE.Vector2(1.58,.78)];
  const bowl=new THREE.Mesh(new THREE.LatheGeometry(profile,24),shell);
  bowl.position.set(0,1.22,0);bowl.rotation.x=.69;group.add(bowl);
  return group;
}
function shadowMeshes(group:THREE.Object3D){
  group.traverse(o=>{if(o instanceof THREE.Mesh){o.castShadow=o.receiveShadow=true;}});
}

/** Replaces generic decorative spheres at five existing science/ridge sites with
 * a paneled original tower and a real CC0 dish. Original solid 6x6x13 collider remains. */
export function addObservatoryDistrict(group:THREE.Group,obstacles:ObstacleBox[],name:string,x:number,z:number,
  concreteMaterial?:THREE.MeshStandardMaterial) {
  const district=new THREE.Group();district.name=name+' research tower';group.add(district);
  const shaft=new THREE.Group();shaft.name='observatory-shaft';district.add(shaft);
  const core=new THREE.Mesh(tile(new THREE.BoxGeometry(5.88,13,5.88),2.5),concreteMaterial??new THREE.MeshStandardMaterial({color:0xbcc6c4,roughness:.9}));
  core.position.set(x,6.5,z);core.castShadow=core.receiveShadow=true;shaft.add(core);
  const steel=new Details(),trim=0x3e5863,light=0xa7b6b8,dark=0x2a424c;
  // Recessed concrete body plus raised bands, walls and equipment louvers,
  // all within the old solid volume. No decorative opening implies entry.
  for(const y of [.15,3.3,6.5,9.7,12.8])steel.box(x,y,z,6,Math.min(.3,y*2,2*(13-y)),6,trim);
  for(const sx of [-1,1])for(const sz of [-1,1])steel.box(x+sx*2.89,6.5,z+sz*2.89,.22,12.55,.22,light);
  for(const face of [-1,1]){
    for(const k of [-1,0,1]){
      const u=k*1.6;
      steel.box(x+u,10.85,z+face*2.97,1.25,1.6,.06,dark);
      steel.box(x+face*2.97,10.85,z+u,.06,1.6,1.25,dark);
      for(let j=0;j<5;j++){
        const y=10.33+j*.25;
        steel.box(x+u,y,z+face*2.993,1.15,.1,.014,light);
        steel.box(x+face*2.993,y,z+u,.014,.1,1.15,light);
      }
    }
    for(const y of [1.7,4.9,8.1]){
      steel.box(x,y,z+face*2.968,.08,2.8,.056,trim);
      steel.box(x+face*2.968,y,z,.056,2.8,.08,trim);
    }
  }
  const metal=new THREE.Group();metal.name='observatory-metal-details';shaft.add(metal);
  steel.build(metal,new THREE.MeshStandardMaterial({metalness:.48,roughness:.54}));
  // This optional original sign is flush to the wall and carries no physical obstruction.
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;
    const ctx=canvas.getContext('2d');
    if(ctx){
      ctx.fillStyle='#263f4b';ctx.fillRect(0,0,512,96);ctx.strokeStyle='#d7dfd7';ctx.lineWidth=4;ctx.strokeRect(2,2,508,92);
      ctx.textAlign='center';ctx.fillStyle='#e4e7d9';ctx.font='bold 32px sans-serif';ctx.fillText(name.toUpperCase(),256,48,478);
      ctx.font='22px sans-serif';ctx.fillText('RESEARCH FACILITY  •  RESTRICTED',256,77,478);
      const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
      const mat=new THREE.MeshStandardMaterial({map,roughness:.76});mat.addEventListener('dispose',()=>map.dispose());
      const board=new THREE.Mesh(new THREE.PlaneGeometry(3.75,.7),mat);board.position.set(x,2.45,z+3.002);shaft.add(board);
    }
  }
  obstacles.push(observatoryObstacle(name,x,z));
  // Distinct fixed visual headings avoid repetitive identical silhouettes; this
  // does not implement real antenna operation or affect the game simulation.
  const yaw=((Math.abs(Math.round(x*13+z*7))%8)/8)*Math.PI*2;
  const source=fallbackDish(),fallback=fitObservatoryDish(source,x,z,yaw)!;
  fallback.name='observatory-dish-fallback';shadowMeshes(fallback);district.add(fallback);
  if(typeof document!=='undefined')void loadSceneryAsset(dishUrl).then(template=>{
    if(!template||!fallback.parent)return;
    const model=fitObservatoryDish(template,x,z,yaw);
    if(!model)return;
    model.name='licensed-observatory-dish';shadowMeshes(model);district.add(model);fallback.visible=false;
  });
  return district;
}
