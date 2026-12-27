import React from 'react';
import {Award,Clock,ShieldCheck,Trophy} from 'lucide-react';
import type {MatchRecord,PlayerProfileState} from '../game/types';
import {countFormat,formatMatchTime,matchRankChange,modeKey,modeLabel,rankProgress,signedFormat,xpProgress} from '../game/careerPresentation';

export const CareerRankCard:React.FC<{mode:'BR'|'CS';points:number}>=({mode,points})=>{
  const rank=rankProgress(points);
  return <article className={'career-rank-card rank-'+mode.toLowerCase()}>
    <div className="career-rank-top"><span>{mode==='BR'?'BATTLE ROYALE':'CLASH SQUAD'} · LOCAL RANK</span>{mode==='BR'?<Trophy size={23}/>:<Award size={23}/>}</div>
    <strong>{rank.tier}</strong><div className="career-rank-points">{countFormat(rank.points)} <small>RP</small></div>
    <div className="career-rank-progress" role="progressbar" aria-label={mode+' local rank progress'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(rank.progress*100)}>
      <i style={{width:rank.progress*100+'%'}}/>
    </div>
    <div className="career-rank-next">{rank.nextTier? <><span>{countFormat(rank.remaining)} RP to {rank.nextTier}</span><span>{countFormat(rank.next!)} RP</span></> : <span>Highest local tier</span>}</div>
  </article>;
};
export const CareerXp:React.FC<{profile:PlayerProfileState}>=({profile})=>{
  const xp=xpProgress(profile);
  return <div className="career-xp">
    <div><strong>LV. {xp.level}</strong><span>{countFormat(xp.xp)} / {countFormat(xp.target)} XP</span></div>
    <div role="progressbar" aria-label="Account level experience progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(xp.progress*100)} className="career-xp-track"><i style={{width:xp.progress*100+'%'}}/></div>
    <small>{countFormat(xp.remaining)} XP to Lv. {xp.level+1}</small>
  </div>;
};
export const LocalCareerNotice:React.FC=()=> <div className="career-local-notice"><ShieldCheck size={15}/><span>Local bot career only. Online arena standings are separate.</span></div>;

export const CareerMatchRow:React.FC<{record:MatchRecord}>=({record})=>{
  const rank=matchRankChange(record);
  return <article className={'career-match-row '+(record.won?'win':'loss')}>
    <div className="career-match-main">
      <span className="career-match-icon">{record.won?<Trophy size={20}/>:<ShieldCheck size={20}/>}</span>
      <div><strong>{record.won?'Victory':modeKey(record.mode)==='training'?'Training complete':'Defeat'}<small>{modeLabel(record.mode)}</small></strong><p>{record.map}</p><span className="career-match-meta">{record.timestamp||'Date unavailable'}{record.survivalSec!==undefined?<><Clock size={11}/> {formatMatchTime(record.survivalSec)}</>:null}</span></div>
    </div>
    <div className="career-match-values">
      <span><strong>{countFormat(record.kills)}</strong><small>ELIMS</small></span>
      <span><strong>{countFormat(record.headshots)}</strong><small>HEADSHOTS</small></span>
      <span><strong>{countFormat(record.damage)}</strong><small>DAMAGE</small></span>
    </div>
    {(rank||record.xpGained!==undefined||record.goldGained!==undefined)&&
      <div className="career-match-rewards">
        {rank&&<span className={rank.delta<0?'negative':''}>{signedFormat(rank.delta)} {rank.mode} RP</span>}
        {record.xpGained!==undefined&&<span>+{countFormat(record.xpGained)} XP</span>}
        {record.goldGained!==undefined&&<span>+{countFormat(record.goldGained)} GOLD</span>}
      </div>}
  </article>;
};
