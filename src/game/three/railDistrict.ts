import * as THREE from 'three';
import {Details,tile} from './landscape';
import {loadSceneryAsset} from './landmarkVisual';
import type {ObstacleBox} from './worldBuilder';

type Role='platform'|'column'|'roof';
type ModuleKind='platform'|'track';
type StationPart={role:Role;bounds:ObstacleBox};
const bounds=(id:string,x:number,base:number,z:number,w:number,h:number,d:number):ObstacleBox=>
 ({id,minX:x-w/2,maxX:x+w/2,minY:base,maxY:base+h,minZ:z-d/2,maxZ:z+d/2});
const urls:Record<ModuleKind,string>={track:'/rail-track.glb',platform:'/rail-platform.glb'};

/** Existing Suryagarh station collision shapes, unchanged. Rail modules are cosmetic low-profile ground detail. */
export function railDistrictLayout(name:string,cx:number,cz:number){
  const platform=bounds(name,cx,0,cz+37,61,.43,7);
  const parts:StationPart[]=[{role:'platform',bounds:platform}];
  for(let j=-4;j<=4;j++)parts.push({role:'column',bounds:bounds(name,cx+j*7,0,cz+36,.28,4,.28)});
  parts.push({role:'roof',bounds:bounds(name,cx,4,cz+36,63,.29,8)});
  const platformModules=Array.from({length:10},(_,i)=>bounds(name,cx+(i-4.5)*6.1,0,cz+37,6.1,.43,7));
  const trackModules=Array.from({length:12},(_,i)=>bounds(name,cx+(i-5.5)*116/12,0,cz+44,116/12,.34,3.6));
  return {parts,platformModules,trackModules};
}

/** One instanced draw batch per source primitive and per local district.
 * Platform and track sections are fitted to the old raised platform/low rail visual bounds. */
export function buildRailModuleBatch(template:THREE.Group,kind:ModuleKind,targets:ObstacleBox[]):THREE.Group|null {
  if(!targets.length)return null;
  const sample=template.clone(true);if(kind==='track')sample.rotation.y+=Math.PI/2;sample.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(sample),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  if(![size.x,size.y,size.z].every(x=>Number.isFinite(x)&&x>.001))return null;
  const matrices=targets.map(o=>{
    const s=new THREE.Vector3((o.maxX-o.minX)/size.x,(o.maxY-(o.minY??0))/size.y,(o.maxZ-o.minZ)/size.z);
    return new THREE.Matrix4().makeScale(s.x,s.y,s.z).setPosition(
      (o.minX+o.maxX)/2-center.x*s.x,(o.minY??0)-box.min.y*s.y,(o.minZ+o.maxZ)/2-center.z*s.z);
  });
  const result=new THREE.Group();result.name='licensed-rail-'+kind;
  sample.traverse(o=>{
    if(!(o instanceof THREE.Mesh))return;
    const m=new THREE.InstancedMesh(o.geometry,o.material,matrices.length);
    matrices.forEach((matrix,i)=>m.setMatrixAt(i,matrix.clone().multiply(o.matrixWorld)));
    m.castShadow=kind==='platform';m.receiveShadow=true;m.computeBoundingSphere();result.add(m);
  });
  return result.children.length?result:null;
}
function loadRailVisual(district:THREE.Group,fallback:THREE.Group,kind:ModuleKind,targets:ObstacleBox[]){
  if(typeof document==='undefined')return;
  void loadSceneryAsset(urls[kind]).then(template=>{
    if(!template||!fallback.parent)return;
    const batch=buildRailModuleBatch(template,kind,targets);
    if(!batch)return;
    district.add(batch);fallback.visible=false;
  });
}

