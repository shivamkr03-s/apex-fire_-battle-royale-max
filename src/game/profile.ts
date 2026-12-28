import { CHARACTERS,EMOTES,PETS,WEAPONS,OUTFIT_BUNDLES } from './catalog';
import {normalizeBarrierSkin} from './barrierCollection';
import { calculateMatchRewards,upgradeEvoWeapon } from './rules';
import type {PlayerProfileState,MissionItem} from './types';
export function createDefaultProfile(): PlayerProfileState {
  const evoLevels: Record<string, number> = {};
  for (const w of WEAPONS) {
    if (w.isEvo) {
      evoLevels[w.id] = 1;
    }
  }
  return {
    uid: String(Math.floor(Math.random()*900000000)+100000000),
    name: 'Rookie',
    guild: 'Ember Company',
    language: 'English',
    level: 1, xp:0,xpToNext:1000, likes:0, primeLevel:1, veteranYears:0,
    gold:1000,diamonds:150,weeklyDaysLeft:0,monthlyDaysLeft:0,
    brRankPoints:0,csRankPoints:0,
    equippedCharacterId: CHARACTERS[0].id,
    equippedOutfitId: 'field_operator',
    equippedWeaponId: 'm4a1_draco',
    equippedPetId: PETS[0].id,
    equippedBarrierSkinId: 'standard',
    equippedEmotes: EMOTES.slice(0, 6).map((e) => e.id),
    showcaseOutfits: [
      'nightmare_crimson',
      'midnight_watcher',
      'golden_oni','coast_ranger',
      'elite_streets',
      'frosted_samurai',
      'royal_sentinel',
    ],
    evoLevels,
    stats:{matches:0,wins:0,kills:0,headshots:0,totalDamage:0},
    missions: [
      { id: 'm1', title: 'Play 1 Clash Squad or BR Match', progress: 0, target: 1, rewardGold: 500, rewardXp: 150, claimed: false },
      { id: 'm2', title: 'Eliminate 5 opponents', progress: 0, target: 5, rewardGold: 800, rewardXp: 250, claimed: false },
      { id: 'm3', title: 'Make 3 headshot eliminations', progress: 0, target: 3, rewardGold: 1200, rewardXp: 350, claimed: false },
      { id: 'm4', title: 'Deploy 4 Flux Walls', progress: 0, target: 4, rewardGold: 600, rewardXp: 180, claimed: false },
    ],
    matchHistory: [],
  };
}


