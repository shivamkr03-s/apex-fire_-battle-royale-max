import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CombatPresentationFx} from './combatPresentationFx';

test('fictional shield scan rises in world space without mutating any solid wall object or position',()=>{
 const fx=new CombatPresentationFx();
 const p=new THREE.Vector3(4,2,7);
 const scene=new THREE.Scene();scene.add(fx.root);
 const wall=new THREE.Group();wall.position.copy(p);wall.rotation.y=Math.PI/2;scene.add(wall);
 const before=wall.matrixWorld.clone(),xyz=p.clone();
 fx.deploy(p,wall.rotation.y,'A');fx.update(.1);
 const lines=fx.root.getObjectByName('presentation-shield-scan') as THREE.LineSegments;
 const attr=lines.geometry.getAttribute('position');
 assert.equal(lines.geometry.drawRange.count,12);
 const y0=attr.getY(0);
 assert.ok(Math.abs(attr.getX(0)-4-.441)<1e-5||Math.abs(attr.getX(0)-4+.441)<1e-5);
 assert.ok(y0>2&&y0<4.3);
 fx.update(.1);
 assert.ok(attr.getY(0)>y0);
 assert.ok(p.equals(xyz));assert.ok(wall.position.equals(p));assert.ok(wall.matrixWorld.equals(before));
 fx.update(.5);assert.equal(lines.geometry.drawRange.count,0);assert.equal(lines.visible,false);
 fx.dispose();assert.equal(fx.root.parent,null);
});

test('modest abstract crimson effect expires, shares fixed buffers and adds no persistent scene mark',()=>{
 const fx=new CombatPresentationFx();
 const root=fx.root;
 const points=root.getObjectByName('presentation-soft-particles') as THREE.Points;
 const pos=points.geometry.getAttribute('position'),alpha=points.geometry.getAttribute('fxAlpha');
 fx.hit({x:1,y:2,z:3});fx.update(.04);
 assert.equal(points.geometry.drawRange.count,4);assert.ok(points.visible);
 assert.ok(alpha.getX(0)>0);const initial=alpha.getX(0);
 for(let i=0;i<4;i++)assert.ok(Math.hypot(pos.getX(i)-1,pos.getY(i)-2,pos.getZ(i)-3)<.3);
 fx.update(.1);assert.ok(alpha.getX(0)<initial);
 fx.update(.3);assert.equal(points.visible,false);assert.equal(points.geometry.drawRange.count,0);
 assert.equal(root.children.length,2);fx.dispose();
});

test('cosmetic drawing budget is bounded, rejects non-finite positions and cleans shared resources exactly once',()=>{
 const fx=new CombatPresentationFx(),p={x:0,y:0,z:0};
 const points=fx.root.getObjectByName('presentation-soft-particles') as THREE.Points;
 const lines=fx.root.getObjectByName('presentation-shield-scan') as THREE.LineSegments;
 fx.deploy({x:NaN,y:0,z:0},0,'B');fx.hit({x:0,y:Infinity,z:0});fx.update(0);
 assert.equal(points.geometry.drawRange.count,0);assert.equal(lines.geometry.drawRange.count,0);
 for(let i=0;i<100;i++){fx.deploy(p,0,'B');fx.hit(p);}
 fx.update(.1);
 assert.equal(points.geometry.drawRange.count,106);assert.equal(lines.geometry.drawRange.count,60);
 for(const g of [points.geometry,lines.geometry]){
  for(const a of Object.values(g.attributes))assert.ok(Array.from(a.array).every(Number.isFinite));
 }
 fx.clear();assert.equal(points.visible,false);assert.equal(lines.visible,false);
 let disposals=0;for(const item of [points.geometry,lines.geometry,points.material,lines.material])if(!Array.isArray(item))item.addEventListener('dispose',()=>disposals++);
 fx.dispose();fx.dispose();assert.equal(disposals,4);
 fx.hit(p);fx.deploy(p,0,'A');fx.update(.1);assert.equal(points.geometry.drawRange.count,0);
});
