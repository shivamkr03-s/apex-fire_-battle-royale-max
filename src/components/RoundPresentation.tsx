import { ChevronRight, Clock3, Flag, Users } from 'lucide-react';
import type { CombatHudSnapshot } from '../game/three/CombatEngine';
import type { GameModeId,FriendEntry } from '../game/catalog';
import type { BrSquadMode } from '../game/types';

type StageSnapshot=Pick<CombatHudSnapshot,'mode'|'round'|'phase'|'scoreA'|'scoreB'|'phaseRemaining'|'roundTimer'|'bannerText'>;
export function roundStage(hud:StageSnapshot){
 const target=hud.mode==='lone_wolf'?5:4;
 const intermission=hud.phase==='round_end',buy=hud.phase==='buy';
 const remaining=buy||intermission?hud.phaseRemaining:hud.roundTimer;
 const winner=intermission?(hud.bannerText==='ROUND VICTORY!'?'A':hud.bannerText==='ROUND DEFEAT'?'B':null):null;
 return {target,phaseText:buy?'PREPARATION':intermission?'ROUND COMPLETE':hud.phase==='match_end'?'MATCH COMPLETE':'LIVE ROUND',
  timer:remaining===undefined?null:Math.max(0,Math.ceil(remaining)),winner,intermission};
}
export function localParty(mode:GameModeId,brSquadMode:BrSquadMode,selected:FriendEntry[]){
 const capacity=mode.startsWith('br_')?({solo:1,duo:2,squad:4} as const)[brSquadMode]:mode.startsWith('cs_')?4:1;
 const assigned=selected.slice(0,capacity-1);
 return {capacity,assigned,automatic:Math.max(0,capacity-1-assigned.length),reserve:selected.slice(capacity-1)};
}
export function formatRoundClock(seconds:number|null){return seconds===null?'—':Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');}
function ScoreTrack({count,target,team}:{count:number;target:number;team:'A'|'B'}){
 return <div className={'round-track round-team-'+team} aria-label={(team==='A'?'Your team':'Opponent')+' '+count+' of '+target+' wins'}>
  <strong>{count}</strong><div aria-hidden="true">{Array.from({length:target},(_,i)=><i key={i} className={i<count?'won':''}/>)}</div></div>;
}
export function RoundScore({hud}:{hud:StageSnapshot}){
 const stage=roundStage(hud);
 return <section className="round-score" aria-label="Local round scoreboard">
  <ScoreTrack count={hud.scoreA} target={stage.target} team="A"/>
  <div className="round-score-clock"><span>R{hud.round} · {stage.phaseText}</span><strong aria-label="Round phase time">{formatRoundClock(stage.timer)}</strong></div>
  <ScoreTrack count={hud.scoreB} target={stage.target} team="B"/>
 </section>;
}
export function RoundIntermission({hud}:{hud:StageSnapshot}){
 const stage=roundStage(hud);
 if(!stage.intermission)return null;
 return <section className={'round-intermission '+(stage.winner==='A'?'is-victory':stage.winner==='B'?'is-defeat':'')} aria-label="Local round complete">
  <div className="round-intermission-card">
    <span className="round-intermission-kicker"><Flag size={16}/> ROUND {hud.round} / LOCAL BOT MATCH</span>
    <h2 role="status">{stage.winner==='A'?'Round won':stage.winner==='B'?'Round lost':'Round complete'}</h2>
    <div className="round-intermission-score"><ScoreTrack count={hud.scoreA} target={stage.target} team="A"/><span>FIRST TO {stage.target}</span><ScoreTrack count={hud.scoreB} target={stage.target} team="B"/></div>
    <p><ChevronRight size={18}/> Round {hud.round+1} next {stage.timer===null?'': '· '+stage.timer+'s'}</p>
  </div>
 </section>;
}
export function PartySummary({mode,squad,selected}:{mode:GameModeId;squad:BrSquadMode;selected:FriendEntry[]}){
 const roster=localParty(mode,squad,selected);
 return <div className="party-summary"><span><Users size={16}/> Local party · {roster.capacity} player slots</span>
   <small>You + {roster.assigned.length} selected bot{roster.assigned.length===1?'':'s'} + {roster.automatic} auto-filled bot{roster.automatic===1?'':'s'}</small>
   {roster.reserve.length>0&&<small>{roster.reserve.length} selected bot{roster.reserve.length===1?'':'s'} held in reserve for a larger team.</small>}
   {roster.capacity===1&&<small>This route has no allied bots. Choose a larger team to deploy with them.</small>}
 </div>;
}
export function PreparationClock({hud}:{hud:StageSnapshot}){
 const stage=roundStage(hud);
 return <span className="round-prep-clock"><Clock3 size={15}/>{stage.timer===null?'Preparing':stage.timer+'s remaining'}</span>;
}
