import {currentArenaEndpoint} from '../game/networking/endpoint';
import {MapViewer} from './MapViewer';
import React, {useRef,useState} from 'react';
import {Check,ChevronLeft,ChevronRight,Compass,Crosshair,Eye,Flag,MapPin,Plane,Shield,Target,Users,X} from 'lucide-react';
import {GAME_MODES,MAPS_INFO,type GameModeId,type MapId,type GraphicsPreset} from '../game/catalog';
import {districts,isIsland,islandRadius} from '../game/mapCartography';
import {IslandChart} from './IslandChart';

interface ModeSelectModalProps{
  selectedMode:GameModeId;
  selectedMap:MapId;
  graphicsPreset:GraphicsPreset;
  onSelect:(mode:GameModeId,map:MapId)=>void;
  onClose:()=>void;
  onLaunchCustomRoom:(map:MapId)=>void;
}
type Mode=typeof GAME_MODES[number];
const modes=GAME_MODES.filter(m=>m.id!=='custom');
const primaryModes=modes.filter(m=>m.id==='br_ranked'||m.id==='cs_ranked').sort((a,b)=>a.id==='br_ranked'?-1:b.id==='br_ranked'?1:0);
const secondaryModes=modes.filter(m=>m.id!=='br_ranked'&&m.id!=='cs_ranked');

/** Preserve the same playable mode/map restrictions and default selections as V3. */
export function compatibleMapsForMode(mode:GameModeId):MapId[]{
  return (Object.keys(MAPS_INFO) as MapId[]).filter(id=>(mode.startsWith('br_')||mode==='training')===isIsland(id));
}
export function defaultModeSelection(mode:GameModeId):[GameModeId,MapId]{
  return [mode,GAME_MODES.find(m=>m.id===mode)!.defaultMap];
}
export function nextPreviewMap(mode:GameModeId,shown:MapId,direction:1|-1):MapId{
  const maps=compatibleMapsForMode(mode),index=maps.indexOf(shown);
  return maps[(Math.max(index,0)+direction+maps.length)%maps.length];
}
export function shownPreview(mode:GameModeId,selected:MapId,preview:MapId|null):MapId{
  return preview&&compatibleMapsForMode(mode).includes(preview)?preview:selected;
}
const modeTitle=(m:Mode)=>m.id==='br_ranked'?'BR Ranked':m.id==='cs_ranked'?'CS Ranked':m.name;
const modeBadge=(m:Mode)=>m.id==='cs_ranked'?'4V4':m.badge;
const modeNote=(m:Mode)=>m.id==='training'?'PRACTICE · NO RANK':m.id.endsWith('ranked')?'LOCAL RANKED':m.id==='lone_wolf'?'LOCAL DUEL':'LOCAL CASUAL';
const modeFormat=(m:Mode)=>m.id.startsWith('br_')?'50 combatants · bot match':m.id.startsWith('cs_')?'4v4 · local squads':m.id==='lone_wolf'?'1v1 · local opponent':'Free range · local practice';

