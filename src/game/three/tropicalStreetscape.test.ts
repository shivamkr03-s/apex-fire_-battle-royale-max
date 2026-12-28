import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {streetscapeLayout,buildTropicalStreetscape,buildFernBatch,streetscapePlantBudget} from './tropicalStreetscape';
import {buildCombatWorld} from './worldBuilder';
import type {ProceduralTexturePack} from './materials';

const tex=new THREE.CanvasTexture({} as HTMLCanvasElement);
const pack:ProceduralTexturePack={sandstone:tex,cobble:tex,wood:tex,grass:tex,tarmac:tex,contactShadow:tex,bumpNoise:tex,water:tex,dispose:()=>tex.dispose()};

test('streetscape is deterministic, outside roads and clear of all original solid objects and item locations',()=>{
 const world=buildCombatWorld('emerald_island',pack);
 const positions=[...world.lootSpots.map(s=>s.position),...world.vehicles.map(v=>v.position)];
 const layout=streetscapeLayout(world.obstacles,positions);
 assert.deepEqual(layout,streetscapeLayout(world.obstacles,positions));
 assert.ok(layout.walks.length>50);
 assert.ok(layout.beds.length>=12);
 assert.ok(layout.plants.length>=30);
 for(const p of layout.plants){
  assert.ok(Math.abs(p.x)>9&&Math.abs(p.z)>8);
  assert.ok(p.height<.81&&p.width<=1.33);
  assert.ok(!world.obstacles.some(o=>p.x>o.minX-1.25&&p.x<o.maxX+1.25&&p.z>o.minZ-1.25&&p.z<o.maxZ+1.25));
  assert.ok(!positions.some(o=>Math.hypot(p.x-o.x,p.z-o.z)<2.35));
 }
 const real=world.group.getObjectByName('tropical-pedestrian-streetscape')!;
 assert.deepEqual(real.userData.fernPlacements,layout.plants);assert.equal(real.children.length,3);
 assert.equal(world.obstacles.filter(o=>o.id.includes('streetscape')).length,0);
});

test('real paving and beds are flat three-batch visual surfaces; no road overlaps',()=>{
 const layout=streetscapeLayout([],[]),root=buildTropicalStreetscape(layout,pack);
 assert.equal(root.children.length,3);
 let total=0;
 for(const mesh of root.children as THREE.Mesh[]){
  const p=mesh.geometry.attributes.position,n=mesh.geometry.attributes.normal;
  total+=mesh.geometry.index!.count/3;
  for(let j=0;j<p.count;j++){
   assert.ok(p.getY(j)>=0&&p.getY(j)<.03);
   assert.ok(Math.abs(p.getX(j))>=6.449&&Math.abs(p.getZ(j))>=8);
   assert.ok(n.getY(j)>.99);
  }
 }
 assert.ok(total<1700&&total>500);
});

test('small real GLB fern geometry uses a single bounded instanced batch with matching physical height',()=>{
 const source=new THREE.Group();source.add(new THREE.Mesh(new THREE.BoxGeometry(3,5,2).translate(2,4,1),new THREE.MeshStandardMaterial()));
 const layout=streetscapeLayout([],[]);
 const batch=buildFernBatch(source,layout.plants,streetscapePlantBudget('high',false))!;
 assert.ok(batch instanceof THREE.InstancedMesh);assert.equal(batch.count,36);assert.equal(batch.userData.fernCount,36);
 const bounds=new THREE.Box3().setFromObject(batch);assert.ok(bounds.min.y>=.023&&bounds.max.y<.835);
 assert.ok(bounds.min.x< -9&&bounds.max.x>9);
 assert.equal(streetscapePlantBudget('low',false),0);assert.equal(streetscapePlantBudget('ultra',true),0);
 assert.equal(buildFernBatch(source,layout.plants,0),null);
});
