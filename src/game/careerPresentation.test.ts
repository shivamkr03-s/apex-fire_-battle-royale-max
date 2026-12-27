import {test} from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createDefaultProfile,normalizeProfile,record} from './profile';
import {calculateMatchRewards,getRankTierName} from './rules';
import {careerSummary,historyFilter,LOCAL_RANK_BOUNDARIES,matchRankChange,rankProgress,xpProgress} from './careerPresentation';
import type {MatchRecord} from './types';
import {ProfileModal} from '../components/ProfileModal';
import {CareerMatchRow} from '../components/CareerPresentation';
import {MatchResults,type ResultHud} from '../components/MatchResults';

test('career rank progress exactly follows the original local tier thresholds without changing balance',()=>{
  for(const [i,boundary] of LOCAL_RANK_BOUNDARIES.entries()){
    const at=rankProgress(boundary);
    assert.equal(at.tier,getRankTierName(boundary));
    assert.equal(at.progress,i===LOCAL_RANK_BOUNDARIES.length-1?1:0);
    const next=LOCAL_RANK_BOUNDARIES[i+1];
    if(next!==undefined){
      assert.equal(at.next,next);
      const before=rankProgress(next-1);
      assert.equal(before.tier,getRankTierName(next-1));
      assert.equal(before.remaining,1);
      assert.ok(before.progress<1&&before.progress>.99);
    }else assert.equal(at.next,null);
  }
  assert.equal(rankProgress(NaN).points,0);
  assert.equal(rankProgress(9000).tier,'Grandmaster');
});

test('new match ledger stores actual existing rewards, tier crossings and floor-clamped RP, while legacy records remain unknown',()=>{
  const legacy:MatchRecord={id:'old',mode:'BR-RANKED',map:'Old arena',won:true,kills:2,damage:100,headshots:1,timestamp:'Earlier'};
  const profile={...createDefaultProfile(),brRankPoints:1490,xp:970,matchHistory:[legacy]};
  const input={mode:'br_ranked',map:'Suryagarh Island',won:true,kills:4,damage:620,headshots:2,glooWalls:1,survivalSec:153,matchId:'actual-br'};
  const expected=calculateMatchRewards(input,profile.brRankPoints);
  const saved=normalizeProfile(record(profile,input));
  const result=saved.matchHistory[0],rank=matchRankChange(result)!;
  assert.equal(result.id,'actual-br');
  assert.equal(result.xpGained,expected.xpGained);
  assert.equal(result.goldGained,expected.goldGained);
  assert.equal(saved.gold-profile.gold,expected.goldGained);
  assert.equal(result.survivalSec,153);
  assert.equal(rank.before.points,1490);
  assert.equal(rank.after.points,saved.brRankPoints);
  assert.equal(rank.delta,saved.brRankPoints-profile.brRankPoints);
  assert.equal(rank.changedTier,true);
  assert.ok(saved.level>profile.level);
  assert.equal(saved.matchHistory[1].xpGained,undefined);
  assert.equal(matchRankChange(saved.matchHistory[1]),null);
  assert.equal(profile.matchHistory.length,1);
  assert.equal(profile.brRankPoints,1490);

  const floor=record(createDefaultProfile(),{mode:'cs_ranked',map:'Arena',won:false,kills:0,damage:25,headshots:0,glooWalls:0,survivalSec:60});
  assert.equal(matchRankChange(floor.matchHistory[0])?.delta,0,'actual zero-floor change rather than hypothetical loss');
  const casual=record(floor,{mode:'br_casual',map:'Island',won:true,kills:3,damage:300,headshots:0,glooWalls:0});
  assert.equal(matchRankChange(casual.matchHistory[0]),null);
  assert.equal(casual.csRankPoints,floor.csRankPoints);
  assert.equal(casual.brRankPoints,floor.brRankPoints);
  assert.equal(historyFilter(casual.matchHistory,'br').length,1);
  assert.equal(historyFilter(casual.matchHistory,'cs').length,1);
  assert.equal(historyFilter(casual.matchHistory,'other').length,0);
});

test('career statistics never invent deaths or percentages for empty profiles',()=>{
  const empty=careerSummary(createDefaultProfile());
  assert.equal(empty.winRate,null);assert.equal(empty.killsPerMatch,null);assert.equal(empty.headshotShare,null);
  const profile={...createDefaultProfile(),stats:{matches:10,wins:4,kills:27,headshots:8,totalDamage:1614}};
  const summary=careerSummary(profile);
  assert.equal(summary.winRate,.4);
  assert.equal(summary.killsPerMatch,2.7);
  assert.equal(summary.headshotShare,8/27);
  assert.equal(summary.damagePerMatch,161.4);
  assert.equal(xpProgress({...profile,xp:750,xpToNext:1000}).progress,.75);
  assert.equal(xpProgress({...profile,xp:750,xpToNext:1000}).remaining,250);
  const html=renderToStaticMarkup(React.createElement(ProfileModal,{profile,onClose:()=>{},onRename:()=>{}}));
  assert.match(html,/Local bot career only/);
  assert.match(html,/ELIMS \/ MATCH/);
  assert.match(html,/2\.7/);
  assert.match(html,/40%/);
  assert.doesNotMatch(html,/K\/D RATIO/);
  assert.doesNotMatch(html,/BR-RANKED SEASON 50/);
});

test('actual report renders the saved match stats and progression; BR defeat shows remaining players rather than fabricated placement',()=>{
  const profile=record({...createDefaultProfile(),brRankPoints:1490},{mode:'br_ranked',map:'Suryagarh Island',won:true,kills:4,damage:620,headshots:2,glooWalls:1,survivalSec:153,matchId:'showcase'});
  const recent=profile.matchHistory[0],rank=matchRankChange(recent)!;
  const hud:ResultHud={mode:'br_ranked',mapId:'suryagarh',winnerTeam:'A',kills:4,damageDealt:620,scoreA:0,scoreB:0,totalCount:50,aliveCount:1};
  const html=renderToStaticMarkup(React.createElement(MatchResults,{hud,profile,record:recent,onPlayAgain:()=>{},onReturnLobby:()=>{},onOpenCareer:()=>{}}));
  assert.match(html,/VICTORY!/);
  assert.match(html,/Suryagarh Island/);
  assert.match(html,/620/);
  assert.match(html,/2m 33s/);
  assert.ok(html.includes('+'+recent.xpGained));
  assert.ok(html.includes('+'+rank.delta));
  assert.match(html,/PLAY AGAIN/);
  assert.match(html,/CAREER/);
  assert.match(html,/LOBBY/);
  const pending=renderToStaticMarkup(React.createElement(MatchResults,{hud:{...hud,winnerTeam:'B',aliveCount:17},onPlayAgain:()=>{},onReturnLobby:()=>{}}));
  assert.match(pending,/MATCH OVER/);
  assert.match(pending,/17 \/ 50/);
  assert.match(pending,/Players remaining at match end/);
  assert.match(pending,/Saving local match result/);
  assert.doesNotMatch(pending,/#18/);
  const history=renderToStaticMarkup(React.createElement(ProfileModal,{profile,initialTab:'history',onClose:()=>{},onRename:()=>{}}));
  assert.match(history,/Suryagarh Island/);
  assert.match(history,/BR RP/);
  const old:MatchRecord={id:'legacy',mode:'BR-RANKED',map:'Before ledger',won:false,kills:0,damage:12,headshots:0,timestamp:'Earlier'};
  const oldHistory=renderToStaticMarkup(React.createElement(CareerMatchRow,{record:old}));
  assert.doesNotMatch(oldHistory,/career-match-rewards/);
});