function ModeEmblem({mode}:{mode:GameModeId}){
  const Icon=mode.startsWith('br_')?Plane:mode.startsWith('cs_')?Shield:mode==='training'?Target:Crosshair;
  // Original abstract insignia, explicitly decorative; never a fake match screenshot.
  return <div className="mode-emblem" aria-hidden="true">
    <svg viewBox="0 0 100 100" fill="none">
      <path d="M50 5 91 29v42L50 95 9 71V29Z" stroke="currentColor" strokeWidth="1.5"/>
      <path d="m50 13 34 20v34L50 87 16 67V33Z" stroke="currentColor" strokeOpacity=".35"/>
      <path d="M8 50H23m54 0h15M50 6V21m0 58v15" stroke="currentColor" strokeWidth="2"/>
      <circle cx="50" cy="50" r="30" stroke="currentColor" strokeDasharray="2 4" strokeOpacity=".5"/>
    </svg>
    <Icon size={38} strokeWidth={1.8}/>
  </div>;
}
function ModeCard({mode,active,primary,image,onSelect}:{mode:Mode;active:boolean;primary?:boolean;image?:string;onSelect:()=>void}){
  return <button type="button" aria-pressed={active} onClick={onSelect} data-mode-id={mode.id}
    className={'mode-card'+(primary?' mode-card-primary':'')+(active?' active':'')} style={{'--mode-card-accent':mode.accent} as React.CSSProperties}>
    {image?<img className="mode-card-backdrop" src={image} alt="" aria-hidden="true"/>:<ModeEmblem mode={mode.id}/>}
    <span className="mode-card-top"><span>{modeNote(mode)}</span><span>{modeBadge(mode)}</span></span>
    <span className="mode-card-main"><strong>{modeTitle(mode)}</strong><small>{modeFormat(mode)}</small></span>
    <span className="mode-card-foot"><span>{MAPS_INFO[mode.defaultMap].name}</span>{active&&<span className="mode-selected"><Check size={11}/> SELECTED</span>}</span>
  </button>;
}
function ChartView({id,expanded=false}:{id:MapId;expanded?:boolean}){
  return <svg viewBox="0 0 96 96" role="img" aria-label={MAPS_INFO[id].name+' terrain chart'} className="mode-chart">
    <IslandChart id={id} expanded={expanded}/>
  </svg>;
}
function MapCard({id,active,previewed,image,onSelect,onPreview}:{id:MapId;active:boolean;previewed:boolean;image?:string;onSelect:()=>void;onPreview:()=>void}){
  const info=MAPS_INFO[id];
  return <article className={'mode-map-card'+(active?' active':'')+(previewed?' previewed':'')} data-map-id={id}>
    <button type="button" className="mode-map-main" aria-pressed={active} onClick={onSelect}>
      <div className="mode-map-visual">
        {image?<img src={image} alt={info.name+' actual 3D preview'}/>:isIsland(id)?<ChartView id={id}/>:<div className="mode-arena-symbol" aria-hidden="true"><Crosshair size={35}/><span>ARENA</span></div>}
        <span className="mode-map-source">{image?'3D SNAPSHOT':isIsland(id)?'TERRAIN CHART':'SELECT FOR 3D'}</span>
        {active&&<span className="mode-map-selected"><Check size={12}/> SELECTED</span>}
      </div>
      <div className="mode-map-info"><span><MapPin size={11}/>{info.region}</span><strong>{info.name}</strong><p>{info.description}</p></div>
    </button>
    <button type="button" className="mode-map-preview" aria-label={'Preview '+info.name} aria-pressed={previewed} onClick={onPreview}><Eye size={13}/> {previewed?'PREVIEWING':'PREVIEW WITHOUT SELECTING'}</button>
  </article>;
}
function ChartSummary({id,selected}:{id:MapId;selected:boolean}){
  return <div className="mode-chart-summary"><ChartView id={id}/><strong>{MAPS_INFO[id].name}</strong>
    <small>{selected?'SELECTED MAP':'PREVIEW MAP'} · {(islandRadius(id)*2/1000).toFixed(2)} km · {districts(id).length} labeled locations</small>
  </div>;
}

