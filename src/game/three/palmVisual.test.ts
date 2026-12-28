import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {PalmDetail,palmCrownGeometry,palmTrunkGeometry,palmDetailPolicy,updatePalmDetail} from './palmVisual';
import {buildCombatWorld} from './worldBuilder';
const triangles=(g:THREE.BufferGeometry)=>g.index?g.index.count/3:g.attributes.position.count/3;
test('palm preserves original high geometry and substantially reduces far triangles',()=>{
 const crown=palmCrownGeometry(true),trunk=palmTrunkGeometry(true);
 assert.equal(triangles(crown),2080);
 assert.equal(triangles(trunk),882);
 assert.equal(triangles(palmCrownGeometry(false)),560);
 assert.ok(triangles(palmTrunkGeometry(false))<=220);
 for(const geo of [crown,trunk,palmCrownGeometry(false),palmTrunkGeometry(false)]){
  geo.computeBoundingBox();assert.ok(geo.boundingBox!.min.toArray().every(Number.isFinite));
 }
});
test('all palm transforms survive split near/far batches, near cap and flight transition',()=>{
 const trees=Array.from({length:40},(_,i)=>({x:(i%8)*5-20,y:i%3,z:Math.floor(i/8)*5-10,scale:.8+i*.01}));
 const c=new PalmDetail(trees);
 const original=trees.map(t=>{
  const g=new THREE.Object3D();g.position.set(t.x,t.y,t.z);g.rotation.y=t.x*2.5+t.z;g.scale.setScalar(t.scale);g.updateMatrix();
  return g.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(0,3.26,0));
 });
 const m=new THREE.Matrix4(),read=()=>{
  const matrices:THREE.Matrix4[]=[];
  for(const pair of [...c.low,c.high]){
   assert.equal(pair.trunk.count,pair.crown.count);
   for(let i=0;i<pair.trunk.count;i++){pair.trunk.getMatrixAt(i,m);matrices.push(m.clone());}
  }
  return matrices;
 };
 for(const preset of ['low','medium','high','ultra'] as const){
  c.update(0,0,preset,false,false);
  assert.ok(c.high.trunk.count<=palmDetailPolicy(preset,false,false).budget);
  const mats=read();assert.equal(mats.length,trees.length);
  for(const o of original)assert.equal(mats.filter(m=>m.elements.every((v,i)=>Math.abs(v-o.elements[i])<1e-5)).length,1);
 }
 c.update(0,0,'ultra',true,false);assert.equal(c.high.trunk.count,0);assert.equal(read().length,trees.length);
 assert.ok(c.low.every(p=>!p.trunk.castShadow&&!p.crown.castShadow));
});
test('actual worlds retain all palms and use bounded spatial batches on flight and native ground',()=>{
 const t=new THREE.CanvasTexture({} as HTMLCanvasElement),tex={sandstone:t,cobble:t,wood:t,grass:t,tarmac:t,contactShadow:t,bumpNoise:t,water:t,dispose:()=>{}};
 for(const [map,expected] of [['coastal_village',6],['skydeck_arena',3],['emerald_island',0],['ember_coast',0],['suryagarh',0]] as const){
  const w=buildCombatWorld(map,tex);
  const palms=w.group.getObjectByName('palm-detail-batches')!;assert.ok(palms);
  const count=palms.userData.palmCount;
  if(expected)assert.equal(count,expected);else {assert.ok(count>=35&&count<=67);assert.ok(w.group.userData.boulevardPalmCount>=6&&w.group.userData.boulevardPalmCount<=12);}
  const stats=()=>{let draw=0,tris=0,instances=0;palms.traverse(o=>{if(o instanceof THREE.InstancedMesh&&o.visible){draw++;tris+=o.count*triangles(o.geometry);instances+=o.count;}});return{draw,tris,instances};};
  const aerial=stats();assert.equal(aerial.instances,2*count);
  assert.ok(aerial.tris<(2080+882)*count*.30);
  assert.ok(aerial.draw<=2*count);
  updatePalmDetail(w.group,0,0,'high',false,false);const ground=stats();
  assert.equal(ground.instances,2*count);
  assert.ok(ground.tris<=(2080+882)*count);
  updatePalmDetail(w.group,0,0,'high',true,false);assert.deepEqual(stats(),aerial);
 }
});
test('native daylight palm material corrects pale foliage without changing vertex geometry or LOD',()=>{
 const p=new PalmDetail([{x:0,y:0,z:0,scale:1}]);
 const c=p.high.crown.material as THREE.MeshStandardMaterial,t=p.high.trunk.material as THREE.MeshStandardMaterial;
 assert.equal(c.color.getHex(),0x9bb77a);assert.equal(t.color.getHex(),0xb79b7d);
 assert.equal(c.envMapIntensity,.58);assert.equal(t.envMapIntensity,.65);
 assert.equal(p.low[0].crown.material,c);assert.equal(p.low[0].trunk.material,t);
 assert.ok(c.vertexColors&&t.vertexColors);assert.equal(triangles(p.high.crown.geometry),2080);
});
