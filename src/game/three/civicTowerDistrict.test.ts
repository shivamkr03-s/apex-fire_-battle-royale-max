import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Space,intercept,groundAt} from '../physics/space';
import type {ObstacleBox} from './worldBuilder';
import {addCivicTowerDistrict,civicTowerLayout} from './civicTowerDistrict';
const sites=[['Old Clock Plaza',-238,142],['Coastal Lighthouse',125,1152]] as const;

test('civic towers preserve all eight exact prior collision boxes and open perimeter',()=>{
  for(const [name,cx,cz] of sites){
    const z=cz+37,old:ObstacleBox[]=[];
    for(let j=0;j<7;j++){
      const w=7-j*.6;
      old.push({id:name,minX:cx-w/2,maxX:cx+w/2,minY:j*3,maxY:j*3+3,minZ:z-w/2,maxZ:z+w/2});
    }
    old.push({id:name,minX:cx-2.5,maxX:cx+2.5,minY:21,maxY:21.5,minZ:z-2.5,maxZ:z+2.5});
    assert.deepEqual(civicTowerLayout(name,cx,cz),old);
    const obs:ObstacleBox[]=[];const group=new THREE.Group(),d=addCivicTowerDistrict(group,obs,name,cx,cz);
    assert.deepEqual(obs,old);assert.equal(d.userData.towerKind,name==='Old Clock Plaza'?'clock':'lighthouse');
    const near=new Space(obs).near(cx,z,20);
    assert.equal(intercept({x:cx+4,y:1.2,z:z-8},{x:cx+4,y:1.2,z:z+8},near,.28),1);
    assert.ok(intercept({x:cx,y:1.2,z:z-8},{x:cx,y:1.2,z:z+8},near,.28)<1);
    assert.equal(groundAt(cx,z,21.5,near,0),21.5);
    const b=new THREE.Box3().setFromObject(d);
    assert.ok(b.min.distanceTo(new THREE.Vector3(cx-3.5,0,z-3.5))<1e-4);
    assert.ok(Math.abs(b.max.x-(cx+3.5))<1e-4&&Math.abs(b.max.z-(z+3.5))<1e-4);
    assert.ok(b.max.y<=24.785+1e-4&&b.max.y>=24.7);
  }
});

test('civic architecture has distinct clock and lighthouse geometry, three bounded merged meshes',()=>{
  const totals:number[]=[];
  for(const [name,x,z] of sites){
    const d=addCivicTowerDistrict(new THREE.Group(),[],name,x,z);
    assert.equal(d.children.length,3);
    assert.ok(d.getObjectByName('civic-stone-shaft'));
    const relief=d.getObjectByName(name==='Old Clock Plaza'?'clock-dial-and-trim':'lighthouse-metal-lantern') as THREE.Mesh;
    assert.ok(relief instanceof THREE.Mesh);
    const glazing=d.getObjectByName('civic-opaque-crown-glazing') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
    assert.equal(glazing.material.transparent,false);
    let triangles=0;d.traverse(o=>{if(o instanceof THREE.Mesh){
      triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
      assert.ok(o.geometry.attributes.normal&&o.geometry.attributes.color);
      assert.ok(Number.isFinite(o.geometry.boundingSphere?.radius));
    }});
    assert.ok(triangles>2000&&triangles<8000);
    totals.push(triangles);
  }
  assert.notEqual(totals[0],totals[1]);
});
