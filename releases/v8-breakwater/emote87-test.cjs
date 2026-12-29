const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require(process.env.APEX_THREE_CJS||'three');
const ctx=vm.createContext({Math,Number,U:THREE.Vector3,ns:THREE.Quaternion,J:THREE.Mesh});
vm.runInContext(fs.readFileSync('gait82.js','utf8')+'\n'+fs.readFileSync('emote87.js','utf8'),ctx);
const {emote87Pose,apexEmotePose87,emote87Ground,emote87FX}=ctx;
const clips=['arrival','lightning','guitar','flex','heart','spin','salute'];
function makeRig(){
 const r={root:new THREE.Group(),hips:new THREE.Bone(),torso:new THREE.Bone(),head:new THREE.Bone()};
 r.root.add(r.hips);r.hips.add(r.torso);r.torso.add(r.head);
 r.torso.position.y=.23;r.head.position.y=.30;
 for(const [key,side] of [['right',-1],['left',1]]){
  const leg=new THREE.Bone(),shin=new THREE.Bone(),ankle=new THREE.Bone(),arm=new THREE.Bone(),forearm=new THREE.Bone();
  Object.assign(r,{[key+'Leg']:leg,[key+'Shin']:shin,[key+'Ankle']:ankle,[key+'Arm']:arm,[key+'Forearm']:forearm});
  leg.position.set(side*.098,-.033,0);shin.position.set(0,-.415,0);ankle.position.set(0,-.345,0);
  arm.position.set(side*.23,.29,0);forearm.position.set(0,-.307,0);
  r.hips.add(leg);leg.add(shin);shin.add(ankle);r.torso.add(arm);arm.add(forearm);
 }
 return r;
}
let fixtures=0,maxGroundError=0,maxStanceHorizontalError=0,maxStepAngle=0;
for(const clip of clips){
 const r=makeRig();r.root.position.set(16,0,-12);r.root.rotation.y=.7;
 const pos=r.root.position.clone(),rootq=r.root.quaternion.clone();
 const joints=[r.hips,r.torso,r.head,r.rightLeg,r.leftLeg,r.rightShin,r.leftShin,r.rightAnkle,r.leftAnkle,r.rightArm,r.leftArm,r.rightForearm,r.leftForearm];
 let prev=null;
 for(let i=0;i<=600;i++){
  const u=i/600;const pose=emote87Pose(clip,u);
  apexEmotePose87(r,clip,u);emote87Ground(r);r.root.updateMatrixWorld(true);
  assert(r.root.position.equals(pos)&&r.root.quaternion.equals(rootq),'root changed');
  const a=['right','left'].map(key=>r.root.worldToLocal(r[key+'Ankle'].localToWorld(new THREE.Vector3(0,-.119,0))));
  const min=Math.min(...a.map(v=>v.y));
  maxGroundError=Math.max(maxGroundError,Math.abs(min));
  assert(Math.abs(min)<.001,clip+' ground '+min);
  for(let j=0;j<2;j++){
   if(pose.feet[j].y<.001){
    const err=Math.hypot(a[j].x-pose.feet[j].x,a[j].z-pose.feet[j].z);
    maxStanceHorizontalError=Math.max(maxStanceHorizontalError,err);
    assert(err<.10,clip+' stance drift '+err);
   }
  }
  for(let j=0;j<joints.length;j++){const q=joints[j].quaternion;assert(q.toArray().every(Number.isFinite));assert(Math.abs(q.length()-1)<1e-7);
   if(prev){maxStepAngle=Math.max(maxStepAngle,prev[j].angleTo(q));assert(prev[j].angleTo(q)<.2,clip+' pose discontinuity '+j+' '+u+' '+prev[j].angleTo(q));}
  }
  prev=joints.map(j=>j.quaternion.clone());fixtures++;
 }
}
// Exercise interrupted entry/outro blend with an existing rig rather than
// relying on keyframe values: lower body and root remain finite and grounded.
let blends=0;
for(const clip of clips){
 const r=makeRig();r.root.position.set(2,0,-4);
 const rootPos=r.root.position.clone(),qroot=r.root.quaternion.clone();
 const bones=[r.hips,r.torso,r.head,r.rightLeg,r.leftLeg,r.rightShin,r.leftShin,r.rightAnkle,r.leftAnkle,r.rightArm,r.leftArm,r.rightForearm,r.leftForearm];
 apexEmotePose87(r,'salute',0);
 const idle=bones.map(b=>b.quaternion.clone()),idleHip=r.hips.position.clone();
 for(let i=0;i<=60;i++)for(let w=0;w<=1.0001;w+=.1){
  apexEmotePose87(r,clip,i/60);
  bones.forEach((b,j)=>b.quaternion.copy(idle[j].clone().slerp(b.quaternion,w)));
  r.hips.position.copy(idleHip.clone().lerp(r.hips.position,w));
  emote87Ground(r);r.root.updateMatrixWorld(true);
  const min=Math.min(...['right','left'].map(k=>r.root.worldToLocal(r[k+'Ankle'].localToWorld(new THREE.Vector3(0,-.119,0))).y));
  assert(Math.abs(min)<.001&&r.root.position.equals(rootPos)&&r.root.quaternion.equals(qroot));
  blends++;
 }
}
const host={aura:new THREE.Group(),auraRing:new THREE.Mesh(new THREE.RingGeometry(.84,.92,64),new THREE.MeshBasicMaterial({transparent:true})),auraPoints:new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array(72),3)),new THREE.PointsMaterial())};
host.aura.add(host.auraRing,host.auraPoints);
let fxFrames=0;for(const kind of clips)for(let i=0;i<=100;i++){
 emote87FX(host,{phase:i/100,weight:1,elapsed:i/25,emote:{animType:kind,auraColor:'#ff9944'}});
 assert.equal(host.aura.children.length,3,'duplicate mesh allocation');
 assert(host.auraPoints.geometry.attributes.position.array.every(Number.isFinite));
 assert(host.auraPoints.geometry.attributes.position.array.every(v=>Math.abs(v)<2.5));
 fxFrames++;
}
assert.equal(host.auraPoints.geometry.attributes.position.count,24);
console.log('PASS',fixtures,'actual Three.js skeleton poses;',blends,'interrupted transition fixtures;',fxFrames,'3D particle frames;', 'max sole height error',maxGroundError.toFixed(6),'max stance drift',maxStanceHorizontalError.toFixed(6),'max incremental angle',maxStepAngle.toFixed(6));
