import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Space,intercept} from '../physics/space';
import type {ObstacleBox} from './worldBuilder';
import {addFarmDistrict,addOrchardDistrict,farmLayout,orchardLayout} from './farmDistrict';

const farm=[-430,455] as const,orchard=[480,650] as const;
function verticesWithin(mesh:THREE.InstancedMesh,check:(p:THREE.Vector3,i:number)=>boolean){
  const a=mesh.geometry.attributes.position,m=new THREE.Matrix4(),p=new THREE.Vector3();
  for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,m);for(let j=0;j<a.count;j++){
    p.fromBufferAttribute(a,j).applyMatrix4(m);assert.ok(check(p,i),`${mesh.name}: ${p.toArray()} at instance ${i}`);
  }}
}
test('crop patches and fruit orchard keep the exact original row centres and 44 trunk collision boxes',()=>{
  const [cx,cz]=orchard,old:ObstacleBox[]=[];
  for(let j=-5;j<=5;j++)for(let k=0;k<4;k++){
    const x=cx+j*8,z=cz+33+k*6;old.push({id:'Mango Orchard',minX:x-.26,maxX:x+.26,minY:0,maxY:4,minZ:z-.26,maxZ:z+.26});
  }
  assert.deepEqual(orchardLayout('Mango Orchard',cx,cz),old);
  const obs:ObstacleBox[]=[];const d=addOrchardDistrict(new THREE.Group(),obs,'Mango Orchard',cx,cz);
  assert.deepEqual(obs,old);assert.equal(d.userData.orchardTreeCount,44);
  const near=new Space(obs).near(cx,cz+42,50);
  assert.equal(intercept({x:cx+4,y:1.1,z:cz+28},{x:cx+4,y:1.1,z:cz+55},near,.28),1);
  assert.ok(intercept({x:cx,y:1.1,z:cz+28},{x:cx,y:1.1,z:cz+55},near,.28)<1);
  for(const [x,z] of [farm,orchard]){
    const rows=farmLayout(x,z);assert.equal(rows.length,11);assert.equal(rows.flatMap(r=>r.plants).length,44);
    for(const [i,row] of rows.entries()){assert.equal(row.x,x+(i-5)*8);assert.equal(row.z,z+42);assert.deepEqual(row.plants.map(p=>p.z),[z+33,z+39,z+45,z+51]);}
  }
});
test('folded crop leaves stay in old patch envelope, two bounded instance batches',()=>{
  const [x,z]=farm,d=addFarmDistrict(new THREE.Group(),'Green Valley Farms',x,z),cells=farmLayout(x,z).flatMap(r=>r.plants);
  assert.equal(d.userData.cropPatchCount,44);assert.equal(d.userData.cropPlantCount,792);
  const mesh=d.getObjectByName('farm-folded-crop-rosettes') as THREE.InstancedMesh;
  assert.equal(mesh.count,792);assert.equal(mesh.geometry.attributes.position.count/3,40);
  verticesWithin(mesh,(p,i)=>{const o=cells[Math.floor(i/18)];return Math.abs(p.x-o.x)<=3.5&&Math.abs(p.z-o.z)<=1.5&&p.y>=.06&&p.y<=.62;});
  const soil=d.getObjectByName('farm-soil-beds')!.children[0] as THREE.InstancedMesh;assert.equal(soil.count,11);
  let meshes=0;d.traverse(o=>{if(o instanceof THREE.Mesh)meshes++;});assert.equal(meshes,2);
});
test('orchard uses five draw batches; both photographed and fallback crowns retain old silhouette and fruit count',()=>{
  const [x,z]=orchard,centres=farmLayout(x,z).flatMap(r=>r.plants);
  for(const tex of [undefined,new THREE.Texture()]){
    const d=addOrchardDistrict(new THREE.Group(),[],'Mango Orchard',x,z,tex);
    const trunk=d.getObjectByName('orchard-bark-trunks') as THREE.InstancedMesh,branch=d.getObjectByName('orchard-bark-branches') as THREE.InstancedMesh,crown=d.getObjectByName('orchard-leaf-clusters') as THREE.InstancedMesh,fruit=d.getObjectByName('orchard-mango-fruit') as THREE.InstancedMesh;
    assert.equal(trunk.count,44);assert.equal(branch.count,132);assert.equal(crown.count,264);assert.equal(fruit.count,176);
    verticesWithin(trunk,(p,i)=>Math.abs(p.x-centres[i].x)<=.26001&&Math.abs(p.z-centres[i].z)<=.26001&&p.y>=-1e-6&&p.y<=4.00001);
    verticesWithin(crown,(p,i)=>{const c=centres[Math.floor(i/6)];return Math.abs(p.x-c.x)<=2.35001&&Math.abs(p.z-c.z)<=2.30001&&p.y>=2.35-1e-6&&p.y<=5.65+1e-6;});
    verticesWithin(fruit,(p,i)=>{const c=centres[Math.floor(i/4)];return Math.abs(p.x-c.x)<=2.35&&Math.abs(p.z-c.z)<=2.3&&p.y>=2.35&&p.y<=5.65;});
    let meshes=0;d.traverse(o=>{if(o instanceof THREE.Mesh)meshes++;});assert.equal(meshes,5);
  }
});
