import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildFluxWallVisual} from './fluxWallVisual';
test('original fictional shield has distinct team materials, three meshes and fits existing visual bounds',()=>{
 for(const team of ['A','B'] as const){const w=buildFluxWallVisual(team);assert.equal(w.children.length,3);const b=new THREE.Box3().setFromObject(w);assert.ok(b.min.x>=-1.86&&b.max.x<=1.86);assert.ok(b.min.y>=0&&b.max.y<=2.3);assert.ok(b.min.z>=-.43&&b.max.z<=.43);let n=0;w.traverse(o=>{if(o instanceof THREE.Mesh){assert.ok(Array.from(o.geometry.attributes.position.array).every(Number.isFinite));n+=o.geometry.attributes.position.count/3;assert.ok(!(o.material as THREE.MeshPhysicalMaterial).transmission);}});assert.ok(n<9000);}
 const a=buildFluxWallVisual('A').getObjectByName('flux-seams') as THREE.Mesh,b=buildFluxWallVisual('B').getObjectByName('flux-seams') as THREE.Mesh;
 assert.notEqual((a.material as THREE.MeshStandardMaterial).color.getHex(),(b.material as THREE.MeshStandardMaterial).color.getHex());
});
