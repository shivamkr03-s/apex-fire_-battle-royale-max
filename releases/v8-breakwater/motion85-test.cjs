const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require(process.env.APEX_THREE_CJS||'three');
const code=fs.readFileSync('gait82.js','utf8');
const ctx=vm.createContext({Math,Number,U:THREE.Vector3,ns:THREE.Quaternion});
vm.runInContext(code,ctx);
const {fieldTravel85,fieldFoot85,fieldLeg85,fieldGait82,fieldPlant85,fieldAction85}=ctx;
let samples=0;
for(const speed of [.1,.25,.48,.8,1,1.2,1.45])
 for(const crouch of [0,.5,1])
  for(const dir of [[1,0],[-1,0],[0,1],[Math.SQRT1_2,-Math.SQRT1_2]]){
   const q=fieldTravel85(speed,crouch);
   assert(q.cadence>0&&q.duty>0&&q.duty<1&&q.travel<=1.101);
   for(const side of [-1,1]){
    for(let i=0;i<64;i++){
     const p=i/64*Math.PI*2,step=1e-5;
     const a=fieldFoot85(p,side,speed,crouch,...dir),b=fieldFoot85(p+step,side,speed,crouch,...dir);
     assert([a.x,a.z,a.clearance,a.toe].every(Number.isFinite));
     assert(Math.hypot(a.x-b.x,a.z-b.z,a.clearance-b.clearance)<.001,'position discontinuity');
     if(a.stance&&b.stance){
      assert.equal(a.clearance,0);
      const measured=(Math.hypot(a.x-b.x,a.z-b.z))/step*(2*Math.PI*q.cadence);
      assert(Math.abs(measured-5.5*speed)<.05,'stance velocity does not cancel travel: '+[measured,speed,crouch]);
     }
     samples++;
    }
   }
  }
for(let i=0;i<128;i++){
 const p=i/128*Math.PI*2,t=[.25*Math.cos(p),-.63,.25*Math.sin(p)],sol=fieldLeg85(t,.415,.345);
 assert(!sol.clamped);
 assert(Math.abs(Math.hypot(...sol.first)-.415)<1e-9);
 assert(Math.abs(Math.hypot(...sol.second)-.345)<1e-9);
 assert(Math.hypot(...t.map((x,i)=>x-sol.first[i]-sol.second[i]))<1e-9);
 samples++;
}
function rig(){
 const x={hips:new THREE.Group()};
 for(const [key,side] of [['right',-1],['left',1]]){
  const leg=new THREE.Bone(),shin=new THREE.Bone(),ankle=new THREE.Bone();
  x[key+'Leg']=leg;x[key+'Shin']=shin;x[key+'Ankle']=ankle;
  leg.position.set(side*.098,-.033,0);shin.position.set(0,-.415,0);ankle.position.set(0,-.345,0);
  x.hips.add(leg);leg.add(shin);shin.add(ankle);
 }
 return x
}
let maxContact=0;
for(const speed of [.48,.8,1,1.45])for(const crouch of [0,1])for(const dir of [[1,0],[0,1],[.7,-.7]]){
 const r=rig();
 for(let i=0;i<64;i++){
  const p=i/64*Math.PI*2,g=fieldGait82(p,speed,crouch,...dir);
  r.hips.position.set(g.sway,.83-.2*crouch,0);r.hips.rotation.set(0,g.hipYaw,g.hipRoll);
  for(const j of ['right','left'])for(const k of ['Leg','Shin','Ankle'])r[j+k].quaternion.identity();
  fieldPlant85(r,g,crouch,p,speed,...dir);r.hips.updateMatrixWorld(true);
  for(const [key,side] of [['right',-1],['left',1]]){
   const foot=fieldFoot85(p,side,speed,crouch,...dir);
   const ankle=r[key+'Ankle'].getWorldPosition(new THREE.Vector3());
   const desiredY=.119*Math.cos(foot.toe)+foot.clearance;
   assert(Number.isFinite(ankle.y));
   const err=Math.abs(ankle.y-desiredY);
   if(foot.stance)maxContact=Math.max(maxContact,err);
   // Reach-clamped extreme stride or crouch may use an approximate target.
   assert(err<.065,'ankle vertical error '+[speed,crouch,p,err]);
  }
  samples++;
 }
}
const d={};
let v=fieldAction85(d,1,1/60);assert(v.body>0&&v.body<1&&v.follow>0);
for(let i=0;i<120;i++)v=fieldAction85(d,0,1/60);
assert(v.body<1e-8&&Math.abs(v.follow)<1e-6);
console.log('PASS',samples,'motion samples; stance-travel match, continuous swing, actual Three Bone IK, max stance height error',maxContact.toFixed(5));
