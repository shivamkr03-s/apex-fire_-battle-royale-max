import { ArrowLeft, ArrowRight, Compass, Cpu, Gamepad2, MapPin, Monitor, ShieldCheck, Smartphone } from 'lucide-react';
import { GAME_MODES, MAPS_INFO, type GameModeId, type MapId } from '../game/catalog';
import type { BrSquadMode, SettingsState } from '../game/types';

export function launchDetails(mode:GameModeId,map:MapId,squad:BrSquadMode,settings:SettingsState){
  const route=GAME_MODES.find(item=>item.id===mode)??GAME_MODES[0];
  const region=MAPS_INFO[map];
  return { mode:route.name, compact:mode.startsWith('br_'), map:region.name, region:region.region, description:region.description,
    format:mode.startsWith('br_')?squad.toUpperCase():'LOCAL SESSION',
    quality:settings.graphicsPreset.toUpperCase(),
    controls:({auto:'Auto detect',pc:'Keyboard',touch:'Touch controls'} as const)[settings.controlScheme],
    resolution:settings.resolutionScale?Math.round(settings.resolutionScale*100)+'%':'Preset',
    frameLimit:settings.frameLimit?settings.frameLimit+' FPS':'Display refresh' };
}

export function LaunchIdentity(){
  return <div className="launch-identity"><svg viewBox="0 0 42 38" width="42" height="38" fill="currentColor" aria-hidden="true"><path d="M0 36 21 0l21 36H30L21 19l-5 9h6l4 8Z"/></svg><div><strong>Apex Fire</strong><small>Visual Preview / V4</small></div></div>;
}

export function SessionBrief({details}:{details:ReturnType<typeof launchDetails>}){
  return <div className="launch-brief"><span><MapPin size={17}/><small>Destination</small><strong>{details.map}</strong></span><span><Gamepad2 size={17}/><small>Mode / local bots</small><strong>{details.mode}</strong></span><span><Monitor size={17}/><small>Graphics preference</small><strong>{details.quality}</strong></span><span><Cpu size={17}/><small>Controls</small><strong>{details.controls}</strong></span></div>;
}

export function MatchLoading({details,onReturn,onLow,low}:{details:ReturnType<typeof launchDetails>;onReturn:()=>void;onLow:()=>void;low:boolean}){
  return <section className={'match-launch'+(details.compact?' match-launch-compact':'')} aria-label="Preparing local match">
    <header><LaunchIdentity/><div className="launch-local"><ShieldCheck size={16}/> Local bots</div></header>
    <main className="match-launch-main">
      {!details.compact&&<div className="launch-compass" aria-hidden="true"><Compass size={96} strokeWidth={0.7}/></div>}
      <div role="status" aria-live="polite" className="launch-progress"><div className="launch-kicker"><i/> PREPARING MATCH</div><h1>{details.map}</h1><p>{details.compact?details.mode+' · '+details.format:details.region+' · '+details.mode+' · '+details.format}</p><div className="launch-indeterminate" aria-hidden="true"><span/></div>
        {details.compact?<p className="launch-note">Loading local match…</p>:<p className="launch-note">Creating the local 3D scene. The match opens when its first game-state update arrives; no estimated percentage is available.</p>}
      </div>
      {details.compact?<details className="launch-optional-details"><summary>Match details</summary><SessionBrief details={details}/><p className="launch-note">Render resolution: {details.resolution} · Frame limit: {details.frameLimit}</p><p className="launch-note">Starts when the first game-state update arrives; no estimated percentage.</p></details>:<SessionBrief details={details}/>}
      <div className="launch-actions"><button type="button" onClick={onReturn}><ArrowLeft size={18}/> Return to lobby</button>{!low&&<button type="button" onClick={onLow}><Smartphone size={18}/> Retry on Low <ArrowRight size={17}/></button>}</div>
    </main>
    {!details.compact&&<footer><span>Render resolution: {details.resolution} · Frame limit: {details.frameLimit}</span><span>Local match / No online queue</span></footer>}
  </section>;
}
