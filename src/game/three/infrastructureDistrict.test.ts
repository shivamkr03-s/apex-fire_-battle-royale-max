import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {Space,intercept} from '../physics/space';
import type {ObstacleBox} from './worldBuilder';
import {addSolarDistrict,buildSolarPanelBatch,solarLayout} from './solarDistrict';
import {addAirstripDistrict} from './airstripDistrict';

const solarSites=[['Solar Power Station',-790,600],['Solar Fields',350,-184]] as const;
const airSites=[['International Airstrip',-262,-860],['Eclipse Airfield',-262,-712]] as const;

test('solar fields retain all exact 33 prior cover rows and open walk-through alleys',()=>{
  for(const [name,cx,cz] of solarSites){
    const old:ObstacleBox[]=[];
    for(let row=0;row<3;row++)for(let k=-5;k<6;k++){
      const x=cx+k*8,z=cz+34+row*6;old.push({id:name,minX:x-3,maxX:x+3,minY:0,maxY:1.14,minZ:z-1.5,maxZ:z+1.5});
    }
    assert.deepEqual(solarLayout(name,cx,cz),old);
    const obs:ObstacleBox[]=[];const d=addSolarDistrict(new THREE.Group(),obs,name,cx,cz);
    assert.deepEqual(obs,old);assert.equal(d.userData.panelTableCount,33);
    const near=new Space(obs).near(cx,cz+40,50);
    assert.equal(intercept({x:cx+4,y:.8,z:cz+31},{x:cx+4,y:.8,z:cz+50},near,.25),1);
    assert.ok(intercept({x:cx,y:.8,z:cz+31},{x:cx,y:.8,z:cz+50},near,.25)<1);
    const base=d.getObjectByName('solar-panel-solid-plinths') as THREE.Mesh;
    assert.ok(base);assert.equal(base.geometry.index!.count/3,396);
    const fallback=d.getObjectByName('solar-panel-fallback')!;assert.equal(fallback.children.length,2);
    assert.equal((fallback.children[0] as THREE.InstancedMesh).count,1320);
    const b=new THREE.Box3().setFromObject(d);
    assert.ok(b.min.distanceTo(new THREE.Vector3(cx-43,0,cz+32.5))<1e-4);
    assert.ok(b.max.distanceTo(new THREE.Vector3(cx+43,1.185,cz+47.5))<1e-4);
  }
});
test('compact CC0 panel asset includes actual table PBR and decodable compressed geometry',async()=>{
  await MeshoptDecoder.ready;
  const b=fs.readFileSync('public/solar-farm-panel.glb');assert.ok(b.length<110000);assert.equal(b.readUInt32LE(8),b.length);
  const n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n).toString()),bin=b.subarray(28+n);
  assert.match(j.asset.copyright,/CC0/);
  const table=j.nodes.find((n:any)=>n.name==='panel_table_mesh');assert.ok(table);
  const primitives=j.meshes[table.mesh].primitives;
  assert.equal(primitives.reduce((sum:number,p:any)=>sum+j.accessors[p.indices].count/3,0),428);
  assert.ok(primitives.some((p:any)=>{const m=j.materials[p.material];return m.name==='pv_module'&&m.normalTexture&&m.pbrMetallicRoughness?.metallicRoughnessTexture;}));
  for(const im of j.images){const v=j.bufferViews[im.bufferView];assert.equal(im.mimeType,'image/png');assert.deepEqual([...bin.subarray(v.byteOffset,v.byteOffset+8)],[137,80,78,71,13,10,26,10]);}
  for(const v of j.bufferViews){const m=v.extensions?.EXT_meshopt_compression;if(!m)continue;const inp=bin.subarray(m.byteOffset,m.byteOffset+m.byteLength),out=new Uint8Array(m.count*m.byteStride);MeshoptDecoder.decodeGltfBuffer(out,m.count,m.byteStride,inp,m.mode,m.filter??'NONE');assert.ok(out.some(x=>x!==0));}
  for(const p of ['scripts/portable.mjs','scripts/web-release.mjs'])assert.ok(fs.readFileSync(p,'utf8').includes('solar-farm-panel.glb'));
});
test('panel batch extracts only intended named subtree, cancels table pitch and fits old top exactly',()=>{
  const template=new THREE.Group(),p=new THREE.Group(),table=new THREE.Group();template.add(p);p.rotation.x=.4;p.add(table);table.name='panel_table_mesh';
  table.scale.setScalar(3);table.position.y=4;
  const geometry=new THREE.BoxGeometry(20,.2,4.2);const panel=new THREE.Mesh(geometry);panel.position.set(2,1,-2);table.add(panel);
  const unwanted=new THREE.Mesh(new THREE.BoxGeometry(100,100,100));template.add(unwanted);
  const targets=solarLayout('test',50,70),batch=buildSolarPanelBatch(template,targets)!;
  assert.equal(batch.children.length,1);const m=batch.children[0] as THREE.InstancedMesh;assert.equal(m.count,33);
  geometry.computeBoundingBox();for(let i=0;i<m.count;i++){
    const matrix=new THREE.Matrix4();m.getMatrixAt(i,matrix);const b=geometry.boundingBox!.clone().applyMatrix4(matrix),o=targets[i];
    assert.ok(b.min.distanceTo(new THREE.Vector3(o.minX,1.14,o.minZ))<1e-4);assert.ok(b.max.distanceTo(new THREE.Vector3(o.maxX,1.185,o.maxZ))<1e-4);
  }
});
test('airfield keeps old open pavement envelope with three bounded visual meshes and photo asphalt reused',()=>{
  for(const [name,cx,cz] of airSites){
    const texture=new THREE.Texture(),mat=new THREE.MeshStandardMaterial({map:texture});
    const d=addAirstripDistrict(new THREE.Group(),name,cx,cz,mat);
    assert.equal(d.children.length,3);
    const asphalt=d.getObjectByName('airstrip-photo-asphalt') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
    assert.equal(asphalt.material.map,texture);
    assert.ok(d.getObjectByName('airstrip-paint'));assert.ok(d.getObjectByName('airstrip-wear'));
    const b=new THREE.Box3().setFromObject(d);
    assert.ok(b.min.distanceTo(new THREE.Vector3(cx-61,.02,cz+45-9.5))<1e-4);
    assert.ok(b.max.distanceTo(new THREE.Vector3(cx+61,.124,cz+45+9.5))<1e-4);
    const paint=d.getObjectByName('airstrip-paint') as THREE.Mesh;
    assert.ok(paint.geometry.index!.count/3<100);
  }
});
