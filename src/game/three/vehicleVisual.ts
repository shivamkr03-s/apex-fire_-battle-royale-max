import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import type {GraphicsPreset} from '../catalog';
const urls={detail:'/vehicle-pickup-detail.glb',small:'/vehicle-pickup-small.glb',motoDetail:'/vehicle-moto-detail.glb',motoSmall:'/vehicle-moto-small.glb'};
type Asset=keyof typeof urls;
export type VehicleDetail='fallback'|'small'|'detail'|'hidden';
type Type='jeep'|'moto';
type Loader=(asset:Asset)=>Promise<THREE.Group|null>;
const jobs=new Map<string,Promise<THREE.Group|null>>();
const load:Loader=kind=>{
 const url=urls[kind];let job=jobs.get(url);
 if(!job){job=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url).then(g=>g.scene).catch(()=>null);jobs.set(url,job);}
 return job;
};
type Candidate={group:THREE.Group;position:THREE.Vector3;id:string};
type Mounted={model:THREE.Group;wheels:THREE.Object3D[];owned:Set<THREE.Material>};
const visuals=new WeakMap<THREE.Group,VehicleVisual>();

/** A match can retain its existing collision and wheel simulation throughout visual swaps.
 * Cached decoded geometry is shared, while cloned paint/glazing materials belong to this vehicle. */
export class VehicleVisual {
 private readonly fallback:THREE.Object3D[];
 private readonly fallbackWheels:THREE.Object3D[];
 private readonly wheelRest=new WeakMap<THREE.Object3D,number>();
 private current:VehicleDetail='fallback';
 private desired:VehicleDetail='fallback';
 private disposed=false;
 private shadow=true;
 private readonly mounted=new Map<VehicleDetail,Mounted>();
 private readonly pending=new Set<VehicleDetail>();
 private readonly failed=new Set<VehicleDetail>();
 constructor(readonly group:THREE.Group,readonly wheels:THREE.Object3D[],
             readonly type:Type,readonly color?:string,private readonly fetch:Loader=load){
  this.fallback=[...group.children];this.fallbackWheels=[...wheels];
  for(const wheel of wheels)this.wheelRest.set(wheel,wheel.rotation.x);
 }
 get level(){return this.current;}
 setLevel(level:VehicleDetail,shadow:boolean){
  if(this.disposed||(this.desired===level&&this.shadow===shadow))return;
  this.desired=level;this.shadow=shadow;
  if(level==='hidden'||level==='fallback'||this.mounted.has(level))this.show(level);
  else {
   // Keep the currently installed mesh (or cheap original) while another LOD loads.
   if(this.current==='hidden'||(this.current==='detail'&&level==='small'))this.show(this.mounted.has('small')?'small':'fallback');
   if(!this.pending.has(level)&&!this.failed.has(level)){
    this.pending.add(level);
    const asset:Asset=this.type==='jeep'?level:level==='detail'?'motoDetail':'motoSmall';
    void this.fetch(asset).then(template=>{
      this.pending.delete(level);
      if(this.disposed)return;
      const mounted=template&&this.prepare(template);
      if(!mounted){this.failed.add(level);return;}
      this.mounted.set(level,mounted);
      if(this.desired===level){this.show(level);this.updateShadows();}
      // A result arriving after the player moved away must never change visibility.
    }).catch(()=>{this.pending.delete(level);this.failed.add(level);});
   }
  }
  this.updateShadows();
 }
 private prepare(template:THREE.Group):Mounted|null{
  const model=template.clone(true);model.getObjectByName('kickstand')?.removeFromParent();
  model.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  if(!Number.isFinite(size.z)||size.z<.01)return null;
  const names=this.type==='jeep'?['wheel_FL','wheel_FR','wheel_RL','wheel_RR']:['wheel_F','wheel_R'];
  const animated=names.map(n=>model.getObjectByName(n));
  if(animated.some(o=>!o))return null;
  const scale=(this.type==='jeep'?4.1:2.4)/size.z;
  model.scale.setScalar(scale);model.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);
  const owned=new Set<THREE.Material>(),converted=new Map<THREE.Material,THREE.Material>();
  model.traverse(o=>{
   if(!(o instanceof THREE.Mesh))return;
   o.receiveShadow=true;
   const opaque=(m:THREE.Material)=>{
    if(converted.has(m))return converted.get(m)!;
    let c=m;
    if(m instanceof THREE.MeshPhysicalMaterial&&m.transmission>0){
     const glass=m.clone();glass.transmission=0;glass.thickness=0;glass.transparent=false;glass.opacity=1;
     glass.color.set(this.type==='jeep'?'#32434a':m.name==='glass'?'#6b8089':'#24333a');glass.roughness=.28;c=glass;
    }else if(this.type==='jeep'&&m.name==='paint'&&m instanceof THREE.MeshStandardMaterial){
     const paint=m.clone();paint.color.set(this.color??'#737d69');c=paint;
    }
    if(c!==m)owned.add(c);converted.set(m,c);return c;
   };
   o.material=Array.isArray(o.material)?o.material.map(opaque):opaque(o.material);
  });
  for(const wheel of animated as THREE.Object3D[])this.wheelRest.set(wheel,wheel.rotation.x);
  model.visible=false;this.group.add(model);
  return {model,wheels:animated as THREE.Object3D[],owned};
 }
 private show(level:VehicleDetail){
  if(level===this.current){this.group.visible=level!=='hidden';return;}
  const turns=this.wheels.map(w=>w.rotation.x-(this.wheelRest.get(w)??0));
  this.group.visible=level!=='hidden';
  for(const o of this.fallback)o.visible=level==='fallback'||level==='hidden';
  for(const [key,mount] of this.mounted)mount.model.visible=key===level;
  const next=this.mounted.get(level)?.wheels??this.fallbackWheels;
  // Preserve the wheel phase even if hidden vehicles continue to move.
  next.forEach((w,i)=>{w.rotation.x=(this.wheelRest.get(w)??0)+(turns[i]??0);});
  this.wheels.splice(0,this.wheels.length,...next);
  this.current=level;
  this.group.userData.vehicleVisual=level==='hidden'||level==='fallback'?level:
    this.type==='jeep'?'cc0-pickup-'+level:'cc0-moto-'+level;
 }
 private updateShadows(){
  if(this.current==='hidden')return;
  const mount=this.mounted.get(this.current);
  for(const root of mount?[mount.model]:this.fallback)root.traverse(o=>{if(o instanceof THREE.Mesh)o.castShadow=this.shadow;});
 }
 dispose(){
  if(this.disposed)return;this.disposed=true;
  for(const mount of this.mounted.values()){
   mount.model.removeFromParent();mount.owned.forEach(m=>m.dispose());
  }
  this.mounted.clear();this.wheels.splice(0,this.wheels.length,...this.fallbackWheels);
 }
}
export function attachPickupVisual(group:THREE.Group,wheels:THREE.Object3D[],color?:string){
 visuals.set(group,new VehicleVisual(group,wheels,'jeep',color));
}
export function attachMotorcycleVisual(group:THREE.Group,wheels:THREE.Object3D[],detail=false){
 // The detail flag is only a legacy builder hint; proximity now chooses the actual LOD.
 void detail;visuals.set(group,new VehicleVisual(group,wheels,'moto'));
}
export function vehicleDetailPolicy(preset:GraphicsPreset,airborne:boolean,software:boolean){
 if(airborne)return {small:0,detail:0,budget:0,visible:140,shadow:0};
 if(software)return {small:32,detail:0,budget:0,visible:90,shadow:0};
 if(preset==='low')return {small:42,detail:0,budget:0,visible:125,shadow:0};
 if(preset==='medium')return {small:85,detail:25,budget:1,visible:180,shadow:28};
 if(preset==='high')return {small:110,detail:42,budget:2,visible:230,shadow:55};
 return {small:150,detail:55,budget:3,visible:300,shadow:75};
}
/** Select the nearest decorative LODs independently of gameplay. A short retention
 * margin prevents oscillation just at a distance threshold; detail slots stay bounded. */
