import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {defaultSettings,sanitizeSettings} from './settings';
import {applyHudLayout,cloneHudLayout,exportHudLayout,importHudLayout,normalizeHudSlots,saveHudSlot} from './hudLayoutPresets';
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

test('slot-applied real layout reaches existing gameplay HUD controls',()=>{
 let hud!:CombatHudSnapshot;
 const engine=new CombatEngine(null,{mode:'training',mapId:'coastal_village',playerName:'Test',characterId:'phantom',outfitId:'field_operator',primaryWeaponId:'m4a1_draco',evoLevel:1,graphicsPreset:'low',sensitivity:1,sfxVolume:0,onHudUpdate:s=>hud=s,onMatchFinished:()=>{}});
 try{
  const base=sanitizeSettings({...defaultSettings(),controlScheme:'touch'}),slotLayout=cloneHudLayout(base.hudLayout);slotLayout.fire={dx:-37,dy:-18,scale:1.15};
  const saved=saveHudSlot({...base,hudLayout:slotLayout},1);
  const applied=applyHudLayout({...saved,hudLayout:base.hudLayout},saved.hudLayoutSlots![1]!);
  const html=renderToStaticMarkup(React.createElement(CombatHUD,{hud,engineRef:{current:engine},settings:applied,onUpdateSettings:()=>{},defaultHudLayout:base.hudLayout,isPaused:false,onTogglePause:()=>{},onReturnLobby:()=>{},onPlayAgain:()=>{}}));
  assert.match(html,/data-hud-control="fire" style="[^"]*translate\(-37px, -18px\) scale\(1\.15\)/);
  assert.match(html,/aria-label="Movement joystick"/);
 }finally{engine.dispose();}
});
