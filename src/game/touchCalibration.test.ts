import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {defaultSettings,sanitizeSettings} from './settings';
import {calibratedJoystick,calibratedTouchLook,defaultTouchTuning,joystickVector} from './touchInput';
import {TouchCalibration} from '../components/TouchCalibration';
import {CombatEngine,type CombatHudSnapshot} from './three/CombatEngine';

test('old settings preserve original joystick and touch look behavior; calibrated preferences survive storage normalization',()=>{
 const old=sanitizeSettings({sensitivity:1.4});
 assert.equal(old.sensitivity,1.4);
 assert.deepEqual(calibratedJoystick(19,-14,40,old),joystickVector(19,-14,40));
 assert.deepEqual(calibratedTouchLook(7,-19,old),{dx:7,dy:-19});
 const custom=sanitizeSettings({...defaultSettings(),joystickMode:'dynamic',vehicleControlMode:'split',joystickDeadZone:.24,joystickResponse:'precision',touchLookScale:1.6,invertTouchLookY:true});
 const restored=sanitizeSettings(JSON.parse(JSON.stringify(custom)));
 assert.equal(restored.joystickMode,'dynamic');assert.equal(restored.vehicleControlMode,'split');assert.equal(restored.joystickDeadZone,.24);assert.equal(restored.joystickResponse,'precision');assert.equal(restored.touchLookScale,1.6);assert.equal(restored.invertTouchLookY,true);
 const invalid=sanitizeSettings({joystickMode:'invalid',joystickDeadZone:99,touchLookScale:NaN,joystickResponse:'invalid',invertTouchLookY:'yes'});
 assert.equal(invalid.joystickMode,'fixed');assert.equal(invalid.joystickDeadZone,.35);assert.equal(invalid.touchLookScale,1);assert.equal(invalid.joystickResponse,'linear');assert.equal(invalid.invertTouchLookY,false);
 assert.deepEqual(defaultTouchTuning(),{joystickMode:'fixed',vehicleControlMode:'stick',joystickDeadZone:.12,joystickResponse:'linear',touchLookScale:1,invertTouchLookY:false});
});
test('all joystick curves preserve radial zero and maximum, while touch look applies only bounded user preference',()=>{
 assert.equal(calibratedJoystick(20,0,100,{joystickDeadZone:.25}).x,0);
 const precision=calibratedJoystick(50,0,100,{joystickDeadZone:0,joystickResponse:'precision'}).x;
 const normal=calibratedJoystick(50,0,100,{joystickDeadZone:0,joystickResponse:'linear'}).x;
 const quick=calibratedJoystick(50,0,100,{joystickDeadZone:0,joystickResponse:'quick'}).x;
 assert.ok(precision<normal&&normal<quick);
 for(const joystickResponse of ['precision','linear','quick'] as const){const output=calibratedJoystick(100,100,100,{joystickResponse});assert.ok(Math.abs(Math.hypot(output.x,output.y)-1)<1e-8);}
 assert.deepEqual(calibratedTouchLook(20,10,{touchLookScale:1.5,invertTouchLookY:true}),{dx:30,dy:-15});
 assert.deepEqual(calibratedTouchLook(NaN,10,{}),{dx:0,dy:0});
});
test('calibration UI reports the actual shared preview output and offers reset and touch-only controls',()=>{
 const settings={...defaultSettings(),joystickDeadZone:.25,joystickResponse:'precision' as const,touchLookScale:1.5,invertTouchLookY:true};
 const expected=Math.round(calibratedJoystick(50,0,100,settings).x*100);
 const markup=renderToStaticMarkup(React.createElement(TouchCalibration,{settings,onChange:()=>{}}));
 assert.match(markup,/TOUCH CONTROL CALIBRATION/);assert.match(markup,/Joystick dead zone/);assert.match(markup,/Movement joystick position/);assert.match(markup,/Starts at your touch/);assert.match(markup,/Drag to test movement joystick/);assert.match(markup,/Live movement magnitude/);assert.match(markup,/Vehicle touch controls/);
 assert.match(markup,new RegExp('aria-valuenow="'+expected+'"'));assert.match(markup,new RegExp(expected+'% movement output'));
 assert.match(markup,/30 px upward/);assert.match(markup,/Restore touch defaults/);assert.match(markup,/mouse feel is unchanged/);
});
test('actual training engine consumes calibrated local touch look and movement without changing match rules',()=>{
 let hud!:CombatHudSnapshot;let results=0;
 const game=new CombatEngine(null,{mode:'training',mapId:'mill_yard',playerName:'Test',characterId:'phantom',outfitId:'field_operator',
  primaryWeaponId:'m4a1_draco',evoLevel:1,graphicsPreset:'low',sensitivity:1,sfxVolume:0,onHudUpdate:s=>hud=s,onMatchFinished:()=>results++});
 try{
  const before=hud.playerPos.yaw;
  const swipe=calibratedTouchLook(20,10,{touchLookScale:1.5,invertTouchLookY:true});
  game.setTouchLook(swipe.dx,swipe.dy);game.advanceSimulation(1);
  assert.ok(Math.abs(hud.playerPos.yaw-(before-.12))<1e-6);
  assert.ok(game['player'].pitch>0,'inverted vertical swipe passed to existing camera');
  const blocked=calibratedJoystick(0,-15,100,{joystickDeadZone:.25});game.setTouchMove(blocked.x,blocked.y);
  const distance=hud.trainingPractice!.walkedMeters;game.advanceSimulation(30);assert.ok(Math.abs(hud.trainingPractice!.walkedMeters-distance)<.01);
  const full=calibratedJoystick(0,-100,100,{joystickDeadZone:.25,joystickResponse:'precision'});game.setTouchMove(full.x,full.y);
  game.advanceSimulation(120);game.setTouchMove(0,0);
  assert.ok(hud.trainingPractice!.walkedMeters>distance+.5);assert.equal(hud.phase,'active');assert.equal(results,0);
 }finally{game.dispose();}
});