export function selectVehicleVisuals(vehicles:readonly Candidate[],position:THREE.Vector3,preset:GraphicsPreset,airborne:boolean,software:boolean,activeId?:string|null){
 const p=vehicleDetailPolicy(preset,airborne,software);
 const sorted=vehicles.map(v=>({v,d:v.position.distanceTo(position),previous:visuals.get(v.group)?.level??'fallback'}))
  .sort((a,b)=>Number(b.v.id===activeId)-Number(a.v.id===activeId)||a.d-b.d||a.v.id.localeCompare(b.v.id));
 let remaining=p.budget;
 return sorted.map(({v,d,previous})=>{
  const active=v.id===activeId;
  const detail=remaining>0&&p.detail>0&&(active||d<=p.detail+(previous==='detail'?7:0));
  if(detail)remaining--;
  const small=p.small>0&&(active||d<=p.small+(previous==='small'||previous==='detail'?10:0));
  const visible=active||d<=p.visible+(previous!=='hidden'?12:0);
  const level:VehicleDetail=!visible?'hidden':detail?'detail':small?'small':'fallback';
  return {v,level,shadow:p.shadow>0&&(active||d<=p.shadow)};
 });
}
export function updateVehicleVisuals(vehicles:readonly Candidate[],position:THREE.Vector3,preset:GraphicsPreset,airborne:boolean,software:boolean,activeId?:string|null){
 for(const {v,level,shadow} of selectVehicleVisuals(vehicles,position,preset,airborne,software,activeId))visuals.get(v.group)?.setLevel(level,shadow);
}
export function disposeVehicleVisuals(vehicles:readonly Candidate[]){
 for(const v of vehicles){visuals.get(v.group)?.dispose();visuals.delete(v.group);}
}
