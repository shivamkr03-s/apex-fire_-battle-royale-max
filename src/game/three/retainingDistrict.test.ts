import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Space,intercept,groundAt} from '../physics/space';
import type {ObstacleBox} from './worldBuilder';
import {retainingLayout,addRetainingDistrict} from './retainingDistrict';
const sites=[['Mountain Dam',195,858],['Riverside Bridge',680,490],['Desert Quarry',-704,-232],['Blackstone Quarry',-704,-232]] as const;

test('all four retaining environments retain exact old seven solid obstacles and open routes',()=>{
  for(const [name,cx,cz] of sites){
    const old:ObstacleBox[]=[];
    for(let k=-3;k<4;k++){const x=cx+k*7,z=cz+38;old.push({id:name+k,minX:x-2,maxX:x+2,minY:0,maxY:2.8+(k%2===0?2.8:0),minZ:z-4.5,maxZ:z+4.5});}
    assert.deepEqual(retainingLayout(name,cx,cz),old);
    const obs:ObstacleBox[]=[];const group=new THREE.Group(),d=addRetainingDistrict(group,obs,name,cx,cz);
    assert.deepEqual(obs,old);assert.equal(d.userData.retainingBlockCount,7);
    const near=new Space(obs).near(cx,cz+38,30);
    assert.equal(intercept({x:cx+3.5,y:1.2,z:cz+31},{x:cx+3.5,y:1.2,z:cz+45},near,.28),1);
    assert.ok(intercept({x:cx,y:1.2,z:cz+31},{x:cx,y:1.2,z:cz+45},near,.28)<1);
    assert.equal(groundAt(cx,cz+38,5.6,near,0),5.6);assert.equal(groundAt(cx+3.5,cz+38,0,near,0),0);
    const b=new THREE.Box3().setFromObject(d);
    assert.ok(b.min.x>=cx-23-1e-4&&b.max.x<=cx+23+1e-4);
    assert.ok(b.min.z>=cz+33.5-1e-4&&b.max.z<=cz+42.5+1e-4);
    assert.ok(b.min.y>=-1e-4&&b.max.y<=5.6+1e-4&&b.max.y>=5.6-1e-4);
    // Check every actual render vertex against some original solid collider,
    // not merely a district aggregate bounding box. No visual span fills an alley.
    d.traverse(o=>{if(!(o instanceof THREE.Mesh))return;const a=o.geometry.attributes.position,p=new THREE.Vector3(),matrix=new THREE.Matrix4();
      const count=o instanceof THREE.InstancedMesh?o.count:1;
      for(let i=0;i<count;i++){
        if(o instanceof THREE.InstancedMesh)o.getMatrixAt(i,matrix);else matrix.identity();
        for(let j=0;j<a.count;j++){p.fromBufferAttribute(a,j).applyMatrix4(matrix);assert.ok(old.some(b=>p.x>=b.minX-1e-4&&p.x<=b.maxX+1e-4&&p.y>=(b.minY??0)-1e-4&&p.y<=b.maxY+1e-4&&p.z>=b.minZ-1e-4&&p.z<=b.maxZ+1e-4),name+' vertex '+p.toArray());}
      }
    });
  }
});
test('districts provide distinct masonry and service geometry in two to three bounded batches',()=>{
  const totals:number[]=[];
  for(const [name,cx,cz] of sites){
    const concrete=new THREE.MeshStandardMaterial({map:new THREE.Texture()}),asphalt=new THREE.MeshStandardMaterial({map:new THREE.Texture()});
    const d=addRetainingDistrict(new THREE.Group(),[],name,cx,cz,concrete,asphalt);
    const kind=name==='Mountain Dam'?'dam':name==='Riverside Bridge'?'bridge':'quarry';assert.equal(d.userData.infrastructureKind,kind);
    const m=d.getObjectByName(kind==='quarry'?'quarry-chiseled-masonry':'retaining-concrete-piers') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
    assert.ok(m.material.vertexColors);assert.ok(m.geometry.attributes.uv);
    if(kind!=='quarry')assert.equal(m.material.map,concrete.map);
    if(kind==='bridge')assert.equal((d.getObjectByName('bridge-approach-deck') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>).material.map,asphalt.map);
    let meshes=0,tris=0;d.traverse(o=>{if(o instanceof THREE.Mesh){meshes++;tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o instanceof THREE.InstancedMesh?o.count:1);}});
    assert.equal(meshes,kind==='bridge'?3:2);assert.ok(tris<25000);totals.push(tris);
  }
  assert.notEqual(totals[0],totals[1]);assert.notEqual(totals[0],totals[2]);assert.equal(totals[2],totals[3]);
});
