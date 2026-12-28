import test from 'node:test';import assert from 'node:assert/strict';import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import {TouchOwner,MovementStick,VehiclePadInput,joystickVector,clampTouchAxis,dragBounds,boundedDrag,prefersTouchViewport,subscribeTouchViewport} from './touchInput';
import {CombatHUD} from '../components/CombatHUD';import {CombatEngine,type CombatHudSnapshot} from './three/CombatEngine';import type {HudLayoutConfig,SettingsState} from './types';import {cloneHudLayout,HUD_CONTROLS} from './hudLayoutPresets';

test('movement, camera and hold buttons own separate pointers and release only their own finger',()=>{
 const joy=new TouchOwner(),look=new TouchOwner(),fire=new TouchOwner();assert.ok(joy.begin(1));assert.ok(look.begin(2));assert.ok(fire.begin(3));assert.equal(joy.begin(4),false);assert.equal(joy.end(2),false);assert.equal(joy.owns(1),true);assert.equal(look.end(2),true);assert.ok(joy.owns(1));fire.reset();assert.equal(fire.owns(3),false);assert.equal(joy.end(1),true);assert.ok(joy.begin(4));
});
test('scaled joystick has dead zone, normalized diagonal travel and finite inputs',()=>{
 assert.deepEqual(joystickVector(0,0,30),{x:0,y:0,visualX:0,visualY:0});assert.equal(joystickVector(1,2,40).x,0);
 const v=joystickVector(100,100,40);assert.ok(Math.abs(Math.hypot(v.x,v.y)-1)<1e-8);assert.ok(Math.abs(Math.hypot(v.visualX,v.visualY)-40)<1e-8);
 assert.equal(joystickVector(0,-30,30).y,-1);assert.equal(joystickVector(NaN,9,40).x,0);assert.equal(clampTouchAxis(Infinity),0);assert.equal(clampTouchAxis(-99),-1);
});
test('drag constraints keep a control inside the mobile HUD without mutating other controls',()=>{
 const limits=dragBounds({left:0,top:0,right:320,bottom:640},{left:240,top:500,right:294,bottom:554},15,5);
 assert.equal(boundedDrag(1000,limits.minX,limits.maxX),37);assert.equal(boundedDrag(-999,limits.minY,limits.maxY),-491);assert.equal(boundedDrag(5,10,-10),0);
});
test('touch viewport responds to resize even without a game tick, honors real touch and unsubscribes',()=>{
 assert.equal(prefersTouchViewport(1280,0,false),false);
 assert.equal(prefersTouchViewport(390,0,false),true);
 assert.equal(prefersTouchViewport(844,0,false),true);
 assert.equal(prefersTouchViewport(1280,2,false),true);
 const target=new EventTarget();let count=0;
 const release=subscribeTouchViewport(()=>count++,target as unknown as Pick<Window,'addEventListener'|'removeEventListener'>);
 target.dispatchEvent(new Event('resize'));target.dispatchEvent(new Event('orientationchange'));assert.equal(count,2);
 release();target.dispatchEvent(new Event('resize'));assert.equal(count,2);
});
test('actual match snapshot in touch HUD shows parachute controls only while airborne and restores actions on ground',()=>{
 let snap!:CombatHudSnapshot;const engine=new CombatEngine(null,{mode:'br_ranked',mapId:'emerald_island',playerName:'Test',characterId:'phantom',outfitId:'field_operator',primaryWeaponId:'m4a1_draco',evoLevel:1,graphicsPreset:'low',sensitivity:1,sfxVolume:0,onHudUpdate:s=>snap=s,onMatchFinished:()=>{}});
 const pos={dx:0,dy:0,scale:1};const layout=Object.fromEntries(HUD_CONTROLS.map(k=>[k,{...pos}])) as HudLayoutConfig;const settings:SettingsState={graphicsPreset:'low',controlScheme:'touch',sensitivity:1,sfxVolume:0,bgmVolume:0,autoFire:false,hudLayout:layout};
 const view=(hud:CombatHudSnapshot)=>renderToStaticMarkup(React.createElement(CombatHUD,{hud,engineRef:{current:engine},settings,onUpdateSettings:()=>{},defaultHudLayout:layout,isPaused:false,onTogglePause:()=>{},onReturnLobby:()=>{},onPlayAgain:()=>{}}));
 try{assert.match(view(snap),/JUMP FROM PLANE/);assert.match(view(snap),/Drop telemetry/);assert.match(view(snap),/TRANSPORT/);assert.match(view(snap),/fx-drop-summary/);assert.doesNotMatch(view(snap),/BOARDING FLIGHT · PRESS/);assert.doesNotMatch(view(snap),/\b0 DMG\b/);engine.triggerJump();engine.advanceSimulation(1);const air=view(snap);assert.match(air,/Movement joystick/);assert.match(air,/OPEN PARACHUTE/);assert.match(air,/22.5 m\/s/);assert.doesNotMatch(air,/FREE-FALL · PRESS/);assert.doesNotMatch(air,/aria-label="Fire"/);engine.deployParachute();engine.advanceSimulation(60*7);assert.equal(snap.phase,'active');const ground=view(snap);assert.match(ground,/data-joystick-mode="fixed"/);assert.match(ground,/hud-stick-visual/);assert.match(ground,/hud-utility/);assert.doesNotMatch(ground,/Drop telemetry/);assert.match(ground,/hud-slots/);assert.match(ground,/aria-label="Fire"/);}finally{engine.dispose();}
});