/** Distinct original open-air rail shelter, detailed within the existing collision envelope. */
export function addRailDistrict(group:THREE.Group,obstacles:ObstacleBox[],name:string,cx:number,cz:number,
  concreteMaterial?:THREE.MeshStandardMaterial) {
  const district=new THREE.Group();district.name=name+' rail hub';group.add(district);
  const {parts,platformModules,trackModules}=railDistrictLayout(name,cx,cz);
  district.userData.railPlatformModuleCount=platformModules.length;
  district.userData.railTrackModuleCount=trackModules.length;
  const platformFallback=new THREE.Group();platformFallback.name='rail-platform-fallback';district.add(platformFallback);
  const trackFallback=new THREE.Group();trackFallback.name='rail-track-fallback';district.add(trackFallback);
  const slab=new THREE.Mesh(tile(new THREE.BoxGeometry(61,.43,7),2),concreteMaterial??new THREE.MeshStandardMaterial({color:0xbfb79e,roughness:.9}));
  slab.position.set(cx,.215,cz+37);slab.castShadow=slab.receiveShadow=true;platformFallback.add(slab);
  const paint=new Details();paint.box(cx,.433,cz+40.17,60.6,.006,.26,0xe1c65a);paint.build(platformFallback);
  const track=new Details();
  for(let j=-28;j<=28;j++)track.box(cx+j*2,.1,cz+44,.36,.2,3.6,0x6b5440);
  for(const side of [-1,1])track.box(cx,.24,cz+44+side,116,.2,.15,0x31434a);
  track.build(trackFallback);
  // A dark ballast strip keeps the fallback legible; it does not register a new obstacle.
  const ballast=new THREE.Mesh(tile(new THREE.BoxGeometry(116,.024,3.6),3),concreteMaterial??new THREE.MeshStandardMaterial({color:0x666663,roughness:1}));
  ballast.position.set(cx,.012,cz+44);ballast.receiveShadow=true;trackFallback.add(ballast);
  loadRailVisual(district,platformFallback,'platform',platformModules);
  loadRailVisual(district,trackFallback,'track',trackModules);
  // Corrugated steel canopy ribs, flanged posts, trim and fastener accents.
  // All new steel stays at or within the prior 63x8x.29 canopy and .28x4x.28 post colliders.
  const steel=new Details(),z=cz+36;
  steel.box(cx,4.12,z,63,.24,8,0x397d8a);
  for(let i=-41;i<=41;i++)steel.box(cx+i*.75,4.265,z,.18,.05,7.95,i%2?0x688f96:0x4f808b);
  for(const side of [-1,1])steel.box(cx,4.145,z+side*3.94,63,.29,.12,0x293e44);
  for(let j=-4;j<=4;j++){
    const x=cx+j*7;
    steel.box(x,2,z,.10,4,.28,0x516166);
    for(const side of [-1,1])steel.box(x+side*.10,2,z,.08,4,.28,0x34484e);
    steel.box(x,.085,z,.28,.17,.28,0x343a3c);
    steel.box(x,3.915,z,.28,.17,.28,0x50636a);
    // Thin cross-girder detail stays in the solid roof slab.
    steel.box(x,4.035,z,.27,.07,7.98,0x23383e);
  }
  const steelGroup=new THREE.Group();steelGroup.name='rail-corrugated-canopy';district.add(steelGroup);
  steel.build(steelGroup,new THREE.MeshStandardMaterial({roughness:.53,metalness:.65}));
  // Original fictional sign on the fascia; no collision and no copied branding.
  if(typeof document!=='undefined'){
    const c=document.createElement('canvas');c.width=1024;c.height=64;
    const ctx=c.getContext('2d');
    if(ctx){
      ctx.fillStyle='#152c34';ctx.fillRect(0,0,1024,64);ctx.strokeStyle='#e4d7ad';ctx.lineWidth=4;ctx.strokeRect(2,2,1020,60);
      ctx.fillStyle='#eee7d3';ctx.textAlign='center';ctx.font='bold 44px sans-serif';ctx.fillText(name.toUpperCase()+'  •  PLATFORM 01',512,48,980);
      const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
      const mat=new THREE.MeshStandardMaterial({map,roughness:.76});
      mat.addEventListener('dispose',()=>map.dispose());
      const sign=new THREE.Mesh(new THREE.PlaneGeometry(12,.255),mat);sign.position.set(cx,4.145,z+4.002);district.add(sign);
    }
  }
  // Keep the exact original obstacle ordering. The platform remains a continuous
  // step, the nine posts remain solid and the passenger area remains walk-through.
  parts.forEach(p=>obstacles.push(p.bounds));
  return district;
}
