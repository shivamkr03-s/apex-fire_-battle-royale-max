import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Space,intercept} from '../physics/space';
import type {ObstacleBox} from './worldBuilder';
import {addMarketDistrict,marketDistrictLayout} from './marketDistrict';

const sites=[['Coastal Fishing Village',-1080,344],['Riverside Market',240,190],['Central Bus Terminal',260,-185],['Lakeside Resort',-220,938]] as const;
test('market stalls keep all 27 original solid boxes and walk-through alleys',()=>{
  for(const [name,cx,cz] of sites){
    const old:ObstacleBox[]=[];
    const wall=(x:number,y:number,z:number,w:number,h:number,d:number)=>old.push({id:name,minX:x-w/2,maxX:x+w/2,minY:y,maxY:y+h,minZ:z-d/2,maxZ:z+d/2});
    for(let j=-4;j<=4;j++){
      const x=cx+j*7,z=cz+36;
      wall(x,0,z,5,1,1.1);
      for(const s of [-1,1])wall(x+s*2.32,0,z+2,.12,3,.12);
    }
    const parts=marketDistrictLayout(name,cx,cz);
    assert.deepEqual(parts.flatMap(p=>[p.counter,...p.posts]),old);
    const group=new THREE.Group(),obs:ObstacleBox[]=[];
    const district=addMarketDistrict(group,obs,name,cx,cz);
    assert.deepEqual(obs,old);assert.equal(obs.length,27);
    assert.equal(district.userData.stallCount,9);
    const all=new Space(obs).near(cx,cz+36,45);
    assert.equal(intercept({x:cx+3.5,y:.8,z:cz+33},{x:cx+3.5,y:.8,z:cz+40},all,.25),1);
    assert.ok(intercept({x:cx,y:.8,z:cz+33},{x:cx,y:.8,z:cz+40},all,.25)<1);
    assert.equal(intercept({x:cx,y:1.4,z:cz+37},{x:cx,y:1.4,z:cz+40},all,.25),1);
  }
});
test('original folded cloth, plank details and supports use just three batches within original bounds',()=>{
  const colors=new Set<string>();
  for(const [name,cx,cz] of sites){
    const d=addMarketDistrict(new THREE.Group(),[],name,cx,cz);
    const roof=d.getObjectByName('market-woven-awnings') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
    assert.ok(roof.material.map instanceof THREE.DataTexture);
    assert.equal(roof.material.map.image.width,64);assert.equal(roof.material.map.image.height,64);
    assert.equal(roof.geometry.index!.count/3,6480);
    const p=roof.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      assert.ok(p.getX(i)>=cx-30.7-1e-4&&p.getX(i)<=cx+30.7+1e-4);
      assert.ok(p.getY(i)>=2.925&&p.getY(i)<=3.075);
      assert.ok(p.getZ(i)>=cz+34.5-1e-4&&p.getZ(i)<=cz+39.5+1e-4);
    }
    const color=roof.geometry.attributes.color;
    colors.add([color.getX(0),color.getY(0),color.getZ(0)].join(','));
    const counters=d.getObjectByName('market-wood-counters') as THREE.Mesh;
    assert.equal(counters.geometry.index!.count/3,2592);
    const support=d.getObjectByName('market-metal-frames')!.children[0] as THREE.InstancedMesh;
    assert.equal(support.count,72);
    let meshes=0;d.traverse(o=>{if(o instanceof THREE.Mesh)meshes++;});assert.equal(meshes,3);
    assert.ok(roof.geometry.boundingSphere!.radius<35);
  }
  assert.equal(colors.size,4);
});
