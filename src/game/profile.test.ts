import test from 'node:test';
import assert from 'node:assert/strict';
import {createDefaultProfile} from './profile';
import {OUTFIT_BUNDLES} from './catalog';
test('fresh player starts with the licensed realistic operator and prior outfits remain available',()=>{
  const profile=createDefaultProfile();
  assert.equal(profile.equippedOutfitId,'field_operator');
  for(const id of ['field_operator','coast_ranger','golden_oni'])assert.ok(OUTFIT_BUNDLES.some(o=>o.id===id));
});

import {normalizeProfile,reward,refreshMembership,record} from './profile';
import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {StoreModal} from '../components/StoreModal';
const day=86_400_000;
test('legacy offline membership preserves days on migration, expires and extends without losing currency',()=>{
 const now=Date.UTC(2026,11,27),legacy={...createDefaultProfile(),weeklyDaysLeft:3,gold:2000};
 const p=normalizeProfile(legacy,now);assert.equal(p.weeklyUntil,now+3*day);assert.equal(refreshMembership(p,now+day).weeklyDaysLeft,2);
 const extended=reward(p,'weekly','',now+day);assert.equal(extended.gold,1000);assert.equal(extended.diamonds,350);assert.equal(extended.weeklyDaysLeft,9);assert.equal(refreshMembership(extended,now+10*day).weeklyDaysLeft,0);
 const available=reward(p,'daily','',now);assert.equal(available.gold,2500);assert.equal(reward(available,'daily','',now).gold,2500);
 const gift=reward(available,'gift_m500','',now);assert.equal(gift.equippedWeaponId,'m500_seahorse');assert.equal(gift.diamonds,available.diamonds);
});
test('profile migration keeps valid stats, rank, inventory and cosmetic selection; malformed fields never crash',()=>{
 const p=normalizeProfile({...createDefaultProfile(),name:'Shiv',uid:'123',level:12,gold:4567,brRankPoints:900,stats:{matches:15,wins:6,kills:28,headshots:4,totalDamage:2000},equippedOutfitId:'golden_oni',evoLevels:{m4a1_draco:4},missions:null,matchHistory:[]});
 assert.equal(p.uid,'123');assert.equal(p.name,'Shiv');assert.equal(p.level,12);assert.equal(p.gold,4567);assert.equal(p.brRankPoints,900);assert.equal(p.stats.kills,28);assert.equal(p.equippedOutfitId,'golden_oni');assert.equal(p.evoLevels.m4a1_draco,4);assert.equal(p.missions.length,4);
 const invalid=normalizeProfile({level:NaN,gold:Infinity,equippedCharacterId:'unknown',evoLevels:null,stats:null});assert.equal(invalid.gold,1000);assert.equal(invalid.equippedCharacterId,'phantom');assert.equal(invalid.stats.wins,0);
 const next=record(p,{mode:'br_ranked',map:'Suryagarh',won:true,kills:2,damage:200,headshots:1,glooWalls:1,survivalSec:145});assert.equal(next.matchHistory[0].survivalSec,145);assert.equal(normalizeProfile(next).matchHistory[0].survivalSec,145);assert.equal(next.stats.matches,16);
});
test('Quartermaster exchange makes all purchases explicitly fictional and prevents duplicate currency charges',()=>{
 const p=createDefaultProfile();const html=renderToStaticMarkup(React.createElement(StoreModal,{profile:p,onClose:()=>{},onMembershipAction:()=>{},onClaimMission:()=>{}}));assert.match(html,/LOCAL GAME CURRENCY · NO REAL PAYMENTS/);assert.match(html,/EQUIP FREE/);assert.match(html,/EXCHANGE 1,000 GOLD/);assert.doesNotMatch(html,/ACTIVATED · 0D LEFT/);
 const missions=renderToStaticMarkup(React.createElement(StoreModal,{profile:p,initialTab:'missions',onClose:()=>{},onMembershipAction:()=>{},onClaimMission:()=>{}}));assert.match(missions,/role="progressbar"/);
});

import {refreshDailyMissions} from './profile';
test('daily challenges rotate at the next local calendar day while career progress survives',()=>{
 const t=Date.UTC(2026,11,27,12),p=refreshDailyMissions(createDefaultProfile(),t);p.dailyMissions![0].progress=2;p.missions[0].progress=1;
 const claimed=reward(p,'claim','daily_play',t);assert.equal(claimed.gold,p.gold+300);assert.equal(claimed.dailyMissions![0].claimed,true);assert.equal(reward(claimed,'claim','daily_play',t).gold,claimed.gold);
 const next=refreshDailyMissions(claimed,t+day);assert.equal(next.dailyMissions![0].claimed,false);assert.equal(next.dailyMissions![0].progress,0);assert.equal(next.missions[0].progress,1);
 const actual=record(createDefaultProfile(),{mode:'br_ranked',map:'Suryagarh',won:true,kills:0,damage:0,headshots:0,glooWalls:0,survivalSec:90});assert.equal(actual.dailyMissions?.find(m=>m.id==='daily_play')?.progress,1);assert.equal(actual.dailyMissions?.find(m=>m.id==='daily_survive')?.progress,90);assert.equal(actual.dailyMissions?.find(m=>m.id==='daily_win')?.progress,1);
});
