import {Volume2,VolumeX} from 'lucide-react';
import type {SettingsState} from '../game/types';
export function MasterAudioControl({settings,onChange}:{settings:SettingsState;onChange:(next:SettingsState)=>void}){
 const muted=settings.audioMuted??false,level=settings.masterVolume??1;
 const Icon=muted||level===0?VolumeX:Volume2;
 return <fieldset className="grid gap-2 rounded border border-cyan-900/80 bg-slate-900/80 p-3 text-left">
  <legend className="px-1 text-[10px] font-mono uppercase tracking-wider text-cyan-300">Master audio</legend>
  <label className="flex flex-col gap-1 text-xs text-slate-200">
   <span className="flex items-center justify-between"><span className="flex gap-1 items-center"><Icon className="w-4 h-4"/> Master volume</span><strong>{Math.round(level*100)}%</strong></span>
   <input aria-label="Master volume" type="range" className="w-full accent-amber-400" min={0} max={1} step={.05} value={level} onChange={e=>onChange({...settings,masterVolume:Number(e.target.value)})}/>
  </label>
  <button type="button" aria-label="Mute all audio" aria-pressed={muted} onClick={()=>onChange({...settings,audioMuted:!muted})} className={'min-h-10 flex items-center justify-center rounded border px-2 py-1 text-xs font-bold cursor-pointer '+(muted?'border-amber-400 text-amber-200 bg-amber-950/70':'border-cyan-800 bg-slate-950 text-cyan-200')}>{muted?'Muted · unmute':'Mute all audio'}</button>
  <small className="text-slate-400 text-[10px]">{muted?'All audio muted. Saved volume levels are kept.':level===0?'Master volume is zero. Individual sliders are kept.':'Controls music and effects together. Individual sliders stay independent.'}</small>
 </fieldset>;
}
