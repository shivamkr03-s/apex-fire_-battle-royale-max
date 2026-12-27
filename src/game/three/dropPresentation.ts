import * as THREE from 'three';

export type AerialStage='in_plane'|'freefall'|'parachuting'|'landed';
export type AerialDetail={air:boolean;coarseTerrain:boolean;hideDetail:boolean};
/** Hysteresis in world-space game metres. Restore detail before landing, not at the instant of landing. */
export function aerialDetail(stage:AerialStage,aboveTerrain:number,previous:AerialDetail):AerialDetail{
 if(stage==='landed')return {air:false,coarseTerrain:false,hideDetail:false};
 if(stage==='in_plane')return {air:true,coarseTerrain:true,hideDetail:true};
 const altitude=Number.isFinite(aboveTerrain)?Math.max(0,aboveTerrain):0;
 return {air:true,coarseTerrain:altitude>(previous.coarseTerrain?105:135),hideDetail:altitude>(previous.hideDetail?34:48)};
}
export function applyAerialDetail(world:THREE.Object3D,detail:AerialDetail,previous:AerialDetail){
 if(detail.coarseTerrain===previous.coarseTerrain&&detail.hideDetail===previous.hideDetail)return;
 world.traverse(o=>{
  if(o.userData.flightTerrainFull)o.visible=!detail.coarseTerrain;
  if(o.userData.flightTerrainLow)o.visible=detail.coarseTerrain;
  if(o.userData.airHidden)o.visible=!detail.hideDetail;
 });
}
/** Fictional game camera composition, not a real-world parachute or flight model. */
export function dropFov(stage:Exclude<AerialStage,'landed'>){return stage==='in_plane'?68:stage==='freefall'?74:69;}
export function dropFraming(stage:Exclude<AerialStage,'landed'>,yaw:number,pitch:number,aspect:number){
 const fov=dropFov(stage),a=Math.max(.34,Math.min(3,Number.isFinite(aspect)?aspect:16/9)),tan=Math.tan(THREE.MathUtils.degToRad(fov*.5));
 const fwd=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw)),side=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
 let distance:number,up:number,lookY:number,lookAhead:number,offset:number;
 if(stage==='in_plane'){
  distance=Math.max(23,12.5/(tan*a*.8));up=8.5*Math.max(1,distance/29);lookY=-1.7;lookAhead=3;offset=8;
 }else if(stage==='freefall'){
  distance=Math.max(7.2,1.65/(tan*a*.7));up=3.3-Math.sin(pitch)*distance*.34;lookY=.85+pitch*.4;lookAhead=2;offset=0;
 }else{
  distance=Math.max(8.5,3.6/(tan*a*.72));up=3.7-Math.sin(pitch)*distance*.29;lookY=1.85+pitch*.4;lookAhead=.6;offset=0;
 }
 const eye=fwd.clone().multiplyScalar(-distance).addScaledVector(side,offset);eye.y=up;
 const target=fwd.multiplyScalar(lookAhead);target.y=lookY;
 return {eye,target,fov};
}
/** Relative offset smoothing means the camera follows the fast moving avatar
 * immediately in world space; only framing transitions are eased. */
export class DropCameraRig{
 private ready=false;
 private eye=new THREE.Vector3();private target=new THREE.Vector3();
 reset(){this.ready=false;}
 step(stage:Exclude<AerialStage,'landed'>,anchor:THREE.Vector3,yaw:number,pitch:number,aspect:number,dt:number){
  const pose=dropFraming(stage,yaw,pitch,aspect);
  const alpha=this.ready?1-Math.exp(-Math.max(0,Math.min(.18,dt))*10):1;
  this.eye.lerp(pose.eye,alpha);this.target.lerp(pose.target,alpha);this.ready=true;
  return {position:anchor.clone().add(this.eye),target:anchor.clone().add(this.target),fov:pose.fov};
 }
}
