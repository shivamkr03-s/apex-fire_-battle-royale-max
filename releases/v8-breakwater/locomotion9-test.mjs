// Real runtime pose code and the actual named original field GLB skeleton.
// No browser/GPU screenshot claim: these are mesh/bone transform measurements.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const threeFile=process.env.APEX_THREE??require.resolve('three')
const T=await import(pathToFileURL(threeFile).href)
const threeRoot=path.resolve(path.dirname(threeFile),'..')
const {GLTFLoader}=await import(pathToFileURL(path.join(threeRoot,'examples/jsm/loaders/GLTFLoader.js')).href)
const {clone}=await import(pathToFileURL(path.join(threeRoot,'examples/jsm/utils/SkeletonUtils.js')).href)
const realBytes=fs.readFileSync('web-assets/phantom-field-1f81b786fe2bd426.glb')
const gltf=await new GLTFLoader().parseAsync(realBytes.buffer.slice(realBytes.byteOffset,realBytes.byteOffset+realBytes.byteLength),'')
let skins=0;gltf.scene.traverse(o=>{if(o.isSkinnedMesh)skins++});assert(skins>=3)
const html=fs.readFileSync('ApexV8Web.html','utf8')
const helpers=html.slice(html.indexOf('dk=(e,t,n)=>'),html.indexOf('var hk=new class'))
const classBegin=html.indexOf('uk=class{constructor(e,t=lk)')
const motionClass=html.slice(classBegin,html.indexOf(',dk=',classBegin))
const from=html.indexOf('function oj(e,t)'),to=html.indexOf('function gj(e)',from)
assert(from>0&&to>from&&html.slice(from,to).includes('fieldHuman9('))
const gait=fs.readFileSync('gait82.js','utf8')
const api=new Function('U','ns','sc','V','mv','lk',gait+'\nlet '+motionClass+', '+helpers+'\n'+html.slice(from,to)+'\nreturn {oj,uk,fieldTravel85,fieldFoot85,fieldHuman9};')(T.Vector3,T.Quaternion,T.Euler,T.MathUtils,T.AnimationMixer,gltf.animations)
function makeRig(held){
 const model=clone(gltf.scene),root=new T.Group();root.add(model)
 const names=['hips','torso','head','leftArm','rightArm','leftForearm','rightForearm','leftAnkle','rightAnkle','leftLeg','rightLeg','leftShin','rightShin']
 const rig={root,aim:0,stride:0,gallery:false,walkForward:1,walkStrafe:0,contactShadow:new T.Group()}
 for(const n of names){rig[n]=model.getObjectByName(n);assert(rig[n],n)}
 const mount=rig.weaponMount=new T.Group();rig.torso.add(mount)
 if(held)mount.add(new T.Group())
 // The existing runtime uses filtered GLB clips: these joints are driven
 // procedurally by the game's oj(), not by a second overlapping animation.
 const re=/^(hips|torso|head|(left|right)(Arm|Forearm|Leg|Shin|Ankle))\./
 const clips=gltf.animations.map(c=>new T.AnimationClip(c.name,c.duration,c.tracks.filter(t=>!re.test(t.name))))
 rig.motion=new api.uk(rig.hips,clips)
 return rig
}
const joints=['hips','torso','head','leftArm','rightArm','leftForearm','rightForearm','leftLeg','rightLeg','leftShin','rightShin','leftAnkle','rightAnkle']
const dt=1/60
let frames=0,maxAngle=0,maxContact=0,minHeight=Infinity,maxHeight=-Infinity,maxHeadRoll=0,maxDrift=0,driftSum=0,driftCount=0
for(const held of [false,true])for(const direction of [[1,0],[-1,0],[0,1],[.707,-.707]])for(const speed of [.30,.65,1,1.45]){
 const rig=makeRig(held),pos=new T.Vector3(1,0,-4)
 let oldSoles=null,old=null,stepSpeed=0
 for(let i=0;i<480;i++){
  const t=i*dt
  // accelerates, sustains a walk/run, brakes and stops; crouching/aim test
  // remains in the same visual path and does not change input/physics.
  const target=i<60?speed*i/60:i<390?speed:i<450?speed*(450-i)/60:0
  rig.root.position.copy(pos);rig.root.rotation.y=.18
  const rootBefore=rig.root.position.clone(),rootRot=rig.root.quaternion.clone()
  const forward=direction[0],strafe=direction[1]
  api.oj(rig,{time:t,moveSpeed:target,isAiming:held&&i>175&&i<240,isCrouching:false,isJumping:false,isKnocked:false,fireKick:0,forward,strafe})
  assert(rig.root.position.equals(rootBefore)&&rig.root.quaternion.equals(rootRot),'pose modifies world transform')
  rig.root.updateMatrixWorld(true)
  const now=joints.map(k=>rig[k].quaternion.clone())
  assert(now.every(q=>q.toArray().every(Number.isFinite)&&Math.abs(q.length()-1)<1e-6))
  if(old&&i>1)for(let j=0;j<old.length;j++)maxAngle=Math.max(maxAngle,old[j].angleTo(now[j]))
  maxHeadRoll=Math.max(maxHeadRoll,Math.abs(rig.head.rotation.z))
  const sole=['right','left'].map(k=>rig[k+'Ankle'].localToWorld(new T.Vector3(0,-.119,0)))
  const steady=i>100&&i<350
  if(steady){
   minHeight=Math.min(minHeight,rig.hips.position.y)
   maxHeight=Math.max(maxHeight,rig.hips.position.y)
   const feet=[-1,1].map(side=>api.fieldFoot85(rig.stride,side,rig.motion.speed,rig.motion.crouch,rig.walkForward,rig.walkStrafe))
   for(let f=0;f<2;f++){
    if(feet[f].stance)maxContact=Math.max(maxContact,Math.abs(sole[f].y-pos.y))
    if(oldSoles?.feet[f].stance&&feet[f].stance){
     const ds=Math.hypot(sole[f].x-oldSoles.sole[f].x,sole[f].z-oldSoles.sole[f].z)
     maxDrift=Math.max(maxDrift,ds);driftSum+=ds;driftCount++
    }
   }
   oldSoles={feet,sole}
  }else oldSoles=null
  old=now;frames++
  const advance=5.5*rig.motion.speed*dt
  pos.add(new T.Vector3(strafe*advance,0,forward*advance).applyAxisAngle(new T.Vector3(0,1,0),.18))
 }
 assert(rig.motion.speed<.006,'idle transition fails to settle')
}
assert(maxContact<.07,'stance sole misses floor '+maxContact)
assert(maxHeadRoll<.07,'head roll exaggerated '+maxHeadRoll)
assert(maxAngle<1.0,'severe joint snap '+maxAngle)
assert(driftCount>0&&driftSum/driftCount<.012,'stance slides '+driftSum/driftCount)
assert(maxHeight-minHeight>.025,'no measurable weight transfer')
console.log('PASS',frames,'actual compiled pose frames on original field GLB ('+skins+' skinned meshes); max joint step',maxAngle.toFixed(3),'rad; stance contact err',maxContact.toFixed(4),'m; mean stance drift',(driftSum/driftCount*1000).toFixed(2),'mm/frame; hips height range',minHeight.toFixed(3),maxHeight.toFixed(3),'m; max head roll',maxHeadRoll.toFixed(3),'rad')
for(const speed of [.30,.65,1,1.45]){
 const q=api.fieldTravel85(speed,0)
 console.log('speed',q.metres.toFixed(2),'m/s;', (q.cadence*2).toFixed(2),'steps/s; stance duty',q.duty.toFixed(3),'travel',q.travel.toFixed(3))
}
