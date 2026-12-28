import type * as THREE from 'three';
import type {GraphicsPreset,MapId} from '../catalog/types';
import type {BuiltWorld} from './worldBuilder';
import type {ProceduralTexturePack} from './materials';
import {disposeTree} from '../animation/skin';
import {prepareWoodlandDetail} from './forestVisual';
import {scannedCoast,coastScanBudget} from './scannedScenery';
import {loadFacadeWindows} from './facadeScenery';
import {loadStreetscapeFerns,streetscapePlantBudget,type VergePlant} from './tropicalStreetscape';
import {coastalOutpostPlacement,loadCoastalOutpost} from './coastalOutpost';

export type WorldVisualContext={
 world:Pick<BuiltWorld,'group'|'obstacles'|'arenaRadius'>;
 tex:ProceduralTexturePack;mapId:MapId;preset:GraphicsPreset;software:boolean;
 disposed:()=>boolean;hideDetail:()=>boolean;dataset:Record<string,string|undefined>;
};
export type WorldVisualJobs={
 prepareWoodland:typeof prepareWoodlandDetail;
 coast:typeof scannedCoast;
 outpost:typeof loadCoastalOutpost;
 ferns:typeof loadStreetscapeFerns;
 facade:typeof loadFacadeWindows;
};
const defaultJobs:WorldVisualJobs={prepareWoodland:prepareWoodlandDetail,coast:scannedCoast,outpost:loadCoastalOutpost,ferns:loadStreetscapeFerns,facade:loadFacadeWindows};

/** Scenic assets load independently of simulation, and late completions after
 * match disposal are cleaned up. All existing quality limits are preserved.
 * The engine does not wait on optional scenery before starting the match. */
export async function prepareWorldVisuals(ctx:WorldVisualContext,jobs=defaultJobs){
 const {world,tex,preset,software,mapId}=ctx;
 jobs.prepareWoodland(world.group,preset,software);
 if(preset==='low'||mapId==='meridian_court')return;
 const pending:Promise<unknown>[]=[];
 const install=(job:Promise<THREE.Object3D|null>,parent:THREE.Object3D,key:string,value:(o:THREE.Object3D)=>string,hideInAir:boolean)=>{
  pending.push(job.then(o=>{
   if(!o)return;
   if(ctx.disposed()){disposeTree(o);return;}
   if(hideInAir)o.visible=!ctx.hideDetail();
   parent.add(o);ctx.dataset[key]=value(o);
  }).catch(()=>{}));
 };
 const coastal=['emerald_island','ember_coast','suryagarh','coastal_village'].includes(mapId);
 if(coastal&&!software){
  install(jobs.coast(world.arenaRadius,coastScanBudget(preset)),world.group,'scannedCoastDetail',o=>String(o.userData.cliffCount),true);
  const placement=coastalOutpostPlacement(world.arenaRadius,preset);
  if(placement)install(jobs.outpost(placement,tex),world.group,'coastalOutpost',o=>'lighthouse+'+o.userData.houseCount,false);
 }
 const streetscape=world.group.getObjectByName('tropical-pedestrian-streetscape'),budget=streetscapePlantBudget(preset,software);
 if(streetscape&&budget)install(jobs.ferns(streetscape.userData.fernPlacements as VergePlant[],budget),streetscape,'streetscapeFerns',o=>String(o.userData.fernCount),true);
 install(jobs.facade(world.obstacles),world.group,'facadeWindows',o=>String(o.userData.windowCount),true);
 await Promise.all(pending);
}
