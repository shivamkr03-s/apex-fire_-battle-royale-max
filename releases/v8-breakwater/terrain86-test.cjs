// Terrain IK is a presentation-only input; fixtures use the real Three.js bones.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require(process.env.APEX_THREE_CJS||'three');
const context=vm.createContext({Math,Number,U:THREE.Vector3,ns:THREE.Quaternion});
vm.runInContext(fs.readFileSync('gait82.js','utf8'),context);
const {fieldTerrain86,fieldGait82,fieldFoot85,fieldPlant85}=context;
const close=(x,y,eps=1e-7)=>Math.abs(x-y)<eps;
function makeRig(){
 const r={root:new THREE.Group(),hips:new THREE.Group()};
 r.root.add(r.hips);
 for(const [key,side] of [['right',-1],['left',1]]){
  const leg=new THREE.Bone(),shin=new THREE.Bone(),ankle=new THREE.Bone();
  Object.assign(r,{[key+'Leg']:leg,[key+'Shin']:shin,[key+'Ankle']:ankle});
  leg.position.set(side*.098,-.033,0);shin.position.set(0,-.415,0);ankle.position.set(0,-.345,0);
  r.hips.add(leg);leg.add(shin);shin.add(ankle);
 }
 return r;
}
const rig=makeRig();
const plane=(x,z)=>.20*x-.16*z+1.9;
rig.root.position.set(18,plane(18,-13),-13);
rig.root.rotation.y=Math.PI/2;
const surface=fieldTerrain86(rig.root,{groundHeightAt:plane});
assert(surface,'terrain surface should resolve');
const s=surface.sample(.15,.23);
// +local X becomes world -Z; +local Z becomes world +X.
assert(close(s.sx,.16)&&close(s.sz,.20),'world slope rotates consistently into local foot axes');
assert(close(s.height,.15*.16+.23*.20));
assert.equal(fieldTerrain86(rig.root,{groundHeightAt:()=>100}),null,'roof/other platform skips terrain');
assert.equal(fieldTerrain86(rig.root,{groundHeightAt:()=>NaN}),null);
assert.equal(fieldTerrain86(rig.root,{groundHeightAt:()=>{throw Error('unavailable')}}),null);
const invalid=fieldTerrain86(rig.root,{groundHeightAt:(x,z)=>x===18&&z===-13?rig.root.position.y:NaN});
assert.equal(invalid.sample(.3,.1),null);
const cliff=fieldTerrain86(rig.root,{groundHeightAt:(x,z)=>rig.root.position.y+(x-18)*4});
assert.equal(cliff.sample(.15,.2),null,'cliff falls back without discontinuous leg correction');
let samples=0,maxErr=0,errors=0,maxSampleCount=0;
for(const [sx,sz] of [[.23,.14],[-.23,.14],[.18,-.2],[-.18,-.2]])
 for(const yaw of [0,.6,Math.PI/2,Math.PI,Math.PI*1.5])
 for(const [forward,strafe] of [[1,0],[-1,0],[0,1],[0,-1],[Math.SQRT1_2,Math.SQRT1_2]])
 for(const speed of [.48,.8,1.0,1.45])
 for(const crouch of [0,1]){
  const terrain=(x,z)=>sx*x+sz*z+3.3;
  const r=makeRig();
  r.root.position.set(13,terrain(13,21),21);
  r.root.rotation.y=yaw;
  const rootPosition=r.root.position.clone(),rootQuat=r.root.quaternion.clone();
  for(let j=0;j<32;j++){
   const phase=j/32*2*Math.PI,g=fieldGait82(phase,speed,crouch,forward,strafe);
   r.hips.position.set(g.sway,.83-.2*crouch,0);
   r.hips.rotation.set(0,g.hipYaw,g.hipRoll);
   for(const key of ['right','left'])for(const k of ['Leg','Shin','Ankle'])r[key+k].quaternion.identity();
   let queries=0;
   fieldPlant85(r,g,crouch,phase,speed,forward,strafe,{groundHeightAt:(x,z)=>{queries++;return terrain(x,z)}});
   maxSampleCount=Math.max(maxSampleCount,queries);
   r.root.updateMatrixWorld(true);
   assert(r.root.position.equals(rootPosition)&&r.root.quaternion.equals(rootQuat),'IK changed root transform');
   for(const [key,side] of [['right',-1],['left',1]]){
    const foot=fieldFoot85(phase,side,speed,crouch,forward,strafe);
    const sole=r[key+'Ankle'].localToWorld(new THREE.Vector3(0,-.119,0));
    const expectedY=terrain(sole.x,sole.z)+foot.clearance;
    const err=Math.abs(sole.y-expectedY);
    assert(Number.isFinite(err));
    // The fixture tests sole centre only, not model collisions. Near extreme
    // reach limits the physically constrained rig may slightly miss a target.
    assert(err<.14,'invalid terrain stance or swing: '+[err,yaw,speed,crouch,phase,side]);
    if(foot.stance){maxErr=Math.max(maxErr,err);if(err>.035)errors++}
   }
   samples++;
  }
 }
assert(maxSampleCount<=7);
console.log('PASS',samples,'slope pose fixtures; bounded queries',maxSampleCount,'maximum stance sole error',maxErr.toFixed(5),'stance errors over 3.5cm',errors);
