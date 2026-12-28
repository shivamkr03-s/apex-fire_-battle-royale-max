import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {CombatHUD} from '../../components/CombatHUD';
import {defaultSettings} from '../settings';
import {VehiclePadInput} from '../touchInput';
import {CombatEngine,type CombatHudSnapshot,type Combatant} from './CombatEngine';
import type {BuiltWorld} from './worldBuilder';
import {Space} from '../physics/space';
import {resolveCircleObstacleCollision} from '../rules';

test('actual training simulation drives both vehicle types, syncs rider, fuel, wheels and safe exit',()=>{
 let hud!:CombatHudSnapshot;
 const engine=new CombatEngine(null,{mode:'training',mapId:'emerald_island',playerName:'Test',characterId:'phantom',outfitId:'field_operator',primaryWeaponId:'m4a1_draco',evoLevel:1,graphicsPreset:'low',sensitivity:1,sfxVolume:0,onHudUpdate:s=>hud=s,onMatchFinished:()=>{}});
 const internals=engine as unknown as {player:Combatant;world:BuiltWorld;space:Space};
 const settings={...defaultSettings(),controlScheme:'touch' as const,vehicleControlMode:'split' as const};
 const render=()=>renderToStaticMarkup(React.createElement(CombatHUD,{hud,engineRef:{current:engine},settings,onUpdateSettings:()=>{},defaultHudLayout:settings.hudLayout,isPaused:false,onTogglePause:()=>{},onReturnLobby:()=>{},onPlayAgain:()=>{}}));
 try{
  // Arrange the real vehicles in an unobstructed training field; all actions
  // after placement go through the match engine's public input methods.
  for(const [i,v] of internals.world.vehicles.slice(0,2).entries()){
   v.position.set(0,0,90+i*15);v.yaw=-Math.PI/2;v.fuel=100;
   internals.player.position.copy(v.position);
   engine.triggerInteract();engine.advanceSimulation(1);
   assert.equal(hud.inVehicle,true);assert.equal(v.driverId,internals.player.id);
   const split=render();assert.match(split,/Split vehicle controls/);assert.match(split,/Steer left/);assert.match(split,/Accelerate/);
   assert.doesNotMatch(split,/data-hud-control="joystick"/);assert.match(split,/EXIT VEHICLE/);
   const origin=v.position.clone(),wheel=v.wheels[0].rotation.x;
   const pad=new VehiclePadInput();pad.begin(1,'forward');const go=pad.snapshot();engine.setTouchMove(go.x,go.y);engine.advanceSimulation(30);
   assert.ok(v.position.distanceTo(origin)>1);
   assert.ok(hud.vehicleSpeed>0);assert.ok((v.fuel??100)<100);
   assert.notEqual(v.wheels[0].rotation.x,wheel);
   assert.ok(internals.player.position.distanceTo(v.position)<.00001);
   pad.begin(2,'left');const turn=pad.snapshot(),yaw=v.yaw;engine.setTouchMove(turn.x,turn.y);engine.advanceSimulation(10);assert.notEqual(v.yaw,yaw);
   pad.end(2);pad.end(1);const neutral=pad.snapshot();engine.setTouchMove(neutral.x,neutral.y);engine.triggerInteract();engine.advanceSimulation(1);
   assert.equal(hud.inVehicle,false);assert.equal(v.driverId,null);
   const walking=render();assert.match(walking,/data-hud-control="joystick"/);assert.doesNotMatch(walking,/Split vehicle controls/);
   assert.ok(internals.player.position.distanceTo(v.position)>v.radius);
   const p=internals.player.position;const settled=resolveCircleObstacleCollision(p.x,p.z,.48,internals.space.near(p.x,p.z,4),internals.world.arenaRadius-1.5,p.y+.105);
   assert.ok(Math.hypot(settled.x-p.x,settled.z-p.z)<.01);
  }
  const v=internals.world.vehicles[0];v.position.set(0,0,90);v.yaw=0;v.speed=0;v.health=100;
  internals.player.position.copy(v.position);engine.triggerInteract();assert.equal(v.driverId,internals.player.id);
  // Surround the staged vehicle with close solid barriers: manual exit
  // must not teleport through them, and an unusable vehicle must release the player.
  for(const [i,[x,z,w,d]] of [[0,87,10,1],[0,93,10,1],[-3,90,1,10],[3,90,1,10]].entries()){
   const wall={id:'exit-test-'+i,minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,maxY:3};
   internals.world.obstacles.push(wall);internals.space.insert(wall);
  }
  engine.triggerInteract();engine.advanceSimulation(1);
  assert.equal(hud.inVehicle,true);assert.equal(v.driverId,internals.player.id);
  v.health=0;engine.advanceSimulation(1);
  assert.equal(hud.inVehicle,false);assert.equal(v.driverId,null);
 }finally{engine.dispose();}
});
