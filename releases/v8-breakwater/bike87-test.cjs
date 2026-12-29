const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const path=require('node:path')
const T=require(process.env.APEX_THREE_CJS||'/tmp/apex-emote-three/node_modules/three/build/three.cjs')
const api={U:T.Vector3,ns:T.Quaternion,sc:T.Euler,G:T.Group,J:T.Mesh,X:T.MeshStandardMaterial,Y:T.BoxGeometry,um:T.CylinderGeometry};
vm.createContext(api)
vm.runInContext(fs.readFileSync(path.join(__dirname,'bikeRider87.js'),'utf8')+'\nObject.assign(globalThis,{syncBikeRider87,releaseBikeRider87,bikeSeatLayout87,vehicleDrive87,vehicleVariant87})',api)
const {syncBikeRider87,releaseBikeRider87,bikeSeatLayout87,vehicleDrive87,vehicleVariant87}=api
function bone(parent,name,x,y,z){const b=new T.Bone();b.name=name;b.position.set(x,y,z);parent.add(b);return b}
function fixture(width){
 const scene=new T.Scene,world=new T.Group,root=new T.Group,group=new T.Group;scene.add(world,root);world.add(group)
 const hips=bone(root,'hips',0,.92,0),torso=bone(hips,'torso',0,.08,0),head=bone(torso,'head',0,.551,.022)
 const weaponMount=new T.Group;torso.add(weaponMount)
 const contactShadow=new T.Group;root.add(contactShadow)
 const rig={root,hips,torso,head,weaponMount,contactShadow,galleryHandWeight:0,visualPose(){this.sync=(this.sync||0)+1}}
 for(const side of [-1,1]){
  const n=side===1?'left':'right'
  const l=rig[n+'Leg']=bone(hips,n+'Leg',side*.098*width,-.033,0)
  const k=rig[n+'Shin']=bone(l,n+'Shin',0,-.415,0)
  rig[n+'Ankle']=bone(k,n+'Ankle',0,-.345,0)
  const a=rig[n+'Arm']=bone(torso,n+'Arm',side*.228*width,.4,0)
  const f=rig[n+'Forearm']=bone(a,n+'Forearm',0,-.307,0)
  const h=bone(f,n+'Hand',0,-.254,0)
  for(let i=0;i<4;i++)bone(h,n+'Grip'+i,side*(i-1.5)*.019,-.072,.004)
 }
 const actor={id:'test',vehicleId:'bike',alive:true,dropState:'landed',position:new T.Vector3(2,0,3),yaw:.4,rig}
 const vehicle={id:'bike',type:'moto',driverId:'test',group}
 return {scene,world,actor,vehicle}
}
let count=0,maxHandError=0,maxFootError=0
for(const width of [.9,1,1.13])for(const detail of [false,true]){
 const {scene,world,actor,vehicle}=fixture(width)
 const rig=actor.rig,root=rig.root,group=vehicle.group,pose=bikeSeatLayout87(detail)
 if(detail)group.userData.vehicleVisual='cc0-moto-detail'
 const children=scene.children.length,rootChildren=root.children.length
 for(let t=0;t<100;t++){
  const yaw=t*.15,pitch=Math.sin(t*.14)*.27,roll=Math.cos(t*.12)*.2
  world.position.set(9,1,-4);world.rotation.y=.37
  group.position.set(t,.1+Math.sin(t*.2)*2,-t*.3);group.rotation.set(pitch,yaw,roll,'YXZ')
  root.visible=false;assert.equal(syncBikeRider87(actor,vehicle),true)
  scene.updateMatrixWorld(true)
  assert(root.visible&&root.userData.bikeRider87)
  assert(!rig.weaponMount.visible&&!rig.contactShadow.visible)
  assert(root.getWorldPosition(new T.Vector3()).distanceTo(group.getWorldPosition(new T.Vector3()))<1e-6)
  assert(root.getWorldQuaternion(new T.Quaternion()).angleTo(group.getWorldQuaternion(new T.Quaternion()))<1e-5)
  assert.equal(scene.children.length,children);assert.equal(root.children.length,rootChildren)
  for(const side of [-1,1]){
   const n=side===1?'left':'right'
   const wrist=rig.hips.getObjectByName(n+'Hand'),ankle=rig[n+'Ankle']
   const h=root.worldToLocal(wrist.getWorldPosition(new T.Vector3())),f=root.worldToLocal(ankle.getWorldPosition(new T.Vector3()))
   maxHandError=Math.max(maxHandError,h.distanceTo(new T.Vector3(side*pose.hand[0],pose.hand[1],pose.hand[2])))
   maxFootError=Math.max(maxFootError,f.distanceTo(new T.Vector3(side*pose.ankle[0],pose.ankle[1],pose.ankle[2])))
   assert(h.toArray().every(Number.isFinite)&&f.toArray().every(Number.isFinite))
  }
  assert.equal(rig.sync,t+1)
  count++
 }
 const last=rig.sync
 vehicle.driverId='other';assert.equal(syncBikeRider87(actor,vehicle),false);assert.equal(rig.sync,last)
 vehicle.driverId='test';actor.alive=false;assert.equal(syncBikeRider87(actor,vehicle),false)
 actor.alive=true;actor.vehicleId=null;releaseBikeRider87(actor)
 assert(root.visible&&!root.userData.bikeRider87&&rig.weaponMount.visible&&rig.contactShadow.visible)
 assert(root.position.distanceTo(actor.position)<1e-6&&root.rotation.x===0&&root.rotation.z===0)
 releaseBikeRider87(actor);assert(!root.userData.bikeRider87)
}
assert(maxHandError<.13,`hand reach error ${maxHandError}`)
assert(maxFootError<.04,`foot reach error ${maxFootError}`)
// Long fictional endurance: drive 15 minutes at 60 Hz, no fuel cutoff,
// bounded forward/reverse speeds. Collision and HP handled by existing game.
for(const max of [26,32,33,37]){
 let speed=0
 for(let i=0;i<60*900;i++){speed=vehicleDrive87(speed,max,1,1/60);assert(speed>=0&&speed<=max)}
 assert.equal(speed,max)
 for(let i=0;i<600;i++)speed=vehicleDrive87(speed,max,-1,1/60)
 assert.equal(speed,-10)
}
for(const type of ['moto','jeep']){
 const variants=new Set
 for(let i=0;i<3;i++){
  const group=new T.Group;const g=vehicleVariant87(group,type,i)
  variants.add(group.userData.variant87)
  if(i){assert(g&&g.children.length>=4);assert(g.children.every(m=>m.isMesh));for(const m of g.children){assert(m.position.toArray().every(Number.isFinite))}}
 }
 assert.equal(variants.size,3)
}
console.log('PASS',count,'mounted transform/pose samples; wrist error',maxHandError.toFixed(3),'ankle error',maxFootError.toFixed(3),'; same rig/terrain-follow/exit; simulated 15-minute unlimited endurance at 60Hz; 2 original visual variants per base type')
