import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import * as rules from './rift-rules.mjs'
const root=process.env.APEX_THREE_ROOT
assert(root,'Set APEX_THREE_ROOT to installed Three.js package directory')
const T=await import(pathToFileURL(root+'/build/three.module.js').href)
const {GLTFLoader}=await import(pathToFileURL(root+'/examples/jsm/loaders/GLTFLoader.js').href)
const els=new Map(),events={}
const io={getElementById(id){if(!els.has(id))els.set(id,{handlers:{},style:{},addEventListener(k,f){this.handlers[k]=f},setAttribute(){},querySelector(){return {style:{}}},classList:{toggle(){}},setPointerCapture(){},getBoundingClientRect(){return{left:0,top:0,width:90,height:90}}});return els.get(id)},addEventListener(){},body:{dataset:{}}}
const realScene={T:{...T,TextureLoader:class{load(){return new T.Texture()}}},GLTFLoader:class{},...rules,Math,document:io,matchMedia:()=>({matches:false}),addEventListener(k,f){events[k]=f},performance,console}
const context=vm.createContext(realScene)
const script=fs.readFileSync('monster-rift-source.mjs','utf8').split('\n').filter(line=>!line.startsWith('import ')&&!line.startsWith('boot()')&&!line.startsWith("addEventListener('pagehide'")).join('\n')
vm.runInContext(script,context)
const readInput=()=>vm.runInContext('syncInput();JSON.stringify(input)',context)
events.keydown({key:'w',preventDefault(){}});events.keydown({key:'q',preventDefault(){}})
let mapped=JSON.parse(readInput());assert.equal(mapped.z,-1);assert.equal(mapped.fire,true)
events.keyup({key:'w'});events.keyup({key:'q'});mapped=JSON.parse(readInput());assert.equal(mapped.fire,false);assert.equal(mapped.z,0)
const j=els.get('joy');j.handlers.pointerdown({pointerId:3,clientX:85,clientY:45,preventDefault(){}})
mapped=JSON.parse(readInput());assert(mapped.x>.99&&mapped.z===0)
const fire=els.get('fire');fire.handlers.pointerdown({pointerId:4,preventDefault(){}})
mapped=JSON.parse(readInput());assert(mapped.x>.99&&mapped.fire)
fire.handlers.pointerup({pointerId:4});j.handlers.pointercancel({pointerId:3})
mapped=JSON.parse(readInput());assert.equal(mapped.fire,false);assert.equal(mapped.x,0)
// Regressions captured from the deployed V8.8 input adapter: a quick tap
// between frames vanished, and an unrelated second finger cancelled a hold.
fire.handlers.pointerdown({pointerId:7,preventDefault(){}})
fire.handlers.pointerup({pointerId:7})
fire.handlers.lostpointercapture({pointerId:7})
assert.equal(JSON.parse(readInput()).fire,true,'quick tap must survive until next tick')
assert.equal(JSON.parse(readInput()).fire,false,'tap consumed once')
fire.handlers.pointerdown({pointerId:7,preventDefault(){}})
fire.handlers.pointerdown({pointerId:8,preventDefault(){}})
fire.handlers.pointerup({pointerId:8})
assert.equal(JSON.parse(readInput()).fire,true,'second finger must not cancel original hold')
fire.handlers.pointercancel({pointerId:7})
assert.equal(JSON.parse(readInput()).fire,false)
fire.handlers.pointerdown({pointerId:7,preventDefault(){}})
fire.handlers.pointercancel({pointerId:7})
assert.equal(JSON.parse(readInput()).fire,false,'cancelled unconsumed tap must not cast')
events.keydown({key:'e',preventDefault(){}})
events.keyup({key:'e'})
assert.equal(JSON.parse(readInput()).lightning,true,'quick keyboard tap preserved')
assert.equal(JSON.parse(readInput()).lightning,false)
j.handlers.pointerdown({pointerId:3,clientX:85,clientY:45,preventDefault(){}})
j.handlers.pointerdown({pointerId:6,clientX:5,clientY:45,preventDefault(){}})
j.handlers.pointerup({pointerId:6})
assert.equal(JSON.parse(readInput()).x,1,'second finger cannot steal joystick')
j.handlers.pointerup({pointerId:3})
assert.equal(JSON.parse(readInput()).x,0)
fire.handlers.pointerdown({pointerId:7,preventDefault(){}})
events.blur()
assert.equal(JSON.parse(readInput()).fire,false,'blur clears held and queued inputs')
// Invoke the actual pagehide callback with a browser BFCache fixture.
vm.runInContext(fs.readFileSync('monster-rift-source.mjs','utf8').split('\n').find(line=>line.startsWith("addEventListener('pagehide'")),context)
vm.runInContext("ready=true;state=startRift()",context)
events.pagehide({persisted:true})
assert.equal(vm.runInContext("dead",context),false,'cached page must retain live renderer')
assert.equal(vm.runInContext("paused",context),true,'cached active match must pause')
vm.runInContext("ready=false;paused=false;state=newRift()",context)
const html=fs.readFileSync('monster-rift.html','utf8'),source=fs.readFileSync('monster-rift-source.mjs','utf8');
assert(html.includes('@media(pointer:coarse)')&&html.includes('touch-action:none'))
for(const m of source.matchAll(/['"]\/(web-assets\/[^'"]+)['"]/g))assert(fs.existsSync(m[1]),m[1])
assert(!/https?:\/\//.test(source),'Runtime should not call external hosts')

const result=vm.runInContext(`
 scene=new T.Scene();camera=new T.PerspectiveCamera(47,1,.1,100);camera.position.set(0,10,12);camera.lookAt(0,1,0);environment();
 let counts={environment:0,monsters:0,fx:0,telegraphs:0}
 scene.traverse(o=>{if(o.isMesh)counts.environment++});
 for(const [type,d] of Object.entries(RIFT_TYPES)){
  const e={id:Object.keys(RIFT_TYPES).indexOf(type)+1,type,x:0,z:0,yaw:0,hp:d.hp,maxHp:d.hp,alive:true,wind:.5,recover:0,target:{x:1,z:2},move:1,hit:0,death:0}
  state.enemies=[e];updateMonsters(.3);
  const a=actors.get(e.id);if(!a||!a.tele.visible||!a.root.visible||a.root.children.length===0)throw Error('Monster/telegraph missing '+type)
  for(let i=0;i<8;i++){updateMonsters(i*.17);scene.updateMatrixWorld(true)}
  a.root.traverse(o=>{if(o.isMesh)counts.monsters++});counts.telegraphs++
 }
 for(const e of [
 {id:1,type:'fire',from:{x:0,z:1},x:3,z:4,radius:3},
 {id:2,type:'lightning',chain:[{x:0,z:0},{x:2,z:3},{x:4,z:1}]},
 {id:3,type:'enemy-impact',x:1,z:3,radius:2.5,element:'storm'},
 {id:4,type:'death',x:-1,z:2,element:'ember'},
 {id:5,type:'dodge',x:1,z:1}]){
  state.events=[e];updateFX(.016);counts.fx+=fx.length;for(let i=0;i<7;i++)updateFX(.016);
 }
 scene.updateMatrixWorld(true);
 scene.traverse(o=>{
  if(![o.position.x,o.position.y,o.position.z,o.scale.x,o.scale.y,o.scale.z].every(Number.isFinite))throw Error('Nonfinite transform')
  if(o.isMesh&&o.geometry.attributes.position){const a=o.geometry.attributes.position.array;if(!a.every(Number.isFinite))throw Error('Nonfinite geometry')}
 })
 resetWorld();if(actors.size||fx.length)throw Error('Resource reset incomplete');counts;
`,context)
assert(result.environment>=100);assert(result.monsters>=100);assert.equal(result.telegraphs,5);assert(result.fx>0)
const asset=fs.readFileSync('web-assets/phantom-studio-07c3fe85b3ed8e65.glb')
const glb=await new GLTFLoader().parseAsync(asset.buffer.slice(asset.byteOffset,asset.byteOffset+asset.byteLength),'')
let skinned=0;glb.scene.traverse(o=>{if(o.isSkinnedMesh)skinned++});assert(skinned>0)
const animation=glb.animations.find(x=>x.name==='stride');assert(animation)
const mixer=new T.AnimationMixer(glb.scene);mixer.clipAction(animation).play();const arm=glb.scene.getObjectByName('rightArm');assert(arm?.isBone);const before=arm.quaternion.clone();mixer.update(.45);assert(arm.quaternion.angleTo(before)>0.001)
console.log('PASS desktop + mobile input adapter, same-origin assets; real Three CPU scene fixtures:',result,'actual operator rig posed:',skinned,'skinned meshes;',glb.animations.length,'clips')
