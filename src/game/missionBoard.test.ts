import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createDefaultProfile,refreshDailyMissions,reward,normalizeProfile} from './profile';
import {missionBoard,refreshProgressIfChanged,exchangeReview,progressionReceipt} from './missionBoard';
import {ExchangeReview,MissionOverview,StoreModal} from '../components/StoreModal';
const day=86400000;
test('claim-all is atomic and idempotent, only awards genuinely ready daily and career missions',()=>{
 const now=Date.now(),p=refreshDailyMissions(createDefaultProfile(),now);
 p.missions[0].progress=1;p.dailyMissions![0].progress=2;p.dailyMissions![1].progress=140;
 const before=missionBoard(p,now,'ready');
 assert.equal(before.daily.length,1);assert.equal(before.career.length,1);assert.equal(before.ready,2);assert.equal(before.rewardGold,800);assert.equal(before.rewardXp,250);
 const next=reward(p,'claim_all','',now);
 assert.equal(next.gold,p.gold+800);assert.equal(next.xp,p.xp+250);
 assert.equal(missionBoard(next,now).claimed,2);assert.equal(missionBoard(next,now,'progress').daily.length,2);
 assert.equal(reward(next,'claim_all','',now),next);
 assert.equal(next.dailyMissions![1].progress,140);assert.equal(next.dailyMissions![1].claimed,false);
 assert.equal(p.missions[0].claimed,false);assert.match(progressionReceipt(p,next,'claim',now),/Claimed 2 missions/);
 assert.match(progressionReceipt(next,next,'claim',now),/No new reward/);
 const saved=normalizeProfile(next,now);assert.equal(missionBoard(saved,now).claimed,2);
});
test('idle local-calendar refresh does not rewrite unchanged state and rotates only daily missions',()=>{
 const now=Date.UTC(2026,11,27,12),p=normalizeProfile(createDefaultProfile(),now);
 p.dailyMissions![0].progress=2;p.missions[0].progress=1;
 assert.equal(refreshProgressIfChanged(p,now+500),p);
 const tomorrow=refreshProgressIfChanged(p,now+day);
 assert.notEqual(tomorrow,p);assert.equal(tomorrow.dailyMissions![0].progress,0);assert.equal(tomorrow.missions[0].progress,1);assert.equal(tomorrow.gold,p.gold);
});
test('exchange review and receipt agree with actual profile transaction, insufficient funds never fabricate success',()=>{
 const now=Date.now(),p=normalizeProfile({...createDefaultProfile(),gold:1500},now);
 const check=exchangeReview(p,'weekly');assert.equal(check.affordable,true);assert.equal(check.remainingGold,500);assert.equal(check.remainingDiamonds,350);
 const next=reward(p,'weekly','',now);assert.equal(next.gold,check.remainingGold);assert.equal(next.diamonds,check.remainingDiamonds);
 assert.match(progressionReceipt(p,next,'weekly',now),/Exchange applied: −1,000 gold · \+200 diamonds/);
 const declined=reward(p,'monthly','',now);assert.equal(declined.gold,p.gold);assert.match(progressionReceipt(p,declined,'monthly',now),/No new reward/);
 const markup=renderToStaticMarkup(React.createElement(ExchangeReview,{profile:p,tier:'monthly',onConfirm:()=>{},onCancel:()=>{}}));
 assert.match(markup,/Insufficient/);assert.match(markup,/disabled=""/);assert.match(markup,/No real payment/);
});
test('mission overview and actual mission modal render local data, claim-all and filters',()=>{
 const p=refreshDailyMissions(createDefaultProfile());p.dailyMissions![0].progress=2;
 const board=missionBoard(p);const overview=renderToStaticMarkup(React.createElement(MissionOverview,{board,onClaimAll:()=>{}}));
 assert.match(overview,/1 ready · 300 gold \+ 100 XP/);assert.match(overview,/Claim all ready \(1\)/);assert.match(overview,/next local calendar day/);
 const markup=renderToStaticMarkup(React.createElement(StoreModal,{profile:p,initialTab:'missions',onClose:()=>{},onMembershipAction:()=>{},onClaimMission:()=>{},onClaimAll:()=>{}}));
 assert.match(markup,/Daily challenges/);assert.match(markup,/Career milestones/);assert.match(markup,/Mission filters/);assert.match(markup,/Claim all ready \(1\)/);
});
