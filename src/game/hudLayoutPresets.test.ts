import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {defaultSettings,sanitizeSettings} from './settings';
import {applyHudLayout,cloneHudLayout,exportHudLayout,importHudLayout,normalizeHudSlots,saveHudSlot,HUD_CONTROLS,nudgeHudControl,hudControlOpacity} from './hudLayoutPresets';
import {CombatHUD} from '../components/CombatHUD';
import {CombatEngine,type CombatHudSnapshot} from './three/CombatEngine';

test('legacy active HUD migrates into HUD 1 and three slots independently survive persistence',()=>{
 const initial=defaultSettings(),custom=cloneHudLayout(initial.hudLayout);
 custom.fire={dx:-27,dy:12,scale:1.2};
 const migrated=sanitizeSettings({...initial,hudLayout:custom});
 assert.deepEqual(migrated.hudLayoutSlots,[custom,null,null]);
 const second=cloneHudLayout(custom);second.fire.dx=-38;
 const saved=saveHudSlot({...migrated,hudLayout:second},1);
 const third=cloneHudLayout(second);third.fire.dx=-49;
 const persisted=sanitizeSettings(JSON.parse(JSON.stringify(saveHudSlot({...saved,hudLayout:third},2))));
 assert.equal(persisted.hudLayoutSlots?.[0]?.fire.dx,-27);
 assert.equal(persisted.hudLayoutSlots?.[1]?.fire.dx,-38);
 assert.equal(persisted.hudLayoutSlots?.[2]?.fire.dx,-49);
 const active=applyHudLayout(persisted,persisted.hudLayoutSlots![1]!);
 assert.equal(active.hudLayout.fire.dx,-38);
 active.hudLayout.fire.dx=-50;
 assert.equal(active.hudLayoutSlots?.[1]?.fire.dx,-38);
 assert.equal(persisted.hudLayout.fire.dx,-49);
 assert.equal(active.masterVolume,persisted.masterVolume);
 assert.equal(active.sensitivity,persisted.sensitivity);
});

test('versioned transfer roundtrip is exact and invalid input never mutates live or saved settings',()=>{
 const active=defaultSettings(),copy=cloneHudLayout(active.hudLayout);copy.joystick={dx:37,dy:-18,scale:1.15};
 assert.deepEqual(importHudLayout(exportHudLayout(copy)),copy);
 assert.equal(importHudLayout('not JSON'),null);
 assert.equal(importHudLayout(JSON.stringify({format:'unknown',layout:copy})),null);
 const malformed={...copy,jump:{dx:9999,dy:0,scale:1}};
 assert.equal(importHudLayout(JSON.stringify({format:'apex-hud-v1',layout:malformed})),null);
 assert.equal(importHudLayout(JSON.stringify({format:'apex-hud-v1',layout:{fire:copy.fire}})),null);
 assert.deepEqual(normalizeHudSlots([malformed,copy,null],active.hudLayout),[null,copy,null]);
 assert.equal(active.hudLayout.joystick.dx,0);
});

