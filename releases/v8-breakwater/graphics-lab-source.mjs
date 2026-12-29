import * as THREE from 'three/webgpu'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
const metrics=document.getElementById('metrics')
const clip=document.getElementById('clip')
const stage=document.getElementById('stage')
let renderer,scene,camera,controls,mixer,action,model
const frames=[]
let last=0,stamp=0,dead=false
const forced=new URLSearchParams(location.search).get('backend')==='webgl'
function resize(){
 if(!renderer)return
 renderer.setSize(innerWidth,innerHeight)
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
}
async function boot(){
 renderer=new THREE.WebGPURenderer({antialias:true,forceWebGL:forced,powerPreference:'high-performance'})
 await renderer.init()
 if(dead)return
 document.body.dataset.backend=renderer.backend.isWebGPUBackend?'webgpu':'webgl2'
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05
 renderer.shadowMap.enabled=true
 stage.append(renderer.domElement)
 scene=new THREE.Scene();scene.background=new THREE.Color(0x121e2a)
 scene.fog=new THREE.FogExp2(0x121e2a,.035)
 camera=new THREE.PerspectiveCamera(38,1,.1,200);camera.position.set(3,1.85,4.5)
 controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,1.05,0);controls.enableDamping=true;controls.minDistance=2;controls.maxDistance=9;controls.maxPolarAngle=Math.PI*.50
 const floor=new THREE.Mesh(new THREE.CircleGeometry(11,64),new THREE.MeshStandardMaterial({color:0x35434c,roughness:.66,metalness:.23}));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor)
 const pedestal=new THREE.Mesh(new THREE.CylinderGeometry(1.15,1.26,.16,64),new THREE.MeshStandardMaterial({color:0x1f3039,metalness:.7,roughness:.24}));pedestal.position.y=.08;pedestal.receiveShadow=true;scene.add(pedestal)
 const ring=new THREE.Mesh(new THREE.TorusGeometry(1.19,.012,8,80), new THREE.MeshStandardMaterial({color:0x8bc5c5,emissive:0x2a605f,emissiveIntensity:1.6}));ring.rotation.x=-Math.PI/2;ring.position.y=.162;scene.add(ring)
 const hemi=new THREE.HemisphereLight(0xc7e6ff,0x6a5041,1.5);scene.add(hemi)
 const key=new THREE.DirectionalLight(0xffe2ca,2.5);key.position.set(2.3,4,3.5);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-3;key.shadow.camera.right=3;key.shadow.camera.top=3;key.shadow.camera.bottom=-3;key.shadow.bias=-.0003;scene.add(key)
 const rim=new THREE.DirectionalLight(0x70c4ff,2);rim.position.set(-2,2,-3);scene.add(rim)
 document.getElementById('exposure').addEventListener('input',e=>key.intensity=Number(e.target.value))
 const loader=new GLTFLoader()
 const hdr=new HDRLoader().loadAsync('/web-assets/outdoor-sky-7fbcb159ce96f424.hdr').then(t=>{if(dead){t.dispose();return}t.mapping=THREE.EquirectangularReflectionMapping;scene.environment=t;scene.environmentIntensity=.75;document.body.dataset.hdr='loaded'}).catch(()=>{document.body.dataset.hdr='fallback'})
 const asset=await loader.loadAsync('/web-assets/phantom-studio-07c3fe85b3ed8e65.glb')
 if(dead)return
 model=asset.scene
 const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3())
 const scale=1.88/Math.max(size.y,.001)
 model.scale.multiplyScalar(scale);model.position.set(-center.x*scale,.16-bounds.min.y*scale,-center.z*scale)
 model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}})
 scene.add(model)
 mixer=new THREE.AnimationMixer(model)
 const clips=asset.animations.filter(a=>['idle','stride','sprint','crouch','heal'].includes(a.name))
 for(const c of clips){const opt=document.createElement('option');opt.value=c.name;opt.textContent=c.name;clip.append(opt)}
 clip.firstElementChild?.remove()
 const choose=name=>{const c=clips.find(x=>x.name===name);if(!c)return;const next=mixer.clipAction(c);if(next===action)return;next.reset().fadeIn(.2).play();action?.fadeOut(.2);action=next;document.body.dataset.animation=name}
 clip.addEventListener('change',()=>choose(clip.value));choose(clips[0]?.name)
 document.body.dataset.model='loaded';document.body.dataset.clips=String(clips.length)
 addEventListener('resize',resize);resize()
 renderer.setAnimationLoop(now=>{
  const dt=last?Math.min(.1,(now-last)/1000):0
  if(last&&now-last<500){frames.push(now-last);if(frames.length>120)frames.shift()}
  last=now;mixer?.update(dt);controls.update();renderer.render(scene,camera)
  if(now-stamp>500&&frames.length>3){stamp=now;const sorted=frames.slice().sort((a,b)=>a-b);const median=sorted[Math.floor(sorted.length/2)];metrics.textContent=document.body.dataset.backend.toUpperCase()+' • '+(1000/Math.max(1,median)).toFixed(1)+' median FPS\nRig: '+clips.length+' animation clips\nHDR: '+(document.body.dataset.hdr||'loading');document.body.dataset.fps=(1000/Math.max(1,median)).toFixed(1)}
 })
 await hdr
}
boot().catch(err=>{metrics.textContent='Renderer or asset failed: '+String(err?.message||err).slice(0,160)+'\nTry WebGL2 or return to game.';document.body.dataset.error='true'})
addEventListener('pagehide',()=>{dead=true;renderer?.setAnimationLoop(null);controls?.dispose();mixer?.stopAllAction();renderer?.dispose()},{once:true})
