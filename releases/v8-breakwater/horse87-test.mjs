import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {island8} from './server/field.mjs';
const three=process.env.THREE_ROOT||'/tmp/apex-emote-three/node_modules/three';
const T=await import(pathToFileURL(path.join(three,'build/three.module.js')));
const {GLTFLoader}=await import(pathToFileURL(path.join(three,'examples/jsm/loaders/GLTFLoader.js')));
const {clone}=await import(pathToFileURL(path.join(three,'examples/jsm/utils/SkeletonUtils.js')));
const bytes=fs.readFileSync('web-assets/quaternius-horse87-00433d6a01df850e.glb');
const array=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
const gltf=await new Promise((resolve,reject)=>new GLTFLoader().parse(array,'',resolve,reject));
assert.equal(bytes.byteLength,388132);assert.equal(gltf.animations.length,3);
assert.deepEqual(gltf.animations.map(a=>a.name).sort(),['Eating','Idle','Walk']);
let triangles=0,bones=0;gltf.scene.traverse(x=>{if(x.isSkinnedMesh){triangles+=(x.geometry.index?.count??x.geometry.getAttribute('position').count)/3;bones=Math.max(bones,x.skeleton.bones.length);}});
assert.equal(triangles,2182);assert.equal(bones,50);
let cleaned=0;
function dispose(root){const entries=new Set();root.traverse(o=>{if(o.isMesh){entries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])entries.add(m);}if(o.isSkinnedMesh)entries.add(o.skeleton);});for(const x of entries){x?.dispose();cleaned++;}}
class StubLoader {setMeshoptDecoder(){return this}async loadAsync(url){assert.match(url,/quaternius-horse87-00433d6a01df850e\.glb$/);return {scene:clone(gltf.scene),animations:gltf.animations};}}
const src=fs.readFileSync('server/fleet-collision9.mjs','utf8').replaceAll('export function ','function ')+'\n'+fs.readFileSync('horse87.js','utf8');
const {horseRoutes87,horsePose87,horseClear87,horseClock87,makeHorseWild87}=new Function('G','xl','U','mv','g8','v8','y5','ck','document',src+'\nreturn {horseRoutes87,horsePose87,horseClear87,horseClock87,makeHorseWild87};')(T.Group,T.Box3,T.Vector3,T.AnimationMixer,clone,StubLoader,{},dispose,{});
const online={group:new T.Group(),obstacles:island8().boxes,arenaRadius:88,groundHeightAt:()=>0};
const routes=horseRoutes87(online,'kestrel_key');assert.equal(routes.length,3);
let safe=0;
for(const route of routes)for(let a=0;a<Math.PI*2;a+=.01){const p=horsePose87(route,online,a);assert.ok(horseClear87(online.obstacles,p.x,p.z,p.y));assert.ok(Math.hypot(p.x,p.z)<online.arenaRadius);assert.ok(Number.isFinite(p.yaw));safe++;}
// Existing original height-field function, no rendering/WebGL dependency.
const bundle=fs.readFileSync(fs.readdirSync('web-assets').filter(f=>f.endsWith('.js')).map(f=>'web-assets/'+f)[0],'utf8');
const terrainPart=bundle.slice(bundle.indexOf('fE=[[`Ashfall City`'),bundle.indexOf('function hE('));
const {mE}=new Function('V','let '+terrainPart+';return {mE};')(T.MathUtils);
for(const [map,large] of [['suryagarh',true],['ember_coast',false],['emerald_island',false]]){
 const w={group:new T.Group(),obstacles:[{minX:35,maxX:44,minZ:55,maxZ:65,minY:0,maxY:7}],arenaRadius:map==='emerald_island'?126:large?1247:982,groundHeightAt:(x,z)=>map==='emerald_island'?0:mE(x,z,large)};
 const rr=horseRoutes87(w,map);assert.ok(rr.length>=2,map);
 for(const route of rr)for(let a=0;a<6.283;a+=.03){const p=horsePose87(route,w,a);assert(horseClear87(w.obstacles,p.x,p.z,p.y));assert(Math.abs(p.y-w.groundHeightAt(p.x,p.z))<1e-9);safe++;}
}
assert.equal(horseRoutes87(online,'duel').length,0);
assert.equal(horseRoutes87({...online,groundHeightAt:(x,z)=>x*10},'kestrel_key').length,0);
const state={route:routes[0],elapsed:3,angle:routes[0].angle};const before=state.angle;
const move=horseClock87(state,online,.05);assert.equal(move.mode,'Walk');assert(state.angle>before);
const blocked={...online,obstacles:[{kind:'ice',minX:move.pose.x-20,maxX:move.pose.x+20,minZ:move.pose.z-20,maxZ:move.pose.z+20,minY:0,maxY:3}]};const a=state.angle;
assert.equal(horseClock87(state,blocked,1000).mode,'Idle');assert.equal(state.angle,a);
const screen={dataset:{}};
const untouched=JSON.stringify(online.obstacles);const wildlife=makeHorseWild87(online,'kestrel_key',true,screen);
await new Promise(resolve=>setImmediate(resolve));
assert.equal(screen.dataset.horseWildlife,'3');assert.equal(online.group.children.length,3);
const horse=online.group.children[0],viewer=horse.position.clone(),start=horse.position.clone();
const head=horse.getObjectByName('Head'),q=head.quaternion.clone();assert(head);
for(let i=0;i<100;i++)wildlife.tick(.05,viewer,'ultra');
assert(horse.visible);assert(horse.position.distanceTo(start)>1.4);assert(Math.abs(head.quaternion.dot(q))<.99999,'Actual animated head motion');
horse.updateMatrixWorld(true);
const height=new T.Box3().setFromObject(horse,true).getSize(new T.Vector3()).y;
assert(height>1.9&&height<2.5,height);
const headWalk=new T.Vector3();head.getWorldPosition(headWalk);
let minHeadY=999;for(let i=0;i<260;i++){wildlife.tick(.05,viewer,'ultra');horse.updateMatrixWorld(true);minHeadY=Math.min(minHeadY,head.getWorldPosition(new T.Vector3()).y);}
assert(minHeadY<headWalk.y-.5,'Eating clip lowers head');
wildlife.tick(.1,viewer,'low');assert.equal(screen.dataset.horseVisible,'1');
wildlife.tick(.1,viewer,'ultra',true);assert.equal(screen.dataset.horseVisible,'0');assert(!horse.visible);
assert.equal(JSON.stringify(online.obstacles),untouched);
wildlife.dispose();assert.equal(online.group.children.length,0);assert(cleaned>0);wildlife.dispose();
// Local contact proxies always match visible LOD horses. Hidden, airborne,
// unavailable-viewer and disposed horses must never leave ghost contacts.
const localWorld={group:new T.Group(),obstacles:[],vehicles:[],arenaRadius:126,groundHeightAt:()=>0};
const localScreen={dataset:{}},localWild=makeHorseWild87(localWorld,'emerald_island',true,localScreen);
await new Promise(resolve=>setImmediate(resolve));
assert(localWorld.group.children.length>=1);
const localViewer=localWorld.group.children[0].position.clone();
localWild.tick(.1,localViewer,'ultra');
assert(localWorld.wildlifeFleet9.length>0);
assert.equal(localWorld.wildlifeFleet9.length,localWorld.group.children.filter(a=>a.visible).length);
localWild.tick(.1,localViewer,'low');
assert.equal(localWorld.wildlifeFleet9.length,1);
localWild.tick(.1,localViewer,'ultra',true);
assert.equal(localWorld.wildlifeFleet9.length,0);
localWild.tick(.1,localViewer,'ultra');
assert(localWorld.wildlifeFleet9.length>0);
localWild.tick(.1,null,'ultra');
assert.equal(localWorld.wildlifeFleet9.length,0);
assert(localWorld.group.children.every(a=>!a.visible));
localWild.tick(.1,localViewer,'ultra');
localWild.dispose();
assert.equal(localWorld.wildlifeFleet9.length,0);
console.log('Horse asset Three loader: 3 real skeletal clips, 50 joints, 2182 triangles, 388132 bytes.');
console.log('Safe route samples:',safe,'; actual mixer gait and eating, LOD/budget/flight hiding, obstacle preservation and cleanup PASS.');
