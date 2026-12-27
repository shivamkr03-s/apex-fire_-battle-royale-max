import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {CombatEngine,type CombatHudSnapshot} from './three/CombatEngine';
import {observedPractice,practiceSummary,emptyPractice} from './trainingPractice';
import {ControlsHelp,PracticeGuide,practiceInstruction} from '../components/PracticeGuide';
import {rebind} from './controls';
test('actual local training engine observes accepted movement, look, jump and active practice time',()=>{
 let hud!:CombatHudSnapshot;let results=0;
 const game=new CombatEngine(null,{mode:'training',mapId:'emerald_island',playerName:'Test',characterId:'phantom',outfitId:'field_operator',
  primaryWeaponId:'m4a1_draco',evoLevel:1,graphicsPreset:'low',sensitivity:1,sfxVolume:0,onHudUpdate:s=>hud=s,onMatchFinished:()=>results++});
 try{
  assert.deepEqual(hud.trainingPractice,emptyPractice());const initial=hud.trainingPractice!;
  game.setTouchLook(400,0);game.triggerJump();game.setTouchMove(0,-1);game.advanceSimulation(120);game.setTouchMove(0,0);
  assert.ok(hud.trainingPractice!.cameraDegrees>90);assert.equal(hud.trainingPractice!.jumps,1);
  assert.ok(hud.trainingPractice!.walkedMeters>1);assert.ok(hud.trainingPractice!.activeSeconds>=1.9);assert.equal(initial.walkedMeters,0,'snapshot is not a shared mutable object');
  const before=hud.trainingPractice!.cameraDegrees;game['overlay']=true;game.setTouchLook(400,0);game.advanceSimulation(1);assert.equal(hud.trainingPractice!.cameraDegrees,before);
  game['overlay']=false;assert.equal(results,0);
  const guide=practiceSummary(observedPractice(hud.trainingPractice,true,false));
  assert.equal(guide.steps.find(s=>s.id==='look')?.complete,true);assert.equal(guide.steps.find(s=>s.id==='jump')?.complete,true);assert.equal(guide.steps.find(s=>s.id==='map')?.complete,true);assert.equal(guide.steps.find(s=>s.id==='bag')?.complete,false);
 }finally{game.dispose();}
});
test('training guide does not create progress from missing snapshot and clamps observed goals only',()=>{
 const start=practiceSummary(observedPractice(undefined,false,false));assert.equal(start.complete,0);
 const complete=practiceSummary(observedPractice({walkedMeters:25,cameraDegrees:200,jumps:8,activeSeconds:24.6},true,true));
 assert.equal(complete.complete,5);assert.equal(complete.next,undefined);assert.equal(complete.activeSeconds,24);
 assert.equal(complete.steps[0].value,12);assert.equal(complete.steps[1].value,90);
 const markup=renderToStaticMarkup(React.createElement(PracticeGuide,{data:observedPractice(undefined,false,false),touch:true,bindings:{}}));
 assert.match(markup,/Optional local training guide/);assert.match(markup,/Practice 0\/5/);assert.match(markup,/Move the left thumbstick/);
});
test('instructions respect remapped physical control labels and show relevant touch help',()=>{
 const bindings=rebind({},'KeyM','KeyU');
 assert.match(practiceInstruction('map',false,bindings),/U or click/);
 const pc=renderToStaticMarkup(React.createElement(ControlsHelp,{touch:false,bindings}));
 assert.match(pc,/Keyboard controls/);assert.match(pc,/U \/ Tab/);
 const touch=renderToStaticMarkup(React.createElement(ControlsHelp,{touch:true,bindings}));
 assert.match(touch,/Touch controls/);assert.match(touch,/Left thumbstick/);assert.doesNotMatch(touch,/Esc or P/);
});
