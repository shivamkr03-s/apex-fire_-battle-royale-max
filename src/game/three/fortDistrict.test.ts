import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {addRoyalFort,royalFortParts} from './fortDistrict';
import {Space,intercept} from '../physics/space';
import type {ObstacleBox} from './worldBuilder';

test('fort keeps its 29 original obstacle extents and open rectangular gateway',()=>{
  const cx=530,cz=-455,z=cz+37,name='Royal Fort';
  const old:ObstacleBox[]=[];
  const wall=(x:number,y:number,w:number,h:number,d:number)=>old.push({id:name,minX:x-w/2,maxX:x+w/2,minY:y,maxY:y+h,minZ:z-d/2,maxZ:z+d/2});
  for(const s of [-1,1]){
    wall(cx+s*17,0,26,8,3);wall(cx+s*29,0,7,13,7);
    for(let j=0;j<12;j++)wall(cx+s*(5+2*j),8,1,1.4,3);
  }
  wall(cx,5,8,5,3);
  assert.deepEqual(royalFortParts(name,cx,cz).map(p=>p.bounds),old);
  const world=new THREE.Group(),obs:ObstacleBox[]=[];
  const district=addRoyalFort(world,obs,name,cx,cz);
  assert.deepEqual(obs,old);assert.equal(obs.length,29);
  assert.equal(world.children.length,1);assert.equal(district.children.length,2);
  const space=new Space(obs),near=space.near(cx,z,20);
  assert.equal(intercept({x:cx,y:1.6,z:z-5},{x:cx,y:1.6,z:z+5},near,.3),1);
  assert.ok(intercept({x:cx,y:6,z:z-5},{x:cx,y:6,z:z+5},near,.3)<1);
  assert.ok(intercept({x:cx+9,y:1.6,z:z-5},{x:cx+9,y:1.6,z:z+5},near,.3)<1);
});

test('original merged masonry detail stays inside existing solids, has finite UVs and low draw budget',()=>{
  const group=new THREE.Group(),obs:ObstacleBox[]=[];
  const district=addRoyalFort(group,obs,'Royal Fort',530,-455);
  const masonry=district.getObjectByName('royal-fort-masonry') as THREE.Mesh;
  assert.ok(masonry instanceof THREE.Mesh);
  const geo=masonry.geometry,positions=geo.attributes.position,uv=geo.attributes.uv;
  assert.ok(positions.count/3>800);assert.ok(positions.count/3<9000);
  assert.ok(geo.attributes.color.count===positions.count);
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
    assert.ok([x,y,z,uv.getX(i),uv.getY(i)].every(Number.isFinite));
    assert.ok(obs.some(o=>x>=o.minX-.001&&x<=o.maxX+.001&&y>=(o.minY??0)-.001&&y<=o.maxY+.001&&z>=o.minZ-.001&&z<=o.maxZ+.001));
    assert.ok(!(Math.abs(x-530)<3.99&&y<4.99&&Math.abs(z+418)<1.49));
  }
  const paving=district.getObjectByName('royal-fort-paving') as THREE.Mesh;
  assert.ok(paving instanceof THREE.Mesh);assert.ok(paving.position.y<.02);
  console.log('fort merged masonry triangles',positions.count/3);
});

test('fort has compact local photograph diffuse, GL normal and roughness maps',()=>{
  let total=0;
  for(const c of ['diff','normal','rough']){
    const b=fs.readFileSync('public/fort-stone-'+c+'.jpg');
    assert.equal(b.readUInt16BE(0),0xffd8);assert.equal(b.readUInt16BE(b.length-2),0xffd9);total+=b.length;
  }
  assert.ok(total<310_000);assert.ok(total>100_000);
});