export const PROFILE_STORAGE_KEY='apex_fire_offline_v2';
const DAY=86_400_000;
const obj=(x:unknown):Record<string,unknown>=>x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{};
const nonnegative=(x:unknown,fallback:number,max=1e9)=>typeof x==='number'&&Number.isFinite(x)?Math.max(0,Math.min(max,Math.trunc(x))):fallback;
const txt=(x:unknown,fallback:string,max=32)=>typeof x==='string'&&x.trim()?x.trim().slice(0,max):fallback;
const known=(x:unknown,ids:readonly string[],fallback:string)=>typeof x==='string'&&ids.includes(x)?x:fallback;
export function refreshMembership(p:PlayerProfileState,now=Date.now()):PlayerProfileState{
  const expiry=(until:unknown,days:unknown)=>typeof until==='number'&&Number.isFinite(until)&&until>=0?until:nonnegative(days,0,36500)>0?now+nonnegative(days,0,36500)*DAY:0;
  const weeklyUntil=expiry(p.weeklyUntil,p.weeklyDaysLeft),monthlyUntil=expiry(p.monthlyUntil,p.monthlyDaysLeft);
  return {...p,weeklyUntil,monthlyUntil,weeklyDaysLeft:Math.max(0,Math.ceil((weeklyUntil-now)/DAY)),monthlyDaysLeft:Math.max(0,Math.ceil((monthlyUntil-now)/DAY))};
}
const dailyTemplate=():MissionItem[]=>[
 {id:'daily_play',title:'Complete 2 local matches',progress:0,target:2,rewardGold:300,rewardXp:100,claimed:false},
 {id:'daily_survive',title:'Spend 180 seconds in local Battle Royale matches',progress:0,target:180,rewardGold:400,rewardXp:120,claimed:false},
 {id:'daily_win',title:'Win 1 local match',progress:0,target:1,rewardGold:450,rewardXp:150,claimed:false},
];
export function refreshDailyMissions(p:PlayerProfileState,now=Date.now()):PlayerProfileState{
 const date=new Date(now).toDateString();const old=p.dailyMissionsDate===date&&Array.isArray(p.dailyMissions)?p.dailyMissions.map(obj):[];
 const dailyMissions=dailyTemplate().map(m=>{const previous=old.find(v=>v.id===m.id);return previous?{...m,progress:Math.min(m.target,nonnegative(previous.progress,0)),claimed:previous.claimed===true}:m;});
 return {...p,dailyMissionsDate:date,dailyMissions};
}
export function normalizeProfile(input:unknown,now=Date.now()):PlayerProfileState{
  const d=createDefaultProfile(),s=obj(input),stats=obj(s.stats),evo=obj(s.evoLevels),p={...d};
  const fields=['level','xp','xpToNext','likes','primeLevel','veteranYears','gold','diamonds','weeklyDaysLeft','monthlyDaysLeft','brRankPoints','csRankPoints'] as const;
  for(const k of fields)p[k]=nonnegative(s[k],d[k]);p.level=Math.max(1,p.level);p.xpToNext=Math.max(100,p.xpToNext);p.primeLevel=Math.max(1,p.primeLevel);
  for(const k of ['uid','name','guild','language'] as const)p[k]=txt(s[k],d[k],k==='name'?24:40);
  const ids=(arr:{id:string}[])=>arr.map(v=>v.id);
  p.equippedCharacterId=known(s.equippedCharacterId,ids(CHARACTERS),d.equippedCharacterId);p.equippedOutfitId=known(s.equippedOutfitId,ids(OUTFIT_BUNDLES),d.equippedOutfitId);p.equippedWeaponId=known(s.equippedWeaponId,ids(WEAPONS),d.equippedWeaponId);p.equippedPetId=known(s.equippedPetId,ids(PETS),d.equippedPetId);
  p.equippedBarrierSkinId=normalizeBarrierSkin(s.equippedBarrierSkinId);
  const filter=(raw:unknown,list:string[],fallback:string[])=>Array.isArray(raw)?[...new Set(raw.filter((v):v is string=>typeof v==='string'&&list.includes(v)))].slice(0,24):fallback;
  p.equippedEmotes=filter(s.equippedEmotes,ids(EMOTES),d.equippedEmotes);p.showcaseOutfits=filter(s.showcaseOutfits,ids(OUTFIT_BUNDLES),d.showcaseOutfits);
  for(const k of Object.keys(p.stats) as (keyof typeof p.stats)[])p.stats[k]=nonnegative(stats[k],0);
  for(const w of WEAPONS)if(w.isEvo)p.evoLevels[w.id]=Math.min(w.maxEvoLevel,Math.max(1,nonnegative(evo[w.id],1)));
  const missions=Array.isArray(s.missions)?s.missions.map(obj):[];
  p.missions=p.missions.map(m=>{const old=missions.find(v=>v.id===m.id);return old?{...m,progress:Math.min(m.target,nonnegative(old.progress,0)),claimed:old.claimed===true}:m;});
  const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
  p.matchHistory=Array.isArray(s.matchHistory)?s.matchHistory.slice(0,12).map(obj).filter(h=>typeof h.id==='string').map(h=>({
    id:txt(h.id,'match',80),mode:txt(h.mode,'MATCH'),map:txt(h.map,'Unknown'),won:h.won===true,
    kills:nonnegative(h.kills,0),damage:nonnegative(h.damage,0),headshots:nonnegative(h.headshots,0),timestamp:txt(h.timestamp,'',80),
    ...(typeof h.survivalSec==='number'&&Number.isFinite(h.survivalSec)?{survivalSec:nonnegative(h.survivalSec,0,3600)}:{}),
    ...(finite(h.xpGained)?{xpGained:nonnegative(h.xpGained,0)}:{}),
    ...(finite(h.goldGained)?{goldGained:nonnegative(h.goldGained,0)}:{}),
    ...(typeof h.mode==='string'&&['BR-RANKED','CS-RANKED'].includes(h.mode.toUpperCase().replace('_','-'))&&finite(h.rankPointsBefore)&&finite(h.rankPointsAfter)
      ?{rankPointsBefore:nonnegative(h.rankPointsBefore,0),rankPointsAfter:nonnegative(h.rankPointsAfter,0)}:{}),
  })):[];
  if(typeof s.daily==='string')p.daily=s.daily.slice(0,50);
  if(typeof s.dailyMissionsDate==='string')p.dailyMissionsDate=s.dailyMissionsDate;
  if(Array.isArray(s.dailyMissions))p.dailyMissions=s.dailyMissions as MissionItem[];
  if(typeof s.weeklyUntil==='number')p.weeklyUntil=s.weeklyUntil;if(typeof s.monthlyUntil==='number')p.monthlyUntil=s.monthlyUntil;
  return refreshDailyMissions(refreshMembership(p,now),now);
}
export function readProfile(){
  try{
    const saved=localStorage.getItem(PROFILE_STORAGE_KEY);
    if(saved){const profile=normalizeProfile(JSON.parse(saved));try{localStorage.setItem(PROFILE_STORAGE_KEY,JSON.stringify(profile));}catch{}return profile;}
  }catch{}
  return refreshDailyMissions(createDefaultProfile());
}
export function persist(p:PlayerProfileState){
  const normalized=normalizeProfile(p);
  try{localStorage.setItem(PROFILE_STORAGE_KEY,JSON.stringify(normalized));}catch{console.warn('Profile storage unavailable');}
  return normalized;
}
export function record(profile:PlayerProfileState,{mode,map,won,kills,damage,headshots,glooWalls,survivalSec=60,matchId}:{
  mode:string;map:string;won:boolean;kills:number;damage:number;headshots:number;glooWalls:number;survivalSec?:number;matchId?:string
}){
  const profileState=refreshDailyMissions(refreshMembership(structuredClone(profile)));
    const isBr = String(mode).startsWith('br');
    const currentPoints = isBr ? profileState.brRankPoints : profileState.csRankPoints;
    const rewards = calculateMatchRewards(
      { mode: String(mode), won: Boolean(won), kills: kills, damage: damage, headshots: headshots, survivalSec: nonnegative(survivalSec,60,3600) },
      currentPoints,
    );

    if (mode === "br_ranked") {
      profileState.brRankPoints = rewards.newRankPoints;
    } else if(mode==="cs_ranked") {
      profileState.csRankPoints = rewards.newRankPoints;
    }

    profileState.gold += rewards.goldGained;
    profileState.xp += rewards.xpGained;
    while (profileState.xp >= profileState.xpToNext) {
      profileState.xp -= profileState.xpToNext;
      profileState.level += 1;
      profileState.xpToNext = Math.round(profileState.xpToNext * 1.08);
    }

    profileState.stats.matches += 1;
    if (won) profileState.stats.wins += 1;
    profileState.stats.kills += kills;
    profileState.stats.headshots += headshots;
    profileState.stats.totalDamage += damage;

    // Update missions
    profileState.missions.forEach((m) => {
      if (m.id === 'm1') m.progress = Math.min(m.target, m.progress + 1);
      if (m.id === 'm2') m.progress = Math.min(m.target, m.progress + kills);
      if (m.id === 'm3') m.progress = Math.min(m.target, m.progress + headshots);
      if (m.id === 'm4') m.progress = Math.min(m.target, m.progress + (Number(glooWalls) || 0));
    });

    if(mode!=='training')for(const m of profileState.dailyMissions??[]){
      if(m.id==='daily_play')m.progress=Math.min(m.target,m.progress+1);
      if(m.id==='daily_survive'&&isBr)m.progress=Math.min(m.target,m.progress+nonnegative(survivalSec,0,3600));
      if(m.id==='daily_win'&&won)m.progress=Math.min(m.target,m.progress+1);
    }
    profileState.matchHistory.unshift({
      id: matchId??`mh_${Date.now()}_${profileState.stats.matches}`,
      mode: String(mode).toUpperCase().replace('_', '-'),
      map: String(map),
      won: Boolean(won),
      kills: kills,
      damage: damage,
      headshots: headshots,
      timestamp: new Date().toLocaleString(),
      survivalSec:nonnegative(survivalSec,60,3600),
      xpGained:rewards.xpGained,
      goldGained:rewards.goldGained,
      ...(mode==='br_ranked'||mode==='cs_ranked'?{rankPointsBefore:currentPoints,rankPointsAfter:rewards.newRankPoints}:{}),
    });
    profileState.matchHistory = profileState.matchHistory.slice(0, 12);


  return profileState;
}

