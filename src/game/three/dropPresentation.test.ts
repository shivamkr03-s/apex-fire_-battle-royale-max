import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {aerialDetail,applyAerialDetail,DropCameraRig,dropFraming} from './dropPresentation';
import {createParachuteVisual} from './parachuteVisual';
import {buildDropPlane} from './vehicleBuilder';
import {CombatEngine,type CombatHudSnapshot} from './CombatEngine';
import fs from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {fitTransportModel} from './transportVisual';

test('aerial terrain stays coarse through high descent, restores near ground with hysteresis',()=>{
 const start={air:false,coarseTerrain:false,hideDetail:false};
 const p=aerialDetail('in_plane',205,start);
 assert.deepEqual(p,{air:true,coarseTerrain:true,hideDetail:true});
 assert.deepEqual(aerialDetail('freefall',180,p),p);
 const low=aerialDetail('freefall',95,p);
 assert.deepEqual(low,{air:true,coarseTerrain:false,hideDetail:true});
 assert.deepEqual(aerialDetail('parachuting',115,low),low);
 const near=aerialDetail('parachuting',25,low);
 assert.deepEqual(near,{air:true,coarseTerrain:false,hideDetail:false});
 assert.deepEqual(aerialDetail('landed',150,p),start);
 const group=new THREE.Group(),full=new THREE.Group(),cheap=new THREE.Group(),detail=new THREE.Group();
 full.userData.flightTerrainFull=true;cheap.userData.flightTerrainLow=true;detail.userData.airHidden=true;group.add(full,cheap,detail);
 cheap.visible=false;applyAerialDetail(group,p,start);assert.equal(full.visible,false);assert.equal(cheap.visible,true);assert.equal(detail.visible,false);
 applyAerialDetail(group,near,p);assert.equal(full.visible,true);assert.equal(cheap.visible,false);assert.equal(detail.visible,true);
});

function boundsOnScreen(object:THREE.Object3D,stage:'in_plane'|'parachuting',aspect:number,pitch:number,yaw:number){
 object.rotation.y=yaw;object.updateMatrixWorld(true);
 const pose=dropFraming(stage,yaw,pitch,aspect);
 const cam=new THREE.PerspectiveCamera(pose.fov,aspect,.1,2000);cam.position.copy(pose.eye);cam.lookAt(pose.target);cam.updateMatrixWorld(true);
 let maxX=0,maxY=0;
 object.traverse(o=>{
  if(!(o instanceof THREE.Mesh))return;
  const pos=o.geometry.getAttribute('position');const v=new THREE.Vector3();
  for(let i=0;i<pos.count;i++){
   v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).project(cam);
   maxX=Math.max(maxX,Math.abs(v.x));maxY=Math.max(maxY,Math.abs(v.y));
  }
 });return {maxX,maxY};
}
test('actual fictional canopy and aircraft mesh fits portrait and wide camera framing',()=>{
 const canopy=createParachuteVisual(),plane=buildDropPlane(false).group;
 for(const aspect of [390/844,844/390,16/9]){
  for(const yaw of [0,1.4]){
   for(const pitch of [-.72,.68]){
    const b=boundsOnScreen(canopy,'parachuting',aspect,pitch,yaw);
    assert.ok(b.maxX<.95&&b.maxY<.95,JSON.stringify({aspect,pitch,yaw,...b}));
   }
   const b=boundsOnScreen(plane,'in_plane',aspect,0,yaw);
   assert.ok(b.maxX<.98&&b.maxY<.98,JSON.stringify({aspect,yaw,...b}));
  }
 }
});
test('the actual licensed transport geometry also fits the portrait composition',async()=>{
 const bytes=fs.readFileSync('public/transport-aircraft.glb'),n=bytes.readUInt32LE(12),j=JSON.parse(bytes.subarray(20,20+n).toString());
 // Keep the real compressed model geometry, omit textures for Node.
 delete j.images;delete j.textures;delete j.samplers;delete j.materials;
 for(const mesh of j.meshes)for(const p of mesh.primitives)delete p.material;
 const str=Buffer.from(JSON.stringify(j)),json=Buffer.concat([str,Buffer.alloc((4-str.length%4)%4,32)]),bin=bytes.subarray(20+n);
 const h=Buffer.alloc(20);h.writeUInt32LE(0x46546c67,0);h.writeUInt32LE(2,4);h.writeUInt32LE(20+json.length+bin.length,8);h.writeUInt32LE(json.length,12);h.writeUInt32LE(0x4e4f534a,16);
 const data=new Uint8Array(Buffer.concat([h,json,bin])).buffer;
 const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data,'');
 assert.ok(fitTransportModel(scene));
 const root=new THREE.Group();root.add(scene);
 for(const aspect of [390/844,844/390,16/9]){
  const b=boundsOnScreen(root,'in_plane',aspect,0,.7);
  assert.ok(b.maxX<.98&&b.maxY<.98,JSON.stringify({aspect,...b}));
 }
});
test('relative camera follows a moving player without a world-space lag and eases phase changes',()=>{
 const rig=new DropCameraRig(),anchor=new THREE.Vector3(0,200,0);
 const first=rig.step('in_plane',anchor,0,0,1.8,.016);
 const next=rig.step('in_plane',anchor.clone().add(new THREE.Vector3(20,0,0)),0,0,1.8,.016);
 assert.ok(Math.abs(next.position.x-first.position.x-20)<1e-9);
 const falling=rig.step('freefall',anchor,0,0,1.8,.016);
 assert.ok(falling.position.distanceTo(first.position)<8);
 for(let i=0;i<60;i++)rig.step('parachuting',anchor,0,0,.46,1/60);
 const final=rig.step('parachuting',anchor,0,0,.46,1/60);
 const target=dropFraming('parachuting',0,0,.46).eye.add(anchor);
 assert.ok(final.position.distanceTo(target)<.005);
});
test('real ranked match reports terrain-relative altitude and descent telemetry through landing',()=>{
 let hud!:CombatHudSnapshot;
 const game=new CombatEngine(null,{mode:'br_ranked',mapId:'emerald_island',playerName:'Test',characterId:'phantom',outfitId:'field_operator',primaryWeaponId:'m4a1_draco',evoLevel:1,graphicsPreset:'low',sensitivity:1,sfxVolume:0,onHudUpdate:h=>hud=h,onMatchFinished:()=>{}});
 try{
  assert.equal(hud.altitude,68);assert.equal(hud.descentSpeed,0);
  game.advanceSimulation(60*2);
  game.triggerJump();game.advanceSimulation(30);assert.equal(hud.phase,'freefall');assert.equal(hud.descentSpeed,22.5);
  game.deployParachute();game.advanceSimulation(24);assert.equal(hud.phase,'parachuting');assert.equal(hud.descentSpeed,13.5);
  game.advanceSimulation(60*8);assert.ok(['active','match_end'].includes(hud.phase));assert.equal(hud.descentSpeed,0);
  assert.ok(hud.altitude>=0);
 }finally{game.dispose();}
});
