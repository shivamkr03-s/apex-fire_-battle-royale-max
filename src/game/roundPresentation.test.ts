import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {CombatEngine,type CombatHudSnapshot} from './three/CombatEngine';
import {FRIENDS_SEED} from './catalog';
import {roundStage,formatRoundClock,RoundScore,RoundIntermission,localParty,PartySummary,PreparationClock} from '../components/RoundPresentation';

test('actual local CS engine snapshot exposes preparation countdown rather than active-round clock',()=>{
 let hud!:CombatHudSnapshot;
 const game=new CombatEngine(null,{mode:'cs_ranked',mapId:'coastal_village',playerName:'Test',characterId:'phantom',outfitId:'golden_oni',
  primaryWeaponId:'m4a1_draco',evoLevel:1,graphicsPreset:'low',sensitivity:1,sfxVolume:0,onHudUpdate:s=>hud=s,onMatchFinished:()=>{}});
 try{
  assert.equal(hud.phase,'buy');assert.equal(hud.phaseRemaining,10);assert.equal(hud.roundTimer,95);assert.equal(roundStage(hud).timer,10);
  assert.match(renderToStaticMarkup(React.createElement(PreparationClock,{hud})),/10s remaining/);
  game.advanceSimulation(90);assert.equal(hud.phase,'buy');assert.equal(hud.phaseRemaining,9);
  game.skipBuyPhase();game.advanceSimulation(1);assert.equal(hud.phase,'active');assert.equal(hud.phaseRemaining,undefined);assert.equal(roundStage(hud).timer,95);
  assert.match(renderToStaticMarkup(React.createElement(RoundScore,{hud})),/1:35/);
  // Exercise the existing round timeout path without changing match rules or input.
  game['roundTimer']=0;game.advanceSimulation(1);
  assert.equal(hud.phase,'round_end');assert.equal(hud.phaseRemaining,3);assert.equal(hud.scoreA+hud.scoreB,1);
  game.advanceSimulation(180);assert.equal(hud.phase,'buy');assert.equal(hud.round,2);assert.ok(hud.phaseRemaining!<=10);
 }finally{game.dispose();}
});
test('round transition explicitly uses actual score and provided outcome without claiming a winner when absent',()=>{
 const hud={mode:'cs_ranked',round:2,phase:'round_end',scoreA:1,scoreB:1,roundTimer:38,phaseRemaining:2,bannerText:'ROUND DEFEAT'} as const;
 assert.equal(roundStage(hud).target,4);assert.equal(roundStage(hud).winner,'B');assert.equal(roundStage(hud).timer,2);
 const markup=renderToStaticMarkup(React.createElement(RoundIntermission,{hud}));
 assert.match(markup,/Round lost/);assert.match(markup,/ROUND 2 \/ LOCAL BOT MATCH/);assert.match(markup,/Round 3 next/);assert.match(markup,/FIRST TO 4/);assert.match(markup,/Your team 1 of 4 wins/);
 const neutral=renderToStaticMarkup(React.createElement(RoundIntermission,{hud:{...hud,bannerText:null}}));
 assert.match(neutral,/Round complete/);assert.doesNotMatch(neutral,/Round won|Round lost/);
 assert.equal(roundStage({...hud,mode:'lone_wolf'}).target,5);
 assert.equal(formatRoundClock(null),'—');assert.equal(formatRoundClock(95),'1:35');
 assert.equal(roundStage({...hud,phaseRemaining:undefined}).timer,null);
});
test('local party computes deployed named allies, automatic bots and retained reserves by actual capacity',()=>{
 const selected=FRIENDS_SEED.slice(0,3);assert.equal(selected.length,3);
 const solo=localParty('br_ranked','solo',selected),duo=localParty('br_ranked','duo',selected),cs=localParty('cs_ranked','solo',selected.slice(0,1));
 assert.equal(solo.capacity,1);assert.equal(solo.assigned.length,0);assert.equal(solo.reserve.length,3);
 assert.equal(duo.assigned.length,1);assert.equal(duo.reserve.length,2);
 assert.equal(cs.capacity,4);assert.equal(cs.automatic,2);
 assert.equal(localParty('training','squad',selected).capacity,1);
 const markup=renderToStaticMarkup(React.createElement(PartySummary,{mode:'br_ranked',squad:'duo',selected}));
 assert.match(markup,/Local party · 2 player slots/);assert.match(markup,/1 selected bot/);assert.match(markup,/2 selected bots held in reserve/);
 assert.equal(selected.length,3,'preview is non-destructive');
});