test('v1 six-control exports migrate without changing original offsets; v2 and v3 migrate new HUD groups; v4 validates all controls',()=>{
 const current=defaultSettings(),legacy=Object.fromEntries(HUD_CONTROLS.slice(0,6).map(k=>[k,{...current.hudLayout[k]}]));
 legacy.fire.dx=-21;
 const restored=importHudLayout(JSON.stringify({format:'apex-hud-v1',layout:legacy}));
 assert.ok(restored);assert.equal(Object.keys(restored).length,15);assert.equal(restored.fire.dx,-21);
 assert.deepEqual(restored.map,{dx:0,dy:0,scale:1});assert.deepEqual(restored.run,{dx:0,dy:0,scale:1});
 const v2=Object.fromEntries(Object.entries(restored).filter(([k])=>!['run','slots','vitals'].includes(k)));assert.deepEqual(importHudLayout(JSON.stringify({format:'apex-hud-v2',layout:v2}))?.run,{dx:0,dy:0,scale:1});
 const v3={...v2,run:{dx:4,dy:-3,scale:1.1}};const migratedV3=importHudLayout(JSON.stringify({format:'apex-hud-v3',layout:v3}));assert.deepEqual(migratedV3?.run,v3.run);assert.deepEqual(migratedV3?.slots,{dx:0,dy:0,scale:1});assert.deepEqual(migratedV3?.vitals,{dx:0,dy:0,scale:1});
 assert.equal(importHudLayout(JSON.stringify({format:'apex-hud-v3',layout:v2})),null);assert.equal(importHudLayout(JSON.stringify({format:'apex-hud-v4',layout:v3})),null);
 assert.equal(importHudLayout(JSON.stringify({format:'apex-hud-v2',layout:legacy})),null);
 restored.bag={dx:20,dy:-6,scale:1.1,opacity:.55};
 assert.deepEqual(importHudLayout(exportHudLayout(restored)),restored);
 assert.equal(importHudLayout(JSON.stringify({format:'apex-hud-v2',layout:{...restored,bag:{...restored.bag,opacity:0}}})),null);
 assert.equal(sanitizeSettings({...current,hudLayout:restored}).hudLayout.bag.opacity,.55);
 assert.equal(hudControlOpacity(restored.bag,.4),.55);assert.equal(hudControlOpacity(restored.map,.4),.4);
 const moved=nudgeHudControl(restored.bag,{left:0,right:320,top:0,bottom:640},{left:250,right:300,top:540,bottom:580},100,0);
 assert.equal(moved.dx,36);assert.equal(moved.opacity,.55);assert.equal(restored.bag.dx,20);
});
test('slot-applied real layout reaches existing gameplay HUD controls',()=>{
 let hud!:CombatHudSnapshot;
 const engine=new CombatEngine(null,{mode:'training',mapId:'coastal_village',playerName:'Test',characterId:'phantom',outfitId:'field_operator',primaryWeaponId:'m4a1_draco',evoLevel:1,graphicsPreset:'low',sensitivity:1,sfxVolume:0,onHudUpdate:s=>hud=s,onMatchFinished:()=>{}});
 try{
  const base=sanitizeSettings({...defaultSettings(),controlScheme:'touch'}),slotLayout=cloneHudLayout(base.hudLayout);slotLayout.fire={dx:-37,dy:-18,scale:1.15,opacity:.65};slotLayout.bag={dx:12,dy:-30,scale:1.1,opacity:.45};slotLayout.map={dx:10,dy:12,scale:1.05,opacity:.7};slotLayout.slots={dx:-18,dy:-50,scale:1.15,opacity:.9};slotLayout.vitals={dx:3,dy:-12,scale:.85,opacity:.8};
  const saved=saveHudSlot({...base,hudLayout:slotLayout},1);
  const applied=applyHudLayout({...saved,hudLayout:base.hudLayout},saved.hudLayoutSlots![1]!);
  const html=renderToStaticMarkup(React.createElement(CombatHUD,{hud,engineRef:{current:engine},settings:applied,onUpdateSettings:()=>{},defaultHudLayout:base.hudLayout,isPaused:false,onTogglePause:()=>{},onReturnLobby:()=>{},onPlayAgain:()=>{}}));
  assert.match(html,/data-hud-control="fire" style="[^"]*translate\(-37px, -18px\) scale\(1\.15\)/);
  assert.match(html,/data-hud-control="bag" style="opacity:0\.45;[^"]*translate\(12px, -30px\) scale\(1\.1\)/);
  assert.match(html,/data-hud-control="map" style="opacity:0\.7;[^"]*translate\(10px, 12px\) scale\(1\.05\)/);
  assert.match(html,/aria-label="Movement joystick"/);assert.match(html,/aria-label="Run"/);assert.match(html,/data-hud-control="slots" style="opacity:0\.9;[^"]*translate\(-18px, -50px\) scale\(1\.15\)/);assert.match(html,/data-hud-control="vitals" style="opacity:0\.8;[^"]*translate\(3px, -12px\) scale\(0\.85\)/);assert.match(html,/data-hud-input-layer="look"/);assert.match(html,/data-hud-input-layer="controls"/);
  assert.ok(HUD_CONTROLS.filter(k=>k!=='bandage').every(k=>html.includes('data-hud-control="'+k+'"')));
  // A live local editor freezes the match clock, and a manual pause must not
  // be accidentally resumed when the editor is closed.
  const before=engine.advanceSimulation(1).time;
  engine.setHudEditing(true);assert.equal(engine.advanceSimulation(30).time,before);
  engine.setPaused(true);engine.setHudEditing(false);assert.equal(engine.advanceSimulation(30).time,before);
  engine.setPaused(false);assert.ok(engine.advanceSimulation(1).time>before);
 }finally{engine.dispose();}
});
