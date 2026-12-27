import {refreshDailyMissions,refreshMembership} from './profile';
import type {MissionItem,PlayerProfileState} from './types';

export type MissionFilter='all'|'ready'|'progress'|'claimed';
export const missionReady=(m:MissionItem)=>!m.claimed&&m.progress>=m.target;
export function missionBoard(profile:PlayerProfileState,now=Date.now(),filter:MissionFilter='all'){
 const daily=refreshDailyMissions(profile,now).dailyMissions??[],career=profile.missions;
 const all=[...daily,...career],ready=all.filter(missionReady),claimed=all.filter(m=>m.claimed);
 const pick=(items:MissionItem[])=>items.filter(m=>filter==='all'||filter==='ready'&&missionReady(m)||filter==='progress'&&!m.claimed&&!missionReady(m)||filter==='claimed'&&m.claimed);
 return {daily:pick(daily),career:pick(career),ready:ready.length,claimed:claimed.length,total:all.length,
   rewardGold:ready.reduce((n,m)=>n+m.rewardGold,0),rewardXp:ready.reduce((n,m)=>n+m.rewardXp,0)};
}
export function refreshProgressIfChanged(profile:PlayerProfileState,now=Date.now()){
 const next=refreshDailyMissions(refreshMembership(profile,now),now);
 return profile.dailyMissionsDate!==next.dailyMissionsDate||!Array.isArray(profile.dailyMissions)||profile.weeklyUntil!==next.weeklyUntil||profile.monthlyUntil!==next.monthlyUntil||
  profile.weeklyDaysLeft!==next.weeklyDaysLeft||profile.monthlyDaysLeft!==next.monthlyDaysLeft?next:profile;
}
export const exchangeOffers={
 weekly:{cost:1000,diamonds:200,days:7,label:'Weekly Prime Vault'},
 monthly:{cost:4500,diamonds:1000,days:30,label:'Monthly Elite Vault'},
} as const;
export type ExchangeTier=keyof typeof exchangeOffers;
export function exchangeReview(profile:PlayerProfileState,tier:ExchangeTier){
 const offer=exchangeOffers[tier];
 return {...offer,affordable:profile.gold>=offer.cost,remainingGold:Math.max(0,profile.gold-offer.cost),remainingDiamonds:profile.diamonds+offer.diamonds};
}
export type ExchangeAction=ExchangeTier|'gift_m500'|'daily'|'claim';
export function progressionReceipt(before:PlayerProfileState,after:PlayerProfileState,action:ExchangeAction,now=Date.now()){
 if(action==='weekly'||action==='monthly'){
  const offer=exchangeOffers[action];
  if(before.gold-after.gold===offer.cost&&after.diamonds-before.diamonds===offer.diamonds)return 'Exchange applied: −'+offer.cost.toLocaleString()+' gold · +'+offer.diamonds.toLocaleString()+' diamonds.';
 }
 if(action==='daily'&&before.daily!==after.daily&&after.gold-before.gold===500)return 'Local field allowance collected: +500 gold.';
 if(action==='gift_m500'&&before.equippedWeaponId!==after.equippedWeaponId&&after.equippedWeaponId==='m500_seahorse')return 'Collection spotlight equipped for free.';
 if(action==='claim'){
  const old=missionBoard(before,now).claimed,next=missionBoard(after,now).claimed;
  if(next>old)return 'Claimed '+(next-old)+' mission'+(next-old===1?'':'s')+' · +'+(after.gold-before.gold).toLocaleString()+' gold.';
 }
 return 'No new reward or exchange was applied.';
}
