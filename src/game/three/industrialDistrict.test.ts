import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import type {ObstacleBox} from './worldBuilder';
import {Space,intercept,groundAt} from '../physics/space';
import {addIndustrialDistrict,createIndustrialSteel,industrialDistrictLayout} from './industrialDistrict';
const sites=[['Atlas Industrial Park',355,306],['Industrial Township',355,306],['Old Textile Mill',-580,-625]] as const;

test('industrial halls preserve all original solid footprints and routes',()=>{
  for(const [name,cx,cz] of sites){
    const old:ObstacleBox[]=[];
    for(let i=0;i<4;i++){
      const x=cx-36+i*22,z=cz+44;
      old.push({id:name+i,minX:x-7,maxX:x+7,minY:0,maxY:7,minZ:z-5.5,maxZ:z+5.5});
    }
    assert.deepEqual(industrialDistrictLayout(name,cx,cz),old);
    const obs:ObstacleBox[]=[];const group=new THREE.Group();const d=addIndustrialDistrict(group,obs,name,cx,cz,createIndustrialSteel());
    assert.deepEqual(obs,old);assert.equal(d.userData.hallCount,4);
    const near=new Space(obs).near(cx,cz+44,70);
    assert.equal(intercept({x:cx-25,y:1.1,z:cz+35},{x:cx-25,y:1.1,z:cz+53},near,.28),1);
    assert.ok(intercept({x:cx-36,y:1.1,z:cz+35},{x:cx-36,y:1.1,z:cz+53},near,.28)<1);
    assert.equal(groundAt(cx-36,cz+44,7,near,0),7);
    assert.equal(groundAt(cx-25,cz+44,0,near,0),0);
    const cladding=d.getObjectByName('industrial-photo-cladding') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
    assert.ok(cladding.material.vertexColors);assert.ok(cladding.geometry.attributes.uv);
    const bounds=new THREE.Box3().setFromObject(d);
    assert.ok(bounds.min.x>=cx-43.25-1e-4&&bounds.max.x<=cx+37.25+1e-4);
    assert.ok(bounds.min.y>=-1e-5&&bounds.max.y<=7.575+1e-4);
    assert.ok(bounds.min.z>=cz+38.2-1e-4&&bounds.max.z<=cz+49.8+1e-4);
    let meshes=0;d.traverse(o=>{if(o instanceof THREE.Mesh)meshes++;});assert.equal(meshes,3);
    assert.equal(d.getObjectByName('industrial-frames-and-shutters')!.children.length,1);
  }
});
test('photo-pbr maps are compact JPEG assets included by both release packers',()=>{
  let total=0;
  for(const suffix of ['diff','normal','rough']){
    const asset='industrial-steel-'+suffix+'.jpg',b=fs.readFileSync('public/'+asset);total+=b.length;
    assert.deepEqual([...b.subarray(0,2)],[255,216]);
    for(const packer of ['scripts/portable.mjs','scripts/web-release.mjs'])assert.ok(fs.readFileSync(packer,'utf8').includes(asset));
  }
  assert.ok(total<350000);
});
