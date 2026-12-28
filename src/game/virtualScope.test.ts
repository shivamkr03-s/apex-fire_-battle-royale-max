import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {virtualScope,virtualScopeLabel} from './virtualScope';
import {PointerDrag,TouchOwner} from './touchInput';
import {VirtualScopeView,PracticeScopeSelector} from '../components/VirtualScopeView';
import {CombatHUD} from '../components/CombatHUD';
import {CombatEngine,type CombatHudSnapshot} from './three/CombatEngine';
import {defaultSettings} from './settings';
test('fictional visual scope labels and training controls are distinct and non-targeting',()=>{
 assert.equal(virtualScope('assault','scope_2x'),'2x');assert.equal(virtualScope('assault','scope_4x'),'4x');assert.equal(virtualScope('melee','scope_4x'),'open');assert.equal(virtualScopeLabel('4x'),'4×');
 const two=renderToStaticMarkup(React.createElement(VirtualScopeView,{mode:'2x'})),four=renderToStaticMarkup(React.createElement(VirtualScopeView,{mode:'4x'}));
 assert.match(two,/2× virtual game view/);assert.match(four,/4× virtual game view/);assert.match(four,/APEX VIEW/);
 const selector=renderToStaticMarkup(React.createElement(PracticeScopeSelector,{selected:'4x',onSelect:()=>{}}));assert.match(selector,/Equip practice 2× view/);assert.match(selector,/aria-pressed="true" aria-label="Equip practice 4× view"/);
});
test('held virtual control drag consumes only its own finger, fresh deltas after competing look and cancel',()=>{
 const d=new PointerDrag(),hold=new TouchOwner();assert.ok(hold.begin(5));assert.ok(d.begin(5,200,230));
 assert.equal(d.move(7,600,600),null);assert.deepEqual(d.move(5,205,215),{dx:5,dy:-15});
 // The other look finger had priority for this interval. It is consumed, not accumulated.
 assert.deepEqual(d.move(5,225,200),{dx:20,dy:-15});assert.deepEqual(d.move(5,227,201),{dx:2,dy:1});
 d.end(7);assert.deepEqual(d.move(5,230,204),{dx:3,dy:3});
 hold.end(5);d.end(5);assert.equal(d.move(5,900,900),null);
 assert.ok(d.begin(9,10,10));d.reset();assert.equal(d.move(9,11,11),null);
});
test('actual local practice scope selection changes only game equipment; scoped HUD and camera render, and open restores',()=>{
 let hud!:CombatHudSnapshot;const game=new CombatEngine(null,{mode:'training',mapId:'coastal_village',playerName:'Test',characterId:'phantom',outfitId:'field_operator',primaryWeaponId:'m4a1_draco',evoLevel:1,graphicsPreset:'low',sensitivity:1,sfxVolume:0,onHudUpdate:s=>hud=s,onMatchFinished:()=>{}});
 const settings={...defaultSettings(),controlScheme:'touch' as const};
 const view=()=>renderToStaticMarkup(React.createElement(CombatHUD,{hud,engineRef:{current:game},settings,onUpdateSettings:()=>{},defaultHudLayout:settings.hudLayout,isPaused:false,onTogglePause:()=>{},onReturnLobby:()=>{},onPlayAgain:()=>{}}));
 try{
  assert.match(view(),/Practice scope selection/);assert.ok(game.selectPracticeScope('2x'));assert.equal(hud.slots[hud.activeSlot].attachments.scope,'scope_2x');
  game.toggleAim();assert.equal(hud.isAiming,true);const two=game.advanceSimulation(12).camera.fov;assert.match(view(),/2× virtual game view/);
  assert.ok(game.selectPracticeScope('4x'));const four=game.advanceSimulation(12).camera.fov;assert.ok(four<two);assert.match(view(),/4× virtual game view/);
  game.toggleAim();assert.doesNotMatch(view(),/virtual game view/);assert.ok(game.selectPracticeScope('open'));assert.equal(hud.slots[hud.activeSlot].attachments.scope,undefined);
  game.setHudEditing(true);assert.equal(game.selectPracticeScope('4x'),false);game.setHudEditing(false);
  game.switchWeaponSlot(2);game.toggleAim();assert.equal(game.selectPracticeScope('4x'),false);
 }finally{game.dispose();}
});
test('practice scope convenience is unavailable in a non-training session',()=>{
 let hud!:CombatHudSnapshot;const game=new CombatEngine(null,{mode:'cs_ranked',mapId:'coastal_village',playerName:'Test',characterId:'phantom',outfitId:'field_operator',primaryWeaponId:'m4a1_draco',evoLevel:1,graphicsPreset:'low',sensitivity:1,sfxVolume:0,onHudUpdate:s=>hud=s,onMatchFinished:()=>{}});
 try{game.skipBuyPhase();game.advanceSimulation(1);assert.equal(game.selectPracticeScope('4x'),false);assert.equal(hud.slots[hud.activeSlot].attachments.scope,undefined);}finally{game.dispose();}
});
