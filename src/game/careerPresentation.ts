import {GAME_MODES} from './catalog';
import {getRankTierName} from './rules';
import type {MatchRecord,PlayerProfileState} from './types';

/** These are the existing local rank boundaries from getRankTierName.
 * The tests guard each boundary against that unchanged balance function.
 */
export const LOCAL_RANK_BOUNDARIES=[0,1500,2100,3200,4800] as const;
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const positive=(x:number)=>Math.max(0,finite(x)?x:0);
const ratio=(n:number,d:number)=>d>0?n/d:null;

export function rankProgress(points:number){
  const rp=Math.floor(positive(points));
  let index=0;
  for(let i=1;i<LOCAL_RANK_BOUNDARIES.length;i++)if(rp>=LOCAL_RANK_BOUNDARIES[i])index=i;
  const start=LOCAL_RANK_BOUNDARIES[index];
  const next=LOCAL_RANK_BOUNDARIES[index+1]??null;
  return {points:rp,tier:getRankTierName(rp),start,next,nextTier:next===null?null:getRankTierName(next),
    remaining:next===null?0:next-rp,progress:next===null?1:(rp-start)/(next-start)};
}

export function xpProgress(profile:Pick<PlayerProfileState,'xp'|'xpToNext'|'level'>){
  const target=Math.max(1,positive(profile.xpToNext)),xp=positive(profile.xp);
  return {level:Math.max(1,Math.floor(positive(profile.level))),xp,target,remaining:Math.max(0,target-xp),progress:Math.min(1,xp/target)};
}

export function careerSummary(profile:PlayerProfileState){
  const p=profile.stats,matched=positive(p.matches),won=positive(p.wins),kills=positive(p.kills),headshots=positive(p.headshots),damage=positive(p.totalDamage);
  const recent=profile.matchHistory;
  // Death count is not stored, so do not represent losses as deaths.
  return {matches:matched,wins:won,kills,headshots,damage,
    winRate:won<=matched?ratio(won,matched):null,
    killsPerMatch:ratio(kills,matched),
    headshotShare:headshots<=kills?ratio(headshots,kills):null,
    damagePerMatch:ratio(damage,matched),
    recentCount:recent.length,recentWins:recent.filter(m=>m.won).length};
}
export function modeKey(mode:string){return mode.toLowerCase().replaceAll('-','_');}
export function modeLabel(mode:string){
  const key=modeKey(mode);
  if(key==='br_ranked')return 'BR Ranked';
  if(key==='cs_ranked')return 'CS Ranked';
  if(key==='br_casual')return 'BR Casual';
  if(key==='cs_casual')return 'CS Casual';
  return GAME_MODES.find(m=>m.id===key)?.name??mode.replaceAll('_',' ');
}
export type CareerHistoryFilter='all'|'br'|'cs'|'other';
export function historyFilter(history:ReadonlyArray<MatchRecord>,filter:CareerHistoryFilter){
  return history.filter(m=>{
    if(filter==='all')return true;
    const mode=modeKey(m.mode);
    if(filter==='br')return mode.startsWith('br_');
    if(filter==='cs')return mode.startsWith('cs_');
    return !mode.startsWith('br_')&&!mode.startsWith('cs_');
  });
}
export function matchRankChange(record:MatchRecord|undefined){
  if(!record)return null;
  const key=modeKey(record.mode);
  if(key!=='br_ranked'&&key!=='cs_ranked')return null;
  if(!finite(record.rankPointsBefore)||!finite(record.rankPointsAfter))return null;
  const before=rankProgress(record.rankPointsBefore),after=rankProgress(record.rankPointsAfter);
  return {before,after,delta:after.points-before.points,mode:key==='br_ranked'?'BR':'CS',changedTier:before.tier!==after.tier};
}
export function formatMatchTime(seconds?:number){
  if(!finite(seconds)||seconds<0)return '—';
  const whole=Math.floor(seconds);return `${Math.floor(whole/60)}m ${String(whole%60).padStart(2,'0')}s`;
}
export const countFormat=(n:number)=>Math.round(positive(n)).toLocaleString();
export const percentFormat=(n:number|null)=>n===null?'—':Math.round(n*100)+'%';
export const decimalFormat=(n:number|null)=>n===null?'—':n.toFixed(1);
export const signedFormat=(n:number)=>n>0?'+'+countFormat(n):n<0?'−'+countFormat(-n):'0';
