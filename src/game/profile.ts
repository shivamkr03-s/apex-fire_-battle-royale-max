import { CHARACTERS,EMOTES,PETS,WEAPONS } from './catalog';
import { calculateMatchRewards,upgradeEvoWeapon } from './rules';
import type {PlayerProfileState} from './types';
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


const key='apex_fire_offline_v2';
export function readProfile(){
  try{
    const saved=localStorage.getItem(key);
    if(saved) return JSON.parse(saved) as PlayerProfileState;
  }catch{}
  return createDefaultProfile();
}
export function persist(p:PlayerProfileState){
  try{localStorage.setItem(key,JSON.stringify(p));}catch{console.warn('Profile storage unavailable');}
  return p;
}
export function record(profile:PlayerProfileState,{mode,map,won,kills,damage,headshots,glooWalls}:{
  mode:string;map:string;won:boolean;kills:number;damage:number;headshots:number;glooWalls:number
}){
  const survivalSec=0;
  const profileState=structuredClone(profile);
    const isBr = String(mode).startsWith('br');
    const currentPoints = isBr ? profileState.brRankPoints : profileState.csRankPoints;
    const rewards = calculateMatchRewards(
      { mode: String(mode), won: Boolean(won), kills: kills, damage: damage, headshots: headshots, survivalSec: Number(survivalSec) || 60 },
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

    profileState.matchHistory.unshift({
      id: `mh_${Date.now()}`,
      mode: String(mode).toUpperCase().replace('_', '-'),
      map: String(map),
      won: Boolean(won),
      kills: kills,
      damage: damage,
      headshots: headshots,
      timestamp: new Date().toLocaleString(),
    });
    profileState.matchHistory = profileState.matchHistory.slice(0, 12);


  return profileState;
}

export function reward(old:PlayerProfileState,action:string,id=''){
  const p=structuredClone(old);
  if(action==='claim'){
    const m=p.missions.find(m=>m.id===id);
    if(!m || m.claimed || m.progress<m.target)return old;
    m.claimed=true;
    p.gold+=m.rewardGold;
    p.xp+=m.rewardXp;
    while(p.xp>=p.xpToNext){p.xp-=p.xpToNext;p.level++;p.xpToNext=Math.round(p.xpToNext*1.08);}
  } else if(action==='upgrade'){
    const w=WEAPONS.find(w=>w.id===id && w.isEvo);
    if(!w)return old;
    const cost=upgradeEvoWeapon(p.evoLevels[id]??1,w.maxEvoLevel,p.diamonds);
    if(!cost.success)return old;
    p.diamonds=cost.nextDiamonds;
    p.evoLevels[id]=cost.nextLevel;
  } else if(action==='gift_m500' && p.diamonds>=2250) {
    p.diamonds-=2250;p.equippedWeaponId='m500_seahorse';
  } else if(action==='weekly' && p.gold>=1000) {
    p.gold-=1000;p.weeklyDaysLeft+=7;p.diamonds+=200;
  } else if(action==='monthly' && p.gold>=4500){
    p.gold-=4500;p.monthlyDaysLeft+=30;p.diamonds+=1000;
  } else if(action==='daily' && p.daily!==new Date().toDateString()){
    p.daily=new Date().toDateString();p.gold+=500;
  }
  return p;
}