export function reward(old:PlayerProfileState,action:string,id='',now=Date.now()){
  const p=refreshDailyMissions(refreshMembership(structuredClone(old),now),now);
  if(action==='claim'||action==='claim_all'){
    const ready=[...p.missions,...p.dailyMissions??[]].filter(m=>!m.claimed&&m.progress>=m.target&&(action==='claim_all'||m.id===id));
    if(!ready.length)return old;
    for(const m of ready){m.claimed=true;p.gold+=m.rewardGold;p.xp+=m.rewardXp;}
    while(p.xp>=p.xpToNext){p.xp-=p.xpToNext;p.level++;p.xpToNext=Math.round(p.xpToNext*1.08);}
  } else if(action==='upgrade'){
    const w=WEAPONS.find(w=>w.id===id && w.isEvo);
    if(!w)return old;
    const cost=upgradeEvoWeapon(p.evoLevels[id]??1,w.maxEvoLevel,p.diamonds);
    if(!cost.success)return old;
    p.diamonds=cost.nextDiamonds;
    p.evoLevels[id]=cost.nextLevel;
  } else if(action==='gift_m500') {
    // Already accessible from the original Armory, so never charge for re-equipping it.
    p.equippedWeaponId='m500_seahorse';
  } else if(action==='weekly' && p.gold>=1000) {
    p.gold-=1000;p.weeklyUntil=Math.max(now,p.weeklyUntil??0)+7*DAY;p.diamonds+=200;
  } else if(action==='monthly' && p.gold>=4500){
    p.gold-=4500;p.monthlyUntil=Math.max(now,p.monthlyUntil??0)+30*DAY;p.diamonds+=1000;
  } else if(action==='daily' && p.daily!==new Date(now).toDateString()){
    p.daily=new Date(now).toDateString();p.gold+=500;
  }
  return refreshMembership(p,now);
}