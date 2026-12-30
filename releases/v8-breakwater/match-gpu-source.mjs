// Optional renderer for the live match scene, not a separate map/demo.
// Same Three revision as the legacy app. The WebGL simulation and input
// canvas remain untouched; every failed GPU render rolls back to WebGL.
import * as T from 'three/webgpu'
import * as N from 'three/tsl'
const {positionLocal,positionWorld,positionView,cameraPosition,materialColor,vec2,vec3,vec4,float,uniform,texture,uv,mix,smoothstep,sin,cos,exp,pow,dot,clamp,fract,asin,atan,normalize,max,min,abs,attribute,instancedBufferAttribute}=N
const BLACK=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1,T.RGBAFormat)
BLACK.needsUpdate=true
function vector3(v){return new T.Vector3(v.x??v.r??0,v.y??v.g??0,v.z??v.b??0)}
function copySurface(source,target){
 for(const key of ['name','side','transparent','opacity','depthTest','depthWrite','alphaTest','vertexColors','fog','toneMapped','map','alphaMap','aoMap','aoMapIntensity','normalMap','bumpMap','bumpScale','roughnessMap','metalnessMap','emissiveMap','emissiveIntensity','lightMap','lightMapIntensity','envMap','envMapIntensity','roughness','metalness','flatShading','blending','blendSrc','blendDst','blendEquation','polygonOffset','polygonOffsetFactor','polygonOffsetUnits','dithering']){
  if(source[key]!==undefined&&key in target)target[key]=source[key]
 }
 for(const key of ['color','emissive','normalScale'])if(source[key]&&target[key]?.copy)target[key].copy(source[key])
 return target
}
export function makeSky(source){
 const u=source.uniforms
 const horizon=uniform(vector3(u.horizon.value)),zenith=uniform(vector3(u.zenith.value)),sun=uniform(vector3(u.sunDirection.value))
 const clock=uniform(0),ready=uniform(0),gain=uniform(1),yaw=uniform(0),weather=uniform(0)
 const ray=normalize(positionWorld.sub(cameraPosition)),h=max(ray.y,0)
 const cloudUV=ray.xz.div(h.add(.055)).mul(1.4).add(vec2(clock.mul(.009),0))
 // Procedural rolling cloud bands. Photo sky blends across horizon exactly
 // where the legacy shader began blending, retaining the original HDR.
 const cloud1=sin(cloudUV.x.mul(3.7).add(cos(cloudUV.y.mul(4.2)))).mul(.25)
 const cloud2=sin(cloudUV.x.mul(9.4).add(cloudUV.y.mul(6.3))).mul(.13)
 const cloud3=cos(cloudUV.x.mul(16.5).sub(cloudUV.y.mul(15))).mul(.07)
 const clouds=smoothstep(.48,.80,cloud1.add(cloud2).add(cloud3).add(.52)).mul(smoothstep(.025,.20,h))
 const sky=mix(horizon,zenith,exp(h.mul(-4)).oneMinus())
 const cloudColor=mix(vec3(.46,.54,.67),vec3(1,.82,.62),clouds)
 const sunAmount=max(dot(ray,sun),0)
 const light=pow(sunAmount,8).mul(.28).add(pow(sunAmount,150).mul(.68)).add(smoothstep(.9995,.9999,sunAmount).mul(2))
 const color=mix(sky,cloudColor,clouds.mul(.86)).add(vec3(1,.67,.34).mul(light))
 const photoUV=vec2(fract(atan(ray.z,ray.x).div(6.2831853).add(.5).add(yaw.div(6.2831853))),asin(clamp(ray.y,-1,1)).div(3.14159265).add(.5))
 const photoTexture=texture(BLACK,photoUV),photo=photoTexture.rgb.mul(gain)
 const filmic=clamp(photo.mul(photo.mul(2.51).add(.03)).div(photo.mul(photo.mul(2.43).add(.59)).add(.14)),0,1)
 const cloudPhoto=mix(filmic,vec3(.61,.67,.71),weather.mul(.12))
 const material=new T.MeshBasicNodeMaterial({side:T.BackSide,depthTest:false,depthWrite:false,fog:false,toneMapped:false})
 material.colorNode=mix(color,cloudPhoto,smoothstep(.025,.19,h).mul(ready))
 function sync(){
  horizon.value.copy(vector3(u.horizon.value));zenith.value.copy(vector3(u.zenith.value));sun.value.copy(vector3(u.sunDirection.value))
  clock.value=u.clock.value
  ready.value=u.photoSky.value?.isTexture?u.photoReady.value:0;photoTexture.value=u.photoSky.value??BLACK
  gain.value=u.photoGain.value;yaw.value=u.skyYaw.value;weather.value=u.weatherCloud.value
 }
 return {material,sync}
}
export function makeGrass(source,wind){
 const material=copySurface(source,new T.MeshBasicNodeMaterial()),phase=uniform(0)
 material.positionNode=positionLocal.add(vec3(sin(positionLocal.x.mul(.75).add(positionLocal.z).add(phase.mul(1.8))).mul(positionLocal.y).mul(.23),0,0))
 return {material,sync:()=>{phase.value=wind?.value??0}}
}
export function makeCloth(source){
 const material=copySurface(source,new T.MeshStandardNodeMaterial())
 if(source.map){
  const thread=uv().mul(920)
  // Preserve original fine weave without fragment derivatives of legacy GLSL.
  const weave=sin(thread.x.mul(3.14)).mul(sin(thread.y.mul(3.14)))
  material.colorNode=materialColor.mul(vec4(vec3(weave.mul(.035).add(.965)),1))
 }
 return {material,sync:()=>copySurface(source,material)}
}
export function makeWet(source){
 const material=copySurface(source,new T.MeshStandardNodeMaterial())
 const p=positionWorld.xz,patch=sin(p.x.mul(1.03).add(cos(p.y.mul(.76)))).mul(.32).add(cos(p.y.mul(1.76).sub(p.x.mul(.93))).mul(.18)).add(.5)
 const wet=smoothstep(.32,.74,patch).mul(smoothstep(.045,.10,abs(positionWorld.y)).oneMinus())
 material.colorNode=materialColor.mul(vec4(mix(vec3(1.15,1.1,1.04),vec3(.45,.54,.64),wet),1))
 material.roughnessNode=mix(.79,.14,wet)
 // Uses the existing HDR environment instead of the WebGL render-target's
 // backend-private texture. Planar reflections remain on the WebGL fallback.
 return {material,sync:()=>copySurface(source,material)}
}
function makeParticles(source){
 const attrs=source.geometry.attributes
 if(!attrs.position||!attrs.fxColor||!attrs.fxAlpha||!attrs.fxSize)throw Error('Unknown particle shader geometry')
 const mat=new T.PointsNodeMaterial({transparent:true,depthWrite:false,depthTest:true,sizeAttenuation:false,alphaTest:.015})
 const pos=new T.InstancedBufferAttribute(attrs.position.array,3).setUsage(T.DynamicDrawUsage)
 const colors=new T.InstancedBufferAttribute(attrs.fxColor.array,3).setUsage(T.DynamicDrawUsage)
 const alpha=new T.InstancedBufferAttribute(attrs.fxAlpha.array,1).setUsage(T.DynamicDrawUsage)
 const size=new T.InstancedBufferAttribute(attrs.fxSize.array,1).setUsage(T.DynamicDrawUsage)
 mat.positionNode=instancedBufferAttribute(pos,'vec3')
 mat.colorNode=vec4(instancedBufferAttribute(colors,'vec3'),1)
 mat.opacityNode=instancedBufferAttribute(alpha,'float').mul(smoothstep(.19,.5,uv().sub(vec2(.5)).length()).oneMinus())
 mat.sizeNode=vec2(clamp(instancedBufferAttribute(size,'float').mul(220).div(max(1,positionView.z.negate())),1.5,11))
 const sprite=new T.Sprite(mat);sprite.name='webgpu-soft-particles';sprite.frustumCulled=false
 sprite.renderOrder=source.renderOrder
 function sync(){
  sprite.count=Math.max(0,Math.min(attrs.position.count,source.geometry.drawRange.count))
  for(const x of [pos,colors,alpha,size])x.needsUpdate=true
  sprite.position.copy(source.position);sprite.quaternion.copy(source.quaternion);sprite.scale.copy(source.scale)
 }
 return {material:mat,sprite,sync}
}
// The WebGPU node light library is keyed by constructor identity. The
// legacy game bundle uses its own minified Three classes even at r187;
// create equivalent native lights for this renderer's transaction.
function makeNativeLight(source){
 if(source.isDirectionalLight)return new T.DirectionalLight()
 if(source.isHemisphereLight)return new T.HemisphereLight()
 if(source.isPointLight)return new T.PointLight()
 if(source.isSpotLight)return new T.SpotLight()
 if(source.isRectAreaLight)return new T.RectAreaLight()
 if(source.isAmbientLight)return new T.AmbientLight()
 if(source.isLightProbe)return new T.LightProbe()
 throw Error('Unsupported WebGPU light '+(source.name||source.type||'unnamed'))
}
function syncNativeLight(source,light,shadowDue){
 light.name='webgpu-native-light:'+source.name
 light.position.copy(source.position);light.quaternion.copy(source.quaternion);light.scale.copy(source.scale);light.up.copy(source.up)
 light.matrix.copy(source.matrix);light.matrixWorld.copy(source.matrixWorld)
 light.matrixAutoUpdate=source.matrixAutoUpdate;light.matrixWorldAutoUpdate=source.matrixWorldAutoUpdate
 light.layers.mask=source.layers.mask;light.renderOrder=source.renderOrder;light.castShadow=source.castShadow
 light.color.copy(source.color);light.intensity=source.intensity
 if(source.groundColor&&light.groundColor)light.groundColor.copy(source.groundColor)
 for(const key of ['distance','decay','angle','penumbra','width','height','map','iesMap'])if(source[key]!==undefined&&key in light)light[key]=source[key]
 if(source.sh&&light.sh)light.sh.copy(source.sh)
 if(source.target&&light.target){
  // Targets may have a different parent or be unparented. Native target
  // remains separate from legacy ownership and uses the source world point.
  source.target.getWorldPosition(light.target.position)
  light.target.updateMatrixWorld(true)
 }
 if(source.shadow&&light.shadow){
  const old=source.shadow,shadow=light.shadow
  shadow.camera.copy(old.camera,false)
  shadow.bias=old.bias;shadow.normalBias=old.normalBias;shadow.radius=old.radius
  shadow.intensity=old.intensity;shadow.blurSamples=old.blurSamples;shadow.mapType=old.mapType
  shadow.mapSize.copy(old.mapSize);shadow.autoUpdate=false;shadow.needsUpdate=!shadow.map||shadowDue
 }
}
// WebGL's Skeleton.computeBoneTexture pads the boneMatrices array to a square
// texture. WebGPU r187's referenceBuffer allocates only bones.length * 64
// bytes, but queue.writeBuffer receives the entire padded array. Use a view of
// the real matrices for the GPU draw, retaining the backing bone texture and
// restoring the original padded array before any legacy draw.
export function exactBoneUniformView(skeleton){
 const matrices=skeleton?.boneMatrices,count=skeleton?.bones?.length*16
 return Number.isInteger(count)&&count>0&&matrices instanceof Float32Array&&matrices.length>count?matrices.subarray(0,count):null
}
// These adapters create one GPU material per source material. They share
// the original geometry and texture objects; only per-draw edits are temporary.
export class MatchMaterials {
 constructor(scene){this.scene=scene;this.cache=new WeakMap;this.particles=new WeakMap;this.lights=new WeakMap;this.owned=new Set;this.lastStats={sky:0,grass:0,cloth:0,wet:0,particles:0,lights:0}}
 material(source,obj){
  if(!source)return null
  const kind=source.isShaderMaterial?(obj.name==='outdoor-sky'?'sky':'unknown'):
   obj.name==='grass-cell'?'grass':obj.parent?.name==='grass'?'grass':
   this.scene.userData.v7Wet?.m===source?'wet':source.userData?.fieldFinish?'cloth':
   source.customProgramCacheKey?.()==='monsoon-7'?'wet':'standard'
  if(kind==='standard')return null
  if(kind==='unknown')throw Error('Unsupported custom shader '+(obj.name||source.name||'unnamed'))
  let record=this.cache.get(source)
  if(!record){
   const wind=obj.parent?.userData?.wind
   record=kind==='sky'?makeSky(source):kind==='grass'?makeGrass(source,wind):kind==='wet'?makeWet(source):makeCloth(source)
   record.kind=kind;this.cache.set(source,record);this.owned.add(record.material)
  }
  this.lastStats[kind]++;record.sync()
  return record
 }
 draw(scene,camera,drawFrame,shadowDue=true){
  const restore=[],add=[],seenSkeletons=new Set()
  this.lastStats={sky:0,grass:0,cloth:0,wet:0,particles:0,lights:0}
  try{
   scene.traverseVisible(obj=>{
    if(obj.isLight&&obj.parent){
     let light=this.lights.get(obj)
     if(!light){light=makeNativeLight(obj);this.lights.set(obj,light);this.owned.add(light)}
     syncNativeLight(obj,light,shadowDue)
     this.lastStats.lights++
     const visible=obj.visible
     obj.visible=false;restore.push(()=>{obj.visible=visible})
     add.push([obj.parent,light])
     return
    }
    if(obj.isSkinnedMesh&&obj.skeleton&&!seenSkeletons.has(obj.skeleton)){
     const skeleton=obj.skeleton,view=exactBoneUniformView(skeleton)
     seenSkeletons.add(skeleton)
     if(view){
      const original=skeleton.boneMatrices
      skeleton.boneMatrices=view
      restore.push(()=>{skeleton.boneMatrices=original})
     }
    }
    if(!obj.material)return
    if(obj.name==='presentation-soft-particles'&&obj.material.isShaderMaterial){
     let rec=this.particles.get(obj)
     if(!rec){rec=makeParticles(obj);this.particles.set(obj,rec);this.owned.add(rec.material)}
     if(obj.visible&&obj.parent){
      rec.sync();this.lastStats.particles++
      const visible=obj.visible;obj.visible=false;restore.push(()=>{obj.visible=visible})
      rec.sprite.visible=rec.sprite.count>0;add.push([obj.parent,rec.sprite])
     }
     return
    }
    const source=obj.material,array=Array.isArray(source)
    const entries=array?source:[source],converted=entries.map(x=>this.material(x,obj))
    if(converted.some(Boolean)){
     obj.material=array?entries.map((x,i)=>converted[i]?.material??x):converted[0].material
     restore.push(()=>{obj.material=source})
    }
    if(obj.name==='outdoor-sky'){
     const p=obj.position.clone(),q=obj.scale.clone()
     obj.position.copy(camera.position);obj.scale.setScalar(Math.max(100,camera.far*.8));obj.updateMatrixWorld(true)
     restore.push(()=>{obj.position.copy(p);obj.scale.copy(q);obj.updateMatrixWorld(true)})
    }
   })
   for(const [parent,sprite] of add){parent.add(sprite);restore.push(()=>parent.remove(sprite))}
   drawFrame()
  }finally{for(let i=restore.length-1;i>=0;i--)restore[i]()}
 }
 dispose(){for(const item of this.owned)item.dispose?.();this.owned.clear()}
}
// WebGPU's queue is asynchronous. Cap outstanding frames rather than
// allowing stale presentations to accumulate while simulation continues.
export function createGpuQueueGate94(queue,limit=2,now=()=>performance.now(),onFailure=()=>{}){
 let pending=0,skipped=0,submitted=0,completed=0,lastQueueMs=0,closed=false
 return {
  reserve(){if(closed)return null;if(pending>=limit){skipped++;return null}
   pending++;let used=false;const start=now()
   return {
    submit(){
     if(used)throw Error('GPU submission token already used');used=true;submitted++
     let work
     try{work=Promise.resolve(queue.onSubmittedWorkDone())}
     catch(e){work=Promise.reject(e)}
     return work.then(()=>{
      pending=Math.max(0,pending-1);completed++;lastQueueMs=Math.max(0,now()-start)
      return true
     },error=>{
      pending=Math.max(0,pending-1)
      if(!closed)onFailure(error?.message??String(error))
      return false
     })
    },
    cancel(){if(!used){used=true;pending=Math.max(0,pending-1)}}
   }
  },
  close(){closed=true},
  snapshot(){return {pending,skipped,submitted,completed,lastQueueMs}}
 }
}
export async function createMatchGpu(scene,camera,canvas,options={}){
 if(!globalThis.navigator?.gpu)throw Error('WebGPU unavailable in this browser')
 let renderer
 try{
  renderer=new T.WebGPURenderer({canvas,antialias:options.quality!=='low',powerPreference:'high-performance'})
  await renderer.init()
  if(!renderer.backend?.isWebGPUBackend)throw Error('Browser selected a non-WebGPU backend')
  renderer.onDeviceLost=()=>options.onFailure?.('WebGPU device lost')
  renderer.onError=err=>options.onFailure?.(err?.message??'WebGPU backend error')
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.02
  renderer.shadowMap.enabled=options.quality!=='low'
  renderer.shadowMap.type=T.PCFShadowMap
  const mats=new MatchMaterials(scene),gpuCamera=camera.clone(),device=renderer.backend.device
  const gate=createGpuQueueGate94(device.queue,2,()=>performance.now(),reason=>options.onFailure?.(reason))
  let width=0,height=0,ratio=0,closed=false,validated=false,validating=false,lastShadow=-Infinity
  const stats=()=>({draws:renderer.info.render.drawCalls??renderer.info.render.calls??0,triangles:renderer.info.render.triangles??0,textures:renderer.info.memory.textures??0,width:canvas.width,height:canvas.height,materials:{...mats.lastStats},adapter:device?.adapterInfo?.description||'WebGPU adapter',queue:gate.snapshot()})
  return {
   renderer,
   render(scene,camera,viewport){
    if(closed)throw Error('WebGPU presentation disposed')
    // No legacy fallback on a busy queue: preserve the last visible GPU
    // canvas and let the next free frame render the newest scene state.
    const token=gate.reserve()
    if(!token)return stats()
    let validatingNow=false,submitted=false,work
    try{
     const w=Math.max(1,viewport.width|0),h=Math.max(1,viewport.height|0),dpr=Math.max(.5,Number(viewport.ratio)||1)
     if(w!==width||h!==height||dpr!==ratio){width=w;height=h;ratio=dpr;renderer.setPixelRatio(ratio);renderer.setSize(width,height,false)}
     gpuCamera.copy(camera,false);gpuCamera.coordinateSystem=T.WebGPUCoordinateSystem;gpuCamera.updateProjectionMatrix();gpuCamera.updateMatrixWorld(true)
     validatingNow=!validated&&!validating
     if(validatingNow){validating=true;device.pushErrorScope('validation')}
     const now=performance.now(),shadowDue=now-lastShadow>=100
     if(shadowDue)lastShadow=now
     mats.draw(scene,gpuCamera,()=>renderer.render(scene,gpuCamera),shadowDue)
     work=token.submit();submitted=true
    }finally{
     if(!submitted)token.cancel()
     if(validatingNow){
      const err=device.popErrorScope()
      // Observe the existing gate promise, not a second GPU fence.
      if(work)Promise.all([err,work]).then(([e,ok])=>{
       if(closed)return
       validating=false
       if(e)options.onFailure?.(e.message||'WebGPU validation failed')
       else if(ok){validated=true;options.onReady?.(stats())}
      }).catch(e=>{if(!closed)options.onFailure?.(e.message||String(e))})
      else Promise.resolve(err).catch(()=>{})
     }
    }
    return stats()
   },
   dispose(){if(closed)return;closed=true;gate.close();mats.dispose();renderer.dispose()}
  }
 }catch(e){renderer?.dispose();throw e}
}
