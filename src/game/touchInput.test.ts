import test from 'node:test';import assert from 'node:assert/strict';import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import {TouchOwner,joystickVector,clampTouchAxis,dragBounds,boundedDrag,prefersTouchViewport,subscribeTouchViewport} from './touchInput';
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
 try{assert.match(view(snap),/JUMP FROM PLANE/);assert.match(view(snap),/Drop telemetry/);assert.match(view(snap),/TRANSPORT/);engine.triggerJump();engine.advanceSimulation(1);const air=view(snap);assert.match(air,/Movement joystick/);assert.match(air,/OPEN PARACHUTE/);assert.match(air,/22.5 m\/s/);assert.doesNotMatch(air,/aria-label="Fire"/);engine.deployParachute();engine.advanceSimulation(60*7);assert.equal(snap.phase,'active');const ground=view(snap);assert.match(ground,/hud-utility/);assert.doesNotMatch(ground,/Drop telemetry/);assert.match(ground,/hud-slots/);assert.match(ground,/aria-label="Fire"/);}finally{engine.dispose();}
});
