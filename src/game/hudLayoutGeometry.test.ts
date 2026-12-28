import test from 'node:test';
import assert from 'node:assert/strict';
import type {Rect} from './touchInput';
import type {HudControlKey,HudLayoutConfig} from './types';
import {HUD_CONTROLS,cloneHudLayout,hudStyleTemplate,exportHudLayout,importHudLayout} from './hudLayoutPresets';
import {defaultSettings} from './settings';
import {nearestHudPosition,projectHudLayout,hudRectsOverlap,snapHudOffset,scaleHudRect,type HudMeasurement} from './hudLayoutGeometry';
const rect=(left:number,top:number,right:number,bottom:number):Rect=>({left,top,right,bottom});
const box=rect(50,50,90,90);
const movement:HudMeasurement={key:'joystick',rect:box,applied:{dx:0,dy:0}};
const moved=(r:Rect,dx:number,dy:number)=>rect(r.left+dx,r.top+dy,r.right+dx,r.bottom+dy);

test('safe drag is nearest unobstructed position, clamps to the viewport and respects fixed controls',()=>{
 const outer=rect(0,0,320,220),blocker=rect(100,45,145,96);
 const desired={dx:58,dy:0};
 const fit=nearestHudPosition(outer,movement,desired,[blocker])!;
 assert.ok(fit);
 assert.equal(hudRectsOverlap(moved(box,fit.dx,fit.dy),blocker),false);
 assert.deepEqual(fit,{dx:98,dy:0}); // right edge is the closest free opening
 assert.deepEqual(nearestHudPosition(outer,movement,{dx:999,dy:-999},[]),{dx:226,dy:-46});
 assert.deepEqual(nearestHudPosition(outer,movement,{dx:0,dy:0},[]),{dx:0,dy:0});
 assert.equal(nearestHudPosition(rect(0,0,44,44),movement,desired,[]),null);
 assert.equal(nearestHudPosition(outer,movement,desired,[rect(0,0,320,220)]),null);
});
test('position reconstruction is invariant to rendered translation, snapping is opt-in and size preserves center',()=>{
 const outer=rect(0,0,360,300),desired={dx:40,dy:25},blocker=rect(115,70,180,122);
 assert.deepEqual(nearestHudPosition(outer,movement,desired,[blocker]),nearestHudPosition(outer,{...movement,rect:moved(box,25,8),applied:{dx:25,dy:8}},desired,[blocker]));
 assert.deepEqual(snapHudOffset({dx:27,dy:-13},true),{dx:24,dy:-16});
 assert.deepEqual(snapHudOffset({dx:27,dy:-13},false),{dx:27,dy:-13});
 assert.deepEqual(scaleHudRect(box,1.25),rect(45,45,95,95));
});
test('crowded imported layout fits around protected pause controls without changing the underlying save',()=>{
 const outer=rect(0,0,320,220),base=defaultSettings().hudLayout,layout=cloneHudLayout(base);
 const keys=['joystick','fire','scope','jump','crouch','reload','run'] as const;
 const measures=keys.map(key=>({key,rect:box,applied:{dx:0,dy:0}})),protectedBox=rect(4,4,40,40);
 const before=JSON.stringify(layout);
 const {offsets,unresolved}=projectHudLayout(outer,measures,layout,[protectedBox]);
 assert.deepEqual(unresolved,[]);
 assert.equal(JSON.stringify(layout),before);
 const boxes=keys.map(key=>moved(box,offsets[key]!.dx,offsets[key]!.dy));
 for(const [i,b] of boxes.entries()){
  assert.ok(b.left>=4&&b.right<=316&&b.top>=4&&b.bottom<=216);
  assert.ok(!hudRectsOverlap(b,protectedBox));for(const other of boxes.slice(i+1))assert.ok(!hudRectsOverlap(b,other));
 }
 const projectedMeasurements=keys.map((key,i)=>({key,rect:boxes[i],applied:offsets[key]!}));
 assert.deepEqual(projectHudLayout(outer,projectedMeasurements,layout,[protectedBox]).offsets,offsets);
});
test('projection reports impossible overlaps and keeps raw saved values for use on a wider viewport',()=>{
 const layout=cloneHudLayout(defaultSettings().hudLayout);
 layout.fire={dx:110,dy:20,scale:1.45,opacity:.7};
 const item:HudMeasurement={key:'fire',rect:moved(box,110,20),applied:{dx:110,dy:20}};
 assert.deepEqual(projectHudLayout(rect(0,0,45,45),[item],layout,[]).unresolved,['fire']);
 assert.equal(layout.fire.dx,110);assert.equal(layout.fire.scale,1.45);assert.equal(layout.fire.opacity,.7);
 const wide=projectHudLayout(rect(0,0,600,320),[item],layout,[]);
 assert.deepEqual(wide.offsets.fire,{dx:110,dy:20});assert.deepEqual(wide.unresolved,[]);
});
test('built-in visual templates use complete version-4 schema and never mutate user slots',()=>{
 const original=defaultSettings().hudLayout,prior=JSON.stringify(original);
 for(const style of ['standard','large','minimal'] as const){
  const template=hudStyleTemplate(style,original);
  assert.notEqual(template,original);assert.equal(Object.keys(template).length,15);
  for(const key of HUD_CONTROLS)assert.notEqual(template[key],original[key]);
  assert.deepEqual(importHudLayout(exportHudLayout(template)),template);
 }
 assert.equal(hudStyleTemplate('large',original).fire.scale,1.25);assert.equal(hudStyleTemplate('large',original).fire.opacity,1);
 assert.equal(hudStyleTemplate('minimal',original).fire.opacity,.65);assert.equal(JSON.stringify(original),prior);
});

