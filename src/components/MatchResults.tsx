import React from 'react';
import {ArrowRight,Award,Clock,Home,RotateCcw,ShieldCheck,Sparkles,Trophy} from 'lucide-react';
import {MAPS_INFO} from '../game/catalog';
import type {CombatHudSnapshot} from '../game/three/CombatEngine';
import type {MatchRecord,PlayerProfileState} from '../game/types';
import {countFormat,formatMatchTime,matchRankChange,modeLabel,modeKey,signedFormat} from '../game/careerPresentation';
import {CareerRankCard,CareerXp,LocalCareerNotice} from './CareerPresentation';

export type ResultHud=Pick<CombatHudSnapshot,'mode'|'mapId'|'winnerTeam'|'kills'|'damageDealt'|'scoreA'|'scoreB'|'totalCount'|'aliveCount'>;
interface MatchResultsProps{
  hud:ResultHud;record?:MatchRecord;profile?:PlayerProfileState;
  onPlayAgain:()=>void;onReturnLobby:()=>void;onOpenCareer?:()=>void;
}
export const MatchResults:React.FC<MatchResultsProps>=({hud,record,profile,onPlayAgain,onReturnLobby,onOpenCareer})=>{
  const won=record?.won??hud.winnerTeam==='A';
  const training=hud.mode==='training',isBr=hud.mode.startsWith('br_');
  const rank=matchRankChange(record);
  const isRanked=modeKey(hud.mode)==='br_ranked'||modeKey(hud.mode)==='cs_ranked';
  const stats=[
    {label:'ELIMINATIONS',value:countFormat(record?.kills??hud.kills)},
    {label:'DAMAGE',value:countFormat(record?.damage??hud.damageDealt)},
    {label:'HEADSHOTS',value:record?countFormat(record.headshots):'—'},
    {label:'MATCH TIME',value:formatMatchTime(record?.survivalSec)}
  ];
  return <div className={'match-results '+(won?'victory':'complete')} role="dialog" aria-modal="true" aria-label="Local match results">
    <div className="match-results-panel">
      <header className="match-result-hero">
        <span className="match-result-kicker">COASTAL COMMAND · LOCAL MATCH REPORT</span>
        <div className="match-result-emblem">{won?<Trophy size={40}/>:training?<ShieldCheck size={40}/>:<Award size={40}/>}</div>
        <h1>{training?'TRAINING COMPLETE':won?'VICTORY!':'MATCH OVER'}</h1>
        <p>{modeLabel(hud.mode)} <span>·</span> {record?.map??MAPS_INFO[hud.mapId].name}</p>
        {isBr&&!training?<div className="match-result-score">
          <strong>{won?'WINNER':countFormat(hud.aliveCount)+' / '+countFormat(hud.totalCount)}</strong>
          <span>{won?'Local Battle Royale victory':'Players remaining at match end'}</span>
        </div>:!training&&<div className="match-result-score"><strong>{hud.scoreA} : {hud.scoreB}</strong><span>FINAL TEAM SCORE</span></div>}
      </header>
      <div className="match-result-body">
        <section className="match-result-card">
          <div className="match-result-section-heading"><Sparkles size={16}/><h2>Match performance</h2></div>
          <div className="match-result-stat-grid">{stats.map(s=><div key={s.label}><span>{s.label}</span><strong>{s.value}</strong></div>)}</div>
          <LocalCareerNotice/>
        </section>
        <section className="match-result-card match-result-progress">
          <div className="match-result-section-heading"><Award size={16}/><h2>Career progression</h2></div>
          {record?<div className="match-result-reward-ledger">
            <span><small>ACCOUNT XP</small><strong>{record.xpGained!==undefined?'+'+countFormat(record.xpGained):'—'}</strong></span>
            <span><small>LOCAL GOLD</small><strong>{record.goldGained!==undefined?'+'+countFormat(record.goldGained):'—'}</strong></span>
            <span><small>{rank?rank.mode+' RANK POINTS':'RANK POINTS'}</small><strong className={rank&&rank.delta<0?'negative':''}>{rank?signedFormat(rank.delta):isRanked?'—':'Unranked'}</strong></span>
          </div>:<p className="match-result-saving" role="status"><Clock size={15}/> Saving local match result…</p>}
          {rank&&<div className="match-result-rank-change"><span>{rank.before.tier} · {countFormat(rank.before.points)} RP</span><ArrowRight size={14}/><strong>{rank.after.tier} · {countFormat(rank.after.points)} RP</strong></div>}
          {rank&&<CareerRankCard mode={rank.mode as 'BR'|'CS'} points={rank.after.points}/>}
          {profile&&record&&<CareerXp profile={profile}/>}
        </section>
      </div>
      <footer className="match-result-actions">
        <button type="button" className="match-play-again" onClick={onPlayAgain}><RotateCcw size={17}/> PLAY AGAIN</button>
        {onOpenCareer&&<button type="button" onClick={onOpenCareer}><Award size={17}/> CAREER</button>}
        <button type="button" onClick={onReturnLobby}><Home size={17}/> LOBBY</button>
      </footer>
    </div>
  </div>;
};
