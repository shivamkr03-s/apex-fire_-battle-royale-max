import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {MatchCaptionTracker,type CaptionSnapshot} from './matchCaptions';
import {createInitialSafeZone} from './rules';
import {MatchCaptionRail,RecentMatchCaptions} from '../components/MatchCaptions';
import {SettingsModal} from '../components/SettingsModal';
import {defaultSettings,sanitizeSettings} from './settings';
import {CombatEngine,type CombatHudSnapshot} from './three/CombatEngine';

const zone=createInitialSafeZone(100,()=>.5);
const base:CaptionSnapshot={mode:'br_ranked',mapId:'emerald_island',phase:'active',round:1,hp:200,maxHp:200,isKnocked:false,inVehicle:false,healChannel:null,safeZone:zone,playerPos:{x:zone.centerX,z:zone.centerZ,yaw:0},winnerTeam:null,bannerText:null};
test('caption events are derived from existing state transitions and do not repeat every HUD frame',()=>{
 const t=new MatchCaptionTracker(),first=t.update(base);
 assert.deepEqual(first.map(v=>v.text),['Local battle royale active.']);
 assert.deepEqual(t.update({...base}),[]);
 const critical={...base,hp:40};assert.deepEqual(t.update(critical).map(c=>c.text),['Health critical.']);
 assert.deepEqual(t.update({...critical,hp:55}),[],'hysteresis prevents health threshold spam');
 assert.deepEqual(t.update({...critical,hp:20}),[]);
 const knocked={...critical,isKnocked:true};assert.deepEqual(t.update(knocked).map(c=>c.text),['Knocked down.']);
 const recovered={...base,inVehicle:true,healChannel:{kind:'medkit' as const,progress:.1}};
 assert.deepEqual(t.update(recovered).map(c=>c.text),['Avatar recovered.','Vehicle entered.','Healing started.']);
 assert.deepEqual(t.update({...recovered,healChannel:{kind:'medkit',progress:.9}}),[]);
 assert.deepEqual(t.update(base).map(c=>c.text),['Vehicle exited.','Healing ended.']);
 assert.ok(t.history.length<=8);
});
test('zone captions use current exposed zone, retain bounded history, and never invent a round winner',()=>{
 const t=new MatchCaptionTracker();t.update(base);
 const outside={...base,playerPos:{x:zone.centerX+500,z:zone.centerZ,yaw:0}};
 assert.deepEqual(t.update(outside).map(c=>c.text),['Outside current zone.']);
 assert.deepEqual(t.update(outside),[]);
 assert.deepEqual(t.update({...base,safeZone:{...zone,shrinking:true,phase:2}}).map(c=>c.text),['Returned inside current zone.','Zone phase 2 is shrinking.']);
 for(let i=0;i<20;i++)t.update({...base,inVehicle:i%2===0});
 assert.equal(t.history.length,8);
 const cs={...base,mode:'cs_ranked' as const,phase:'round_end' as const,round:2,bannerText:null};
 assert.deepEqual(t.update(cs).map(c=>c.text),['Round 2 complete.']);assert.equal(t.history.length,1);
});
test('actual BR gameplay snapshots generate transport, freefall and parachute/landing caption stages',()=>{
 let snap!:CombatHudSnapshot;const engine=new CombatEngine(null,{mode:'br_ranked',mapId:'emerald_island',playerName:'Test',characterId:'phantom',outfitId:'field_operator',
  primaryWeaponId:'m4a1_draco',evoLevel:1,graphicsPreset:'low',sensitivity:1,sfxVolume:0,onHudUpdate:s=>snap=s,onMatchFinished:()=>{}});
 const tracker=new MatchCaptionTracker();
 try{
  assert.deepEqual(tracker.update(snap).map(c=>c.text),['Transport underway.']);
  engine.triggerJump();engine.advanceSimulation(1);assert.ok(tracker.update(snap).some(c=>c.text==='Free fall started.'));
  engine.deployParachute();engine.advanceSimulation(1);assert.ok(tracker.update(snap).some(c=>c.text==='Parachute open.'));
  engine.advanceSimulation(60*7);assert.equal(snap.phase,'active');assert.ok(tracker.update(snap).some(c=>c.text==='Landed. Local match active.'));
  assert.deepEqual(tracker.update(snap),[]);
 }finally{engine.dispose();}
});
test('caption preference survives settings normalization and markup labels honest screen-reader status and history',()=>{
 assert.equal(sanitizeSettings({}).matchCaptions,false);
 assert.equal(sanitizeSettings({matchCaptions:'yes'}).matchCaptions,false);
 assert.equal(sanitizeSettings(JSON.parse(JSON.stringify({...defaultSettings(),matchCaptions:true}))).matchCaptions,true);
 const settings=renderToStaticMarkup(React.createElement(SettingsModal,{settings:{...defaultSettings(),matchCaptions:true},onChange:()=>{},onClose:()=>{}}));
 assert.match(settings,/Local match event captions/);assert.match(settings,/not audio detection/);
 const history=[{id:1,kind:'stage' as const,text:'Transport underway.'}];
 const rail=renderToStaticMarkup(React.createElement(MatchCaptionRail,{history,announcement:'Transport underway.',visuallyHidden:true}));
 assert.match(rail,/class="sr-only"/);assert.match(rail,/role="status"/);assert.match(rail,/aria-live="polite"/);assert.match(rail,/Transport underway/);
 const recent=renderToStaticMarkup(React.createElement(RecentMatchCaptions,{history}));
 assert.match(recent,/Recent match activity/);assert.match(recent,/already-visible/);assert.match(recent,/Not audio recognition/);
});