test('dynamic joystick anchors at the actual touch with zero initial movement and preserves the fixed center',()=>{
 const rect={left:10,right:110,top:100,bottom:200};
 const stick=new MovementStick();
 const fixed=stick.begin(1,80,150,rect,100)!;
 assert.equal(fixed.anchorX,0);assert.ok(fixed.x>0);
 assert.equal(stick.begin(2,30,140,rect,100),null);assert.equal(stick.move(2,55,105),null);
 assert.equal(stick.end(2),false);assert.equal(stick.end(1),true);
 const dynamic=stick.begin(3,80,160,rect,100,{joystickMode:'dynamic'})!;
 assert.deepEqual(dynamic,{x:0,y:0,knobX:0,knobY:0,anchorX:20,anchorY:10});
 const moved=stick.move(3,80,120)!;assert.equal(moved.y,-1);assert.equal(moved.knobY,-32);assert.equal(moved.anchorX,20);
 stick.reset();assert.equal(stick.move(3,80,120),null);assert.equal(stick.end(3),false);
});
test('dynamic joystick preserves scale and guards invalid geometry, reset and independent pointers',()=>{
 const stick=new MovementStick(),rect={left:0,right:150,top:0,bottom:150};
 assert.equal(stick.begin(1,0,0,rect,0),null);
 assert.equal(stick.begin(1,NaN,0,rect,100),null);
 const initial=stick.begin(5,45,60,rect,100,{joystickMode:'dynamic'})!;
 assert.equal(initial.anchorX,-20);assert.equal(initial.anchorY,-10);
 const moved=stick.move(5,93,60)!;assert.equal(moved.x,1);assert.equal(moved.knobX,32);assert.equal(stick.move(5,Infinity,0),null);
 assert.equal(stick.end(5),true);assert.equal(stick.move(5,93,60),null);
});

