import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {prepareWorldVisuals,type WorldVisualContext,type WorldVisualJobs} from './worldVisualLifecycle';
import type {ProceduralTexturePack} from './materials';

const mesh=()=>new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial());
function context(preset:WorldVisualContext['preset']='high',software=false){
 const group=new THREE.Group(),street=new THREE.Group();street.name='tropical-pedestrian-streetscape';street.userData.fernPlacements=[];group.add(street);
 return {world:{group,obstacles:[],arenaRadius:126},tex:{} as ProceduralTexturePack,mapId:'emerald_island',preset,software,disposed:()=>false,hideDetail:()=>true,dataset:{}} as WorldVisualContext;
}
function jobs(calls:string[]){
 const coast=Object.assign(mesh(),{userData:{cliffCount:14}}),ferns=Object.assign(mesh(),{userData:{fernCount:36}});
 const outpost=new THREE.Group();outpost.userData.houseCount=2;
 const facade=new THREE.Group();facade.userData.windowCount=8;
 return {prepareWoodland:()=>{calls.push('woodland')},coast:async()=>{calls.push('coast');return coast},outpost:async()=>{calls.push('outpost');return outpost},ferns:async()=>{calls.push('ferns');return ferns},facade:async()=>{calls.push('facade');return facade}} as unknown as WorldVisualJobs;
}
test('optional map scenery is orchestrated independently, respects existing quality budgets and preserves flight visibility',async()=>{
 const calls:string[]=[],ctx=context(),j=jobs(calls);await prepareWorldVisuals(ctx,j);
 assert.deepEqual(calls,['woodland','coast','outpost','ferns','facade']);
 assert.deepEqual(ctx.dataset,{scannedCoastDetail:'14',coastalOutpost:'lighthouse+2',streetscapeFerns:'36',facadeWindows:'8'});
 assert.equal(ctx.world.group.children[1].visible,false);
 assert.equal(ctx.world.group.children[2].visible,true);
 assert.equal(ctx.world.group.getObjectByName('tropical-pedestrian-streetscape')!.children[0].visible,false);
 for(const [preset,software,expected] of [['low',false,['woodland']],['high',true,['woodland','facade']]] as const){
  const c:string[]=[];await prepareWorldVisuals(context(preset,software),jobs(c));assert.deepEqual(c,expected);
 }
});
test('late assets are disposed rather than attached after a match closes; optional failures do not stop other visuals',async()=>{
 const calls:string[]=[],ctx=context(),j=jobs(calls),late=mesh();let disposed=0;
 late.geometry.addEventListener('dispose',()=>disposed++);
 let resolve:(m:any)=>void=()=>{};j.coast=()=>new Promise(r=>{resolve=r});
 j.outpost=async()=>{throw Error('optional asset failed')};
 const ready=prepareWorldVisuals(ctx,j);
 ctx.disposed=()=>true;resolve(late);await ready;
 assert.equal(disposed,1);assert.equal(late.parent,null);assert.deepEqual(ctx.dataset,{});
});

test('Meridian court owns its complete original facade scene and never requests redundant licensed modules',async()=>{
 const c:string[]=[],ctx=context('ultra',false);ctx.mapId='meridian_court';
 await prepareWorldVisuals(ctx,jobs(c));
 assert.deepEqual(c,['woodland']);assert.deepEqual(ctx.dataset,{});
});
