import {isInsideSafeZone} from './rules';
import type {CombatHudSnapshot} from './three/CombatEngine';

export type CaptionKind='stage'|'condition'|'interaction';
export type MatchCaption={id:number;kind:CaptionKind;text:string};
export type CaptionSnapshot=Pick<CombatHudSnapshot,'mode'|'mapId'|'phase'|'round'|'hp'|'maxHp'|'isKnocked'|'inVehicle'|'healChannel'|'safeZone'|'playerPos'|'winnerTeam'|'bannerText'>;
type Observation={phase:CaptionSnapshot['phase'];round:number;health:'normal'|'critical'|'knocked'|'depleted';vehicle:boolean;heal:'bandage'|'medkit'|null;zone:'outside'|'inside'|null;shrinking:boolean;zonePhase:number};
function observe(s:CaptionSnapshot,last?:Observation):Observation{
 const ratio=s.maxHp>0?s.hp/s.maxHp:1;
 const health=s.isKnocked?'knocked':s.hp<=0?'depleted':ratio<=.25||(last?.health==='critical'&&ratio<.35)?'critical':'normal';
 const zone=s.mode.startsWith('br_')&&s.phase==='active'?(isInsideSafeZone(s.playerPos.x,s.playerPos.z,s.safeZone)?'inside':'outside'):null;
 return {phase:s.phase,round:s.round,health,vehicle:s.inVehicle,heal:s.healChannel?.kind??null,zone,shrinking:s.safeZone.shrinking,zonePhase:s.safeZone.phase};
}
function stageText(s:CaptionSnapshot,last?:Observation){
 switch(s.phase){
  case 'plane':return 'Transport underway.';
  case 'freefall':return 'Free fall started.';
  case 'parachuting':return 'Parachute open.';
  case 'buy':return 'Round '+s.round+' preparation.';
  case 'active':return s.mode==='training'?'Local training active.':s.mode.startsWith('br_')&&last&&(last.phase==='freefall'||last.phase==='parachuting')?'Landed. Local match active.':s.mode.startsWith('br_')?'Local battle royale active.':'Round '+s.round+' active.';
  case 'round_end':return s.bannerText==='ROUND VICTORY!'?'Round '+s.round+' won.':s.bannerText==='ROUND DEFEAT'?'Round '+s.round+' lost.':'Round '+s.round+' complete.';
  case 'match_end':return s.winnerTeam==='A'?'Local match won.':s.winnerTeam==='B'?'Local match lost.':'Local match complete.';
 }
}
export class MatchCaptionTracker {
 private previous?:Observation;
 private route?:string;
 private sequence=0;
 private readonly items:MatchCaption[]=[];
 get history(){return [...this.items];}
 update(s:CaptionSnapshot):MatchCaption[]{
  const route=s.mode+'/'+s.mapId;
  if(this.route!==route){this.route=route;this.previous=undefined;this.items.length=0;}
  const previous=this.previous,now=observe(s,previous),added:MatchCaption[]=[];
  const add=(kind:CaptionKind,text:string)=>{added.push({id:++this.sequence,kind,text});};
  if(!previous||previous.phase!==now.phase||previous.round!==now.round)add('stage',stageText(s,previous));
  if(previous?.health!==now.health){
   if(now.health==='critical')add('condition','Health critical.');
   if(now.health==='knocked')add('condition','Knocked down.');
   if(now.health==='depleted')add('condition','Health depleted.');
   if(now.health==='normal'&&previous&&(previous.health==='depleted'||previous.health==='knocked'))add('condition',s.mode==='training'?'Training avatar restored.':'Avatar recovered.');
  }
  if(previous&&previous.vehicle!==now.vehicle)add('interaction',now.vehicle?'Vehicle entered.':'Vehicle exited.');
  if(previous?.heal!==now.heal){
   if(now.heal)add('interaction','Healing started.');
   else if(previous?.heal)add('interaction','Healing ended.');
  }
  if(now.zone==='outside'&&previous?.zone!=='outside')add('condition','Outside current zone.');
  if(now.zone==='inside'&&previous?.zone==='outside')add('condition','Returned inside current zone.');
  if(now.zone!==null&&now.shrinking&&(!previous?.shrinking||previous.zonePhase!==now.zonePhase))add('condition','Zone phase '+now.zonePhase+' is shrinking.');
  this.previous=now;
  if(added.length){this.items.push(...added);if(this.items.length>8)this.items.splice(0,this.items.length-8);}
  return added;
 }
}
