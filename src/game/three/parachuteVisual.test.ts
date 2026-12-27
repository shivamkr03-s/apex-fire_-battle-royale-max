import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createParachuteVisual,animateParachuteVisual,resetParachuteVisual} from './parachuteVisual';
test('fictional canopy is a closed colored fabric mesh, with low draw count and finite geometry',()=>{
 const root=createParachuteVisual('#fa6c26'),cloth=root.children[0]; assert.equal(cloth.children.length,3);
 const fabric=cloth.children[0] as THREE.Mesh; const g=fabric.geometry;
 assert.ok(g.index!.count/3<1800); assert.equal(g.attributes.position.count,g.attributes.color.count);
 assert.ok(Array.from(g.attributes.normal.array).every(Number.isFinite));
 const b=new THREE.Box3().setFromObject(root);assert.ok(b.max.x-b.min.x>5);assert.ok(b.max.y>3);
});
test('canopy inflates visually and resets independently of simulation',()=>{
 const a=createParachuteVisual(),b=createParachuteVisual(); animateParachuteVisual(a,.016,0,0);assert.ok(a.children[0].scale.x<.4);
 animateParachuteVisual(a,1,1,1);assert.equal(a.children[0].scale.x,1);assert.ok(a.children[0].rotation.z<0); assert.equal(b.userData.inflation,0);
 resetParachuteVisual(a);animateParachuteVisual(a,0,0,0);assert.equal(a.children[0].scale.x,.18);
});
