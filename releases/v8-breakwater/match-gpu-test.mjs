import assert from 'node:assert/strict'
import {createMatchGpuPresentation,renderMatchPresentation,matchPresentationCanvas,matchPresentationInfo} from './match-gpu-adapter.mjs'
import {MatchMaterials} from './web-assets/match-gpu.mjs'
import {createRequire} from 'node:module'
const req=createRequire(import.meta.url)
const THREE=await import(process.env.APEX_THREE??req.resolve('three'))
let count=0
function fixture(){
 const trace={gl:0,gpu:0,disposed:0,created:0,removed:0}
 const parent={appendChild(x){x.parentElement=this;trace.created++}}
 const screen={style:{opacity:'1'},dataset:{gpuAdapter:'original'},parentElement:parent,clientWidth:1600,clientHeight:900}
 const doc={createElement(){return {style:{},dataset:{},setAttribute(){},remove(){trace.removed++}}}}
 const legacy={domElement:screen,shadowMap:{needsUpdate:false},render(scene,camera){trace.gl++;assert.equal(scene,stage.scene);assert.equal(camera,stage.camera)},getSize(x){return x.set(1600,900)},getPixelRatio(){return 1},info:{render:{calls:7,triangles:9},memory:{textures:2}}}
 const stage={renderer:legacy,scene:{},camera:{},config:{graphicsPreset:'high'}}
 let callbacks,failNext=false
 const stats={draws:32,triangles:5500,textures:14,width:1600,height:900,adapter:'verified mock WebGPU'}
 const importer=async()=>({async createMatchGpu(scene,camera,canvas,opts){
  callbacks=opts;assert.equal(scene,stage.scene);assert.equal(camera,stage.camera)
  return {render(s,c,viewport){trace.gpu++;assert.equal(s,scene);assert.equal(c,camera);assert.deepEqual(viewport,{width:1600,height:900,ratio:1});if(failNext)throw new Error('draw failed');return stats},dispose(){trace.disposed++}}
 }})
 return {trace,stage,screen,doc,get callbacks(){return callbacks},setFailNext(){failNext=true},importer,stats}
}
{
 const a=fixture();assert.equal(createMatchGpuPresentation(a.stage,{requested:false,gpuAvailable:true,documentRef:a.doc,importer:a.importer}),null);assert.equal(a.trace.created,0);count++
}
{
 const a=fixture();a.stage.matchGpu=createMatchGpuPresentation(a.stage,{requested:true,gpuAvailable:false,documentRef:a.doc,importer:a.importer});renderMatchPresentation(a.stage);assert.equal(a.trace.gl,1);assert.equal(a.screen.dataset.gpuStatus,'fallback');assert.equal(a.trace.created,0);count++
}
{
 const a=fixture(),stage=a.stage
 stage.matchGpu=createMatchGpuPresentation(stage,{requested:true,gpuAvailable:true,documentRef:a.doc,importer:a.importer})
 renderMatchPresentation(stage);assert.equal(a.trace.gl,1)
 await stage.matchGpu.boot
 assert.equal(a.screen.dataset.gpuStatus,'validating')
 renderMatchPresentation(stage);renderMatchPresentation(stage)
 assert.equal(a.trace.gpu,1);assert.equal(a.trace.gl,3);assert.equal(a.screen.style.opacity,'1')
 a.callbacks.onReady(a.stats);assert.equal(a.screen.dataset.renderBackend,'webgpu');assert.equal(a.screen.style.opacity,'0')
 assert.notEqual(matchPresentationCanvas(stage),a.screen);assert.deepEqual(matchPresentationInfo(stage).render,{calls:32,triangles:5500})
 renderMatchPresentation(stage);assert.equal(a.trace.gpu,2);assert.equal(a.trace.gl,3)
 a.setFailNext();renderMatchPresentation(stage);assert.equal(a.trace.gl,4);assert.equal(a.screen.dataset.renderBackend,'webgl2')
 assert.equal(a.screen.dataset.gpuReason,'draw failed');assert.equal(a.screen.style.opacity,'1');assert.equal(a.screen.dataset.gpuAdapter,'original')
 await Promise.resolve();assert.equal(a.trace.disposed,1);assert.equal(a.trace.removed,1)
 count+=3
}
{
 const a=fixture(),stage=a.stage
 stage.matchGpu=createMatchGpuPresentation(stage,{requested:true,gpuAvailable:true,documentRef:a.doc,importer:a.importer});await stage.matchGpu.boot;renderMatchPresentation(stage)
 a.callbacks.onFailure('adapter lost');a.callbacks.onReady(a.stats)
 assert.equal(a.screen.dataset.gpuStatus,'fallback');assert.equal(a.screen.style.opacity,'1');count++
}
{
 const a=fixture(),stage=a.stage
 stage.matchGpu=createMatchGpuPresentation(stage,{requested:true,gpuAvailable:true,documentRef:a.doc,importer:a.importer});stage.matchGpu.close()
 await stage.matchGpu.boot;assert.equal(a.trace.created,1);assert.equal(a.trace.disposed,1);assert.equal(a.screen.style.opacity,'1');count++
}
{
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1,.1,500);camera.position.set(0,2,4)
 const skyMat=new THREE.ShaderMaterial({uniforms:{clock:{value:0},horizon:{value:new THREE.Color(0x888888)},zenith:{value:new THREE.Color(0x112233)},sunDirection:{value:new THREE.Vector3(1,1,1)},photoSky:{value:null},photoReady:{value:0},photoGain:{value:1},skyYaw:{value:0},weatherCloud:{value:0}}})
 const sky=new THREE.Mesh(new THREE.SphereGeometry(1),skyMat);sky.name='outdoor-sky';scene.add(sky)
 const grass=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({vertexColors:true}));grass.name='grass-cell';scene.add(grass);const gmat=grass.material
 const cloth=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({map:new THREE.Texture()}));cloth.material.userData.fieldFinish=true;scene.add(cloth);const cmat=cloth.material
 const wet=new THREE.Mesh(new THREE.PlaneGeometry(10,10),new THREE.MeshStandardMaterial());wet.material.customProgramCacheKey=()=>'monsoon-7';scene.add(wet);const wmat=wet.material
 const geo=new THREE.BufferGeometry;for(let [name,n] of [['position',3],['fxColor',3],['fxAlpha',1],['fxSize',1]])geo.setAttribute(name,new THREE.BufferAttribute(new Float32Array(n*4),n));geo.setDrawRange(0,4)
 const particles=new THREE.Points(geo,new THREE.ShaderMaterial());particles.name='presentation-soft-particles';scene.add(particles)
 const lightGroup=new THREE.Group();lightGroup.position.set(5,2,9);scene.add(lightGroup)
 const light=new THREE.DirectionalLight(0xffe9bc,2.1);light.name='sun';light.position.set(12,30,-3);light.castShadow=true;light.shadow.mapSize.set(1024,2048);light.shadow.bias=-.0001;light.shadow.normalBias=.02;light.shadow.camera.left=-48;light.shadow.camera.updateProjectionMatrix();lightGroup.add(light)
 const sh=light.shadow
 const targetGroup=new THREE.Group;targetGroup.position.set(-2,4,6);scene.add(targetGroup);targetGroup.add(light.target);light.target.position.set(1,-2,3)
 const hemi=new THREE.HemisphereLight(0x96b4da,0x6b5948,.65);hemi.name='hemisphere';scene.add(hemi)
 const point=new THREE.PointLight(0xffbf66,3.2,10,1.7);point.name='quay';point.position.set(3,7,8);scene.add(point)
 const spot=new THREE.SpotLight(0xeeeeff,4.2,22,.5,.3,1.8);spot.name='spot';scene.add(spot)
 const m=new MatchMaterials(scene)
 function verify(){
  assert.equal(sky.material.isNodeMaterial,true);assert.equal(grass.material.isNodeMaterial,true);assert.equal(cloth.material.isNodeMaterial,true);assert.equal(wet.material.isNodeMaterial,true)
  assert.equal(particles.visible,false);assert.equal(scene.getObjectByName('webgpu-soft-particles').count,4)
  const native=scene.getObjectByName('webgpu-native-light:sun'),skyLight=scene.getObjectByName('webgpu-native-light:hemisphere')
  const light2=scene.getObjectByName('webgpu-native-light:quay'),light3=scene.getObjectByName('webgpu-native-light:spot')
  // Independent Three-module constructors mimic the actual minified legacy classes.
  assert.notEqual(native.constructor,light.constructor);assert.notEqual(skyLight.constructor,hemi.constructor)
  assert.equal(native.isDirectionalLight,true);assert.equal(skyLight.isHemisphereLight,true)
  assert.equal(native.parent,lightGroup);assert.deepEqual(native.position.toArray(),light.position.toArray())
  assert.deepEqual(native.color.toArray(),light.color.toArray());assert.equal(native.intensity,light.intensity);assert.equal(native.castShadow,true)
  assert.deepEqual(native.target.position.toArray(),light.target.getWorldPosition(new THREE.Vector3).toArray())
  assert.notEqual(native.shadow,sh);assert.equal(native.shadow.camera.left,-48);assert.equal(native.shadow.bias,-.0001);assert.deepEqual(native.shadow.mapSize.toArray(),[1024,2048])
  assert.equal(skyLight.intensity,hemi.intensity);assert.deepEqual(skyLight.groundColor.toArray(),hemi.groundColor.toArray())
  assert.equal(light2.distance,10);assert.equal(light2.decay,1.7);assert.equal(light3.angle,.5);assert.equal(light3.penumbra,.3);assert.equal(light3.distance,22)
  assert.equal(light.shadow,sh);for(const old of [light,hemi,point,spot])assert.equal(old.visible,false)
 }
 function restored(){
  assert.equal(sky.material,skyMat);assert.equal(grass.material,gmat);assert.equal(cloth.material,cmat);assert.equal(wet.material,wmat)
  assert.equal(particles.visible,true);assert.equal(scene.getObjectByName('webgpu-soft-particles'),undefined);assert.equal(light.shadow,sh);assert.equal(sky.scale.x,1)
  for(const old of [light,hemi,point,spot]){assert.equal(old.visible,true);assert.equal(scene.getObjectByName('webgpu-native-light:'+old.name),undefined)}
 }
 m.draw(scene,camera,verify);restored();assert.deepEqual(m.lastStats,{sky:1,grass:1,cloth:1,wet:1,particles:1,lights:4})
 assert.throws(()=>m.draw(scene,camera,()=>{verify();throw new Error('render failure')}),/render failure/);restored()
 const unknown=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.ShaderMaterial());scene.add(unknown)
 assert.throws(()=>m.draw(scene,camera,()=>{}),/Unsupported custom shader/);restored();m.dispose()
 count+=3
}
console.log('PASS',count,'WebGPU opt-in, legacy fallback, real scene reference, async activation, dispose race, material/light migration and restoration checks')
