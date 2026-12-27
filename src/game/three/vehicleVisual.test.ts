import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildVehicleMesh} from './vehicleBuilder';
test('licensed detailed and budget pickups have separate visual wheel nodes',()=>{for(const [name,n] of [['small',3159],['detail',10098]] as const){const b=fs.readFileSync('public/vehicle-pickup-'+name+'.glb');assert.equal(b.readUInt32LE(8),b.length);const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());assert.match(j.asset.copyright,/CC0/);assert.equal(j.nodes.filter((o:any)=>/^wheel_[FR][LR]$/.test(o.name)).length,4);assert.equal(j.meshes.reduce((s:any,m:any)=>s+m.primitives.reduce((t:any,p:any)=>t+j.accessors[p.indices].count/3,0),0),n);}assert.equal(buildVehicleMesh('jeep').wheels.length,4);});

test('licensed sport motorcycle LODs retain independent animated wheels and browser-ready compressed geometry',()=>{
  for(const [name,n,budget] of [['small',5704,600000],['detail',20412,1900000]] as const){
    const b=fs.readFileSync('public/vehicle-moto-'+name+'.glb');
    assert.equal(b.readUInt32LE(8),b.length);assert.ok(b.length<budget);
    const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
    assert.match(j.asset.copyright,/CC0/);
    assert.deepEqual(j.nodes.filter((o:any)=>/^wheel_[FR]$/.test(o.name)).map((o:any)=>o.name).sort(),['wheel_F','wheel_R']);
    assert.equal(j.meshes.reduce((s:any,m:any)=>s+m.primitives.reduce((t:any,p:any)=>t+j.accessors[p.indices].count/3,0),0),n);
    assert.ok(j.extensionsUsed.includes('EXT_meshopt_compression'));assert.ok(!j.extensionsUsed.includes('KHR_texture_basisu'));
    assert.ok(j.images.every((i:any)=>i.mimeType==='image/png'));
  }
  const fallback=buildVehicleMesh('moto');
  assert.equal(fallback.wheels.length,2);
  assert.ok(fallback.wheels.every(x=>x.parent===fallback.group));
});

import * as THREE from 'three';
import {VehicleVisual,selectVehicleVisuals,vehicleDetailPolicy} from './vehicleVisual';
const template=(type:'jeep'|'moto')=>{
 const scene=new THREE.Group();
 const base=new THREE.Mesh(new THREE.BoxGeometry(2,1,4),new THREE.MeshStandardMaterial({color:0x555555}));base.position.y=.5;scene.add(base);
 for(const n of type==='jeep'?['wheel_FL','wheel_FR','wheel_RL','wheel_RR']:['wheel_F','wheel_R']){
  const wheel=new THREE.Group();wheel.name=n;scene.add(wheel);
 }
 return scene;
};
const tick=()=>new Promise<void>(resolve=>setImmediate(resolve));
test('vehicle visual loads on demand, retains wheel phase, releases cached instances and ignores late results',async()=>{
 const built=buildVehicleMesh('jeep');const req:string[]=[];
 let release!: (g:THREE.Group)=>void;
 const src=template('jeep');
 const visual=new VehicleVisual(built.group,built.wheels,'jeep','#ffffff',kind=>{
  req.push(kind);
  return kind==='small'?Promise.resolve(src):new Promise(resolve=>release=resolve);
 });
 assert.equal(req.length,0);visual.setLevel('hidden',false);assert.equal(req.length,0);
 assert.equal(built.group.visible,false);built.wheels[0].rotation.x=3.4;
 visual.setLevel('small',true);await tick();
 assert.deepEqual(req,['small']);assert.equal(visual.level,'small');assert.equal(built.group.visible,true);
 assert.equal(built.wheels[0].name,'wheel_FL');assert.equal(built.wheels[0].rotation.x,3.4);
 built.wheels[0].rotation.x=7.1;
 visual.setLevel('detail',true);assert.equal(visual.level,'small');
 visual.setLevel('hidden',false);release(src);await tick();
 assert.equal(visual.level,'hidden');assert.equal(built.group.visible,false);
 built.wheels[0].rotation.x=8.3;visual.setLevel('detail',true);
 assert.equal(visual.level,'detail');assert.equal(built.wheels[0].rotation.x,8.3);
 assert.deepEqual(req,['small','detail']);
 visual.setLevel('small',false);assert.equal(built.wheels[0].rotation.x,8.3);
 assert.equal(built.wheels[0].name,'wheel_FL');
 let disposed=0;(src.children[0] as THREE.Mesh).geometry.addEventListener('dispose',()=>disposed++);
 visual.dispose();assert.equal(disposed,0);assert.equal(built.group.children.filter(x=>x.name===src.name&&x instanceof THREE.Group).length,4);
});
test('all vehicles keep gameplay state and distance policy caps detail; active rider prioritised',()=>{
 const entries=Array.from({length:10},(_,i)=>({...buildVehicleMesh(i%2?'moto':'jeep'),id:String(i),position:new THREE.Vector3(i<8?i*5:400+i,0,0)}));
 const origin=new THREE.Vector3();
 for(const [preset,budget] of [['low',0],['medium',1],['high',2],['ultra',3]] as const){
  const results=selectVehicleVisuals(entries,origin,preset,false,false,'7');
  assert.equal(results.filter(v=>v.level==='detail').length,budget);
  assert.equal(results.find(v=>v.v.id==='7')?.level,budget?'detail':'small');
  assert.equal(results.find(v=>v.v.id==='9')?.level,'hidden');
 }
 const air=selectVehicleVisuals(entries,new THREE.Vector3(0,150,0),'ultra',true,false);
 assert.ok(air.every(a=>a.level==='fallback'||a.level==='hidden'));
 assert.ok(air.every(a=>!a.shadow));
 assert.equal(vehicleDetailPolicy('ultra',false,true).budget,0);
 assert.ok(entries.every(e=>e.wheels.length===2||e.wheels.length===4));
});