test('dynamic gesture moves the actual local training character only after deflection and stops on release',()=>{
 let hud!:CombatHudSnapshot;
 const game=new CombatEngine(null,{mode:'training',mapId:'mill_yard',playerName:'Test',characterId:'phantom',outfitId:'field_operator',primaryWeaponId:'m4a1_draco',evoLevel:1,graphicsPreset:'low',sensitivity:1,sfxVolume:0,onHudUpdate:s=>hud=s,onMatchFinished:()=>{}});
 try{
  const stick=new MovementStick(),rect={left:0,right:100,top:0,bottom:100};
  const settings:SettingsState={graphicsPreset:'low',controlScheme:'touch',sensitivity:1,sfxVolume:0,bgmVolume:0,autoFire:false,joystickMode:'dynamic',hudLayout:Object.fromEntries(HUD_CONTROLS.map(k=>[k,{dx:0,dy:0,scale:1}])) as HudLayoutConfig};
  const idle=stick.begin(7,70,75,rect,100,settings)!;game.setTouchMove(idle.x,idle.y);
  const before=hud.trainingPractice!.walkedMeters;game.advanceSimulation(30);
  assert.ok(Math.abs(hud.trainingPractice!.walkedMeters-before)<.01);
  const move=stick.move(7,70,35,settings)!;game.setTouchMove(move.x,move.y);game.advanceSimulation(120);
  assert.ok(hud.trainingPractice!.walkedMeters>before+.5);
  assert.ok(stick.end(7));game.setTouchMove(0,0);game.advanceSimulation(30);
  const stopped=hud.trainingPractice!.walkedMeters;game.advanceSimulation(60);assert.ok(Math.abs(hud.trainingPractice!.walkedMeters-stopped)<.01);
  const markup=renderToStaticMarkup(React.createElement(CombatHUD,{hud,engineRef:{current:game},settings,onUpdateSettings:()=>{},defaultHudLayout:settings.hudLayout,isPaused:true,onTogglePause:()=>{},onReturnLobby:()=>{},onPlayAgain:()=>{}}));
  assert.match(markup,/Adjust touch controls/);assert.match(markup,/Movement joystick position/);assert.doesNotMatch(markup,/data-hud-control="joystick"/);
 }finally{game.dispose();}
});


test('split driving accepts separate steering and throttle fingers and cancels conflicting directions',()=>{
 const pad=new VehiclePadInput();assert.ok(pad.begin(1,'left'));assert.ok(pad.begin(2,'forward'));
 assert.equal(pad.snapshot().x,-1);assert.equal(pad.snapshot().y,-1);
 assert.equal(pad.begin(2,'right'),false);assert.ok(pad.begin(3,'right'));assert.equal(pad.snapshot().x,0);
 assert.ok(pad.end(1));assert.equal(pad.snapshot().x,1);assert.equal(pad.snapshot().y,-1);
 assert.ok(pad.end(2));assert.equal(pad.snapshot().y,0);pad.reset();
 assert.deepEqual(pad.snapshot(),{x:0,y:0,held:new Set()});
});


test('Run toggle uses the original forward locomotion, requires actual movement input, and resets on pause',()=>{
 let hud!:CombatHudSnapshot;
 const game=new CombatEngine(null,{mode:'training',mapId:'mill_yard',playerName:'Test',characterId:'phantom',outfitId:'field_operator',primaryWeaponId:'m4a1_draco',evoLevel:1,graphicsPreset:'low',sensitivity:1,sfxVolume:0,onHudUpdate:s=>hud=s,onMatchFinished:()=>{}});
 try{
  assert.equal(game.setTouchRun(true),true);
  const start=hud.trainingPractice!.walkedMeters;game.advanceSimulation(20);
  assert.ok(Math.abs(hud.trainingPractice!.walkedMeters-start)<.01);
  game.setTouchRun(false);game.setTouchMove(0,-.6);game.advanceSimulation(18);
  const a=game['player'].velocity.length();
  assert.equal(game.setTouchRun(true),true);game.advanceSimulation(18);
  const b=game['player'].velocity.length();assert.ok(b>a*1.15);
  game.setPaused(true);assert.equal(game.setTouchRun(true),false);game.setPaused(false);
  assert.equal(game['touchRun'],false);
  game.setTouchMove(0,0);game.advanceSimulation(45);
  assert.ok(game['player'].velocity.length()<.05);
 }finally{game.dispose();}
});