export const ModeSelectModal:React.FC<ModeSelectModalProps>=({selectedMode,selectedMap,graphicsPreset,onSelect,onClose,onLaunchCustomRoom})=>{
  const [images,setImages]=useState(new Map<MapId,string>());
  const [previewMap,setPreviewMap]=useState<MapId|null>(null);
  const [view,setView]=useState<'3d'|'chart'|'compare'>('3d');
  const inspector=useRef<HTMLElement>(null);
  const offline=currentArenaEndpoint()===null;
  const maps=compatibleMapsForMode(selectedMode),shown=shownPreview(selectedMode,selectedMap,previewMap);
  const previewOnly=shown!==selectedMap,island=isIsland(shown);
  const canCompare=previewOnly&&island&&isIsland(selectedMap);
  const isCompare=view==='compare'&&canCompare,isChart=view==='chart'&&island;
  const mode=GAME_MODES.find(m=>m.id===selectedMode)!;
  const selectMode=(id:GameModeId)=>{setPreviewMap(null);setView('3d');onSelect(...defaultModeSelection(id));};
  const selectMap=(id:MapId)=>{setPreviewMap(null);setView('3d');onSelect(selectedMode,id);};
  const preview=(id:MapId,scroll=false)=>{setPreviewMap(id);if(!isIsland(id))setView('3d');
    if(scroll&&typeof window!=='undefined'&&window.innerWidth<720&&window.innerHeight>window.innerWidth)inspector.current?.scrollIntoView({block:'nearest',behavior:'auto'});
  };
  return <div className={'mode-shell'+(selectedMode.startsWith('br_')?' mode-shell-compact':'')} role="dialog" aria-modal="true" aria-labelledby="mode-title">
    <header className="mode-header"><div><span className="mode-kicker"><Compass size={13}/> APEX FIRE · FIELD COMMAND</span><h2 id="mode-title">Choose your battlefield</h2>
      {!selectedMode.startsWith('br_')&&<p>Local gameplay · Mode and map selection</p>}</div>
      <div className="mode-header-actions"><span className="mode-offline"><i/>{offline?'LOCAL BOT PLAY':'LOCAL MODES · ARENA AVAILABLE'}</span>
        <button type="button" aria-label="Close Mode Selection" onClick={onClose} className="mode-close"><X size={19}/></button>
      </div>
    </header>
    <div className="mode-body">
      <section className="mode-board" aria-label="Game modes and maps">
        <div className="mode-section-heading"><div><span>01 / PLAYLIST</span><h3>Ranked battles</h3></div><small>Local progression</small></div>
        <div className="mode-primary-grid">{primaryModes.map(m=><ModeCard key={m.id} mode={m} active={m.id===selectedMode} primary image={images.get(m.defaultMap)} onSelect={()=>selectMode(m.id)}/>)}</div>
        <div className="mode-section-heading secondary"><div><span>02 / OPEN PLAY</span><h3>More modes</h3></div><small>Practice or casual</small></div>
        <div className="mode-secondary-grid">{secondaryModes.map(m=><ModeCard key={m.id} mode={m} active={m.id===selectedMode} image={images.get(m.defaultMap)} onSelect={()=>selectMode(m.id)}/>)}</div>
        <div className="mode-section-heading secondary"><div><span>03 / TERRAIN</span><h3>{selectedMode.startsWith('br_')||selectedMode==='training'?'Island maps':'Arena maps'}</h3></div><small>{maps.length} playable maps</small></div>
        <div className="mode-map-grid">{maps.map(id=><MapCard key={id} id={id} active={id===selectedMap} previewed={id===shown}
          image={images.get(id)} onSelect={()=>selectMap(id)} onPreview={()=>preview(id,true)}/>)}</div>
      </section>
      <aside className="mode-inspector" ref={inspector} aria-label="Map preview">
        <div className="mode-inspector-title"><div><span>MISSION BRIEF / MAP INSPECTOR</span><h3>{MAPS_INFO[shown].name}</h3><p>{MAPS_INFO[shown].region}</p></div>
          <div className={'mode-preview-state'+(previewOnly?' pending':'')} aria-live="polite">{previewOnly?'PREVIEW ONLY':'SELECTED'}</div>
        </div>
        <div className="mode-preview-nav"><button type="button" aria-label="Previous map preview" onClick={()=>preview(nextPreviewMap(selectedMode,shown,-1))}><ChevronLeft size={15}/></button>
          <span>MAP {maps.indexOf(shown)+1} / {maps.length}</span><button type="button" aria-label="Next map preview" onClick={()=>preview(nextPreviewMap(selectedMode,shown,1))}><ChevronRight size={15}/></button>
        </div>
        <div className="mode-preview-tabs">
          <button type="button" aria-pressed={!isCompare&&!isChart} onClick={()=>setView('3d')}>3D VIEW</button>
          {island&&<button type="button" aria-pressed={isChart} onClick={()=>setView('chart')}>TERRAIN CHART</button>}
          {canCompare&&<button type="button" aria-pressed={isCompare} onClick={()=>setView('compare')}>COMPARE MAPS</button>}
        </div>
        {isCompare?<section className="mode-comparison" aria-label="Map comparison"><ChartSummary id={selectedMap} selected/><ChartSummary id={shown} selected={false}/><p>Actual terrain and road charts, not gameplay screenshots.</p></section>:
        isChart?<section className="mode-large-chart"><ChartView id={shown} expanded/><small>Actual terrain, roads and district coordinates</small></section>:
        <div className="mode-live-view"><MapViewer key={shown} id={shown} preset={graphicsPreset} update={setImages}/></div>}
        {selectedMode.startsWith('br_')?<details className="mode-map-brief mode-map-disclosure"><summary>Map details</summary><strong>{MAPS_INFO[shown].description}</strong>{island&&<small>{(islandRadius(shown)*2/1000).toFixed(2)} km map diameter · {districts(shown).length} chart labels</small>}</details>:<div className="mode-map-brief"><strong>{MAPS_INFO[shown].description}</strong>{island&&<small>{(islandRadius(shown)*2/1000).toFixed(2)} km map diameter · {districts(shown).length} chart labels</small>}</div>}
        {previewOnly&&<div className="mode-preview-actions"><button type="button" className="mode-apply-preview" onClick={()=>selectMap(shown)}><Check size={15}/> USE THIS MAP</button>
          <button type="button" onClick={()=>{setPreviewMap(null);setView('3d');}}>RETURN TO SELECTED</button></div>}
        <div className="mode-info-panel">
          <span><Users size={15}/> {offline?'OFFLINE PLAY':'ONLINE ARENA'}</span>
          {offline?<><p>All modes play locally with bots. Training Ground is practice; rank statistics are not affected. Solo, Duo and Squad are set in the lobby.</p><small>For private rooms and real opponents, start the server from the full project.</small></>:<>
            <p>Local modes use bots. The separate Online Arena lets you join a real opponent in a quick duel or share a private room.</p>
            <button type="button" onClick={()=>onLaunchCustomRoom('mill_yard')}>OPEN ONLINE ARENA</button>
          </>}
        </div>
      </aside>
    </div>
    <footer className="mode-footer"><div><span><Flag size={13}/> CURRENT SELECTION</span><strong>{modeTitle(mode)} <i/> {MAPS_INFO[selectedMap].name}</strong></div>
      <button type="button" onClick={onClose} className="mode-confirm"><Check size={17}/> CONFIRM SELECTION</button>
    </footer>
  </div>;
};