test('all fifteen field controls and fixed toolbar remain separated in landscape and portrait fixtures',()=>{
 // The fixture mirrors the responsive mobile controls' dimensions and typical
 // bounding boxes; the production UI measures its actual DOM on the device.
 const layout=hudStyleTemplate('large',defaultSettings().hudLayout);
 const landscape:Record<HudControlKey,Rect>={
  map:rect(8,8,76,76),joystick:rect(12,241,96,325),run:rect(12,191,56,235),
  fire:rect(780,271,834,325),scope:rect(728,224,772,268),jump:rect(788,224,832,268),
  reload:rect(728,281,772,325),crouch:rect(678,281,722,325),
  bag:rect(7,350,42,385),barrier:rect(46,350,81,385),medkit:rect(85,350,120,385),bandage:rect(124,350,159,385),skill:rect(163,350,200,385),
  slots:rect(562,345,837,385),vitals:rect(310,341,534,385)
 };
 const portrait:Record<HudControlKey,Rect>={
  map:rect(8,8,88,88),joystick:rect(10,624,98,712),run:rect(10,568,58,616),
  fire:rect(327,658,381,712),scope:rect(272,605,320,653),jump:rect(332,605,380,653),
  reload:rect(272,664,320,712),crouch:rect(218,664,266,712),
  bag:rect(8,805,78,839),barrier:rect(82,805,152,839),medkit:rect(156,805,226,839),bandage:rect(230,805,301,839),skill:rect(305,805,382,839),
  slots:rect(8,762,382,799),vitals:rect(8,716,382,756)
 };
 for(const [size,base] of [[rect(0,0,844,390),landscape],[rect(0,0,390,844),portrait]] as const){
  const fixed=[rect(size.right-112,9,size.right-8,45)];
  const measured=HUD_CONTROLS.map(key=>({key,rect:scaleHudRect(base[key],layout[key].scale),applied:{dx:0,dy:0}}));
  const fit=projectHudLayout(size,measured,layout,fixed);
  assert.deepEqual(fit.unresolved,[]);
  const positions=measured.map(m=>moved(m.rect,fit.offsets[m.key]!.dx,fit.offsets[m.key]!.dy));
  for(const [i,pos] of positions.entries()){
   assert.ok(pos.left>=4&&pos.top>=4&&pos.right<=size.right-4&&pos.bottom<=size.bottom-4);
   assert.ok(!hudRectsOverlap(pos,fixed[0]));
   for(const other of positions.slice(i+1))assert.ok(!hudRectsOverlap(pos,other));
  }
 }
});
