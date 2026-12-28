import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {Space,intercept,groundAt} from '../physics/space';
import type {ObstacleBox} from './worldBuilder';
import {campusLayout,addCampusDistrict} from './campusDistrict';
const sites=[['Abandoned Hospital',-625,45],['University Campus',-365,715]] as const;

test('civic wing collision boxes, roofs and alleys remain exact',()=>{
  for(const [name,cx,cz] of sites){
    const old:ObstacleBox[]=[];
    for(let i=0;i<4;i++){const x=cx-36+i*22,z=cz+44;old.push({id:name+i,minX:x-7,maxX:x+7,minY:0,maxY:7,minZ:z-5.5,maxZ:z+5.5});}
    assert.deepEqual(campusLayout(name,cx,cz),old);
    const obs:ObstacleBox[]=[];const d=addCampusDistrict(new THREE.Group(),obs,name,cx,cz);
    assert.deepEqual(obs,old);assert.equal(d.userData.wingCount,4);
    const space=new Space(obs).near(cx,cz+44,70);
    assert.equal(intercept({x:cx-25,y:1.1,z:cz+35},{x:cx-25,y:1.1,z:cz+53},space,.28),1);
    assert.ok(intercept({x:cx-36,y:1.1,z:cz+35},{x:cx-36,y:1.1,z:cz+53},space,.28)<1);
    assert.equal(groundAt(cx-36,cz+44,7,space,0),7);
    assert.equal(groundAt(cx-25,cz+44,0,space,0),0);
    const b=new THREE.Box3().setFromObject(d);
    assert.ok(b.min.distanceTo(new THREE.Vector3(cx-43.25,0,cz+38.2))<.31); // old roof overhang vs ground footprint
    assert.ok(b.min.x>=cx-43.25-1e-4&&b.max.x<=cx+37.25+1e-4);
    assert.ok(b.min.z>=cz+38.2-1e-4&&b.max.z<=cz+49.8+1e-4);
    assert.ok(b.min.y>=-.0001&&b.max.y<=7.575+1e-4);
    let meshes=0;d.traverse(o=>{if(o instanceof THREE.Mesh)meshes++;});assert.equal(meshes,3);
  }
});
test('hospital and red-brick school are distinct three-batch architectures',()=>{
  const counts:number[]=[];
  for(const [name,cx,cz] of sites){
    const d=addCampusDistrict(new THREE.Group(),[],name,cx,cz);
    const s=d.getObjectByName('campus-masonry-shell') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
    assert.ok(s.material.vertexColors);assert.equal(s.geometry.index!.count/3,48);
    const relief=d.getObjectByName('campus-architectural-relief')!.children[0] as THREE.InstancedMesh;
    const glass=d.getObjectByName('campus-closed-glazing')!.children[0] as THREE.InstancedMesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
    assert.equal(glass.material.transparent,false);assert.ok(relief.count>100&&relief.count<900);assert.ok(glass.count>100&&glass.count<500);
    counts.push(relief.count);
  }
  assert.ok(counts[1]>counts[0]);
});
test('licensed photo brick is included in portable and split builds, compact',()=>{
  let total=0;for(const s of ['diff','normal','rough']){
    const file='campus-brick-'+s+'.jpg',b=fs.readFileSync('public/'+file);total+=b.length;assert.deepEqual([...b.subarray(0,2)],[255,216]);
    for(const p of ['scripts/portable.mjs','scripts/web-release.mjs'])assert.ok(fs.readFileSync(p,'utf8').includes(file));
  }assert.ok(total<150000);
});