test('motorcycle front wheel preserves original baked orientation through repeated LOD changes',async()=>{
 const b=buildVehicleMesh('moto');const small=template('moto'),detail=template('moto');
 small.getObjectByName('wheel_F')!.rotation.x=.41;detail.getObjectByName('wheel_F')!.rotation.x=.37;
 const v=new VehicleVisual(b.group,b.wheels,'moto',undefined,kind=>Promise.resolve(kind==='motoSmall'?small:detail));
 b.wheels[0].rotation.x=1.2;v.setLevel('small',true);await tick();
 assert.ok(Math.abs(b.wheels[0].rotation.x-1.61)<1e-9);
 b.wheels[0].rotation.x+=3;v.setLevel('detail',true);await tick();
 assert.ok(Math.abs(b.wheels[0].rotation.x-4.57)<1e-9);
 v.setLevel('fallback',false);assert.ok(Math.abs(b.wheels[0].rotation.x-4.2)<1e-9);v.dispose();
});

import {buildCombatWorld} from './worldBuilder';
test('actual BR islands defer vehicle art in flight and keep nearby high-detail vehicles on ground',()=>{
 const t=new THREE.CanvasTexture({} as HTMLCanvasElement),tex={sandstone:t,cobble:t,wood:t,grass:t,tarmac:t,contactShadow:t,bumpNoise:t,water:t,dispose:()=>{}};
 for(const [map,count] of [['emerald_island',2],['ember_coast',15],['suryagarh',27]] as const){
  const w=buildCombatWorld(map,tex);
  assert.equal(w.vehicles.length,count);
  const p=w.vehicles[0].position.clone();
  const ground=selectVehicleVisuals(w.vehicles,p,'high',false,false);
  assert.equal(ground[0].level,'detail');
  assert.equal(ground.filter(r=>['small','detail'].includes(r.level)).length,2);
  const air=selectVehicleVisuals(w.vehicles,p.clone().add(new THREE.Vector3(0,200,0)),'high',true,false);
  assert.ok(air.every(r=>r.level==='hidden'));
  assert.equal(w.vehicles.length,count);
  assert.ok(w.vehicles.every(r=>r.group.visible&&r.wheels.length===(r.type==='jeep'?4:2)));
 }
});
