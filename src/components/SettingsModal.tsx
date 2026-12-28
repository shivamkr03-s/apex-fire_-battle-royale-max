import {BuildIdentity} from './BuildIdentity';
import React, {useState} from 'react';
import { actions, keyLabel, rebind } from '../game/controls';
import { Sliders, Volume2, X } from 'lucide-react';
import type { ControlScheme, GraphicsPreset } from '../game/catalog';
import type { SettingsState } from '../game/types';
import {TouchCalibration} from './TouchCalibration';
import {MasterAudioControl} from './MasterAudioControl';

interface SettingsModalProps {
  settings: SettingsState;
  onChange: (next: SettingsState) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ settings, onChange, onClose }) => {
  const [editing,setEditing]=useState('');
  const [invalid,setInvalid]=useState(false);
  const sliders = [
    ['fieldOfView','Field of view',55,85,1,64],
    ['shake','Camera shake',0,1,.1,1],
    ['opacity','Touch button opacity',.3,1,.05,1],
    ['bgmVolume','Background music',0,1,.05,.5],
  ] as const;

  return (
    <section role="dialog" aria-labelledby="settings-title" className="launch-settings fixed inset-4 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-[570px] max-h-[94dvh] z-40 bg-slate-950/96 flex flex-col pointer-events-auto shadow-2xl" onKeyDown={e=>{if(e.key==="Escape")onClose()}}>
      <div className="flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-slate-800">
        <div id="settings-title" className="flex items-center gap-2 font-display font-bold text-lg text-white tracking-wider">
          <Sliders className="w-5 h-5 text-amber-400" />
          DEVICE PREFERENCES
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Settings"
          className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 flex flex-col gap-5 overflow-y-auto min-h-0">
        <p className="launch-settings-note">Personalize graphics, controls and audio. Your choices are saved on this device when storage is available.</p>
        {/* Graphics Presets */}
        <div>
          <div className="text-xs font-mono text-slate-400 uppercase mb-2">GRAPHICS QUALITY PRESET</div>
          <div className="launch-settings-presets grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(['low', 'medium', 'high', 'ultra'] as GraphicsPreset[]).map((preset) => (
              <button
                key={preset}
                type="button"
                aria-pressed={settings.graphicsPreset===preset}
                onClick={() => onChange({ ...settings, graphicsPreset: preset })}
                className={`py-2 text-xs font-display font-bold uppercase border cursor-pointer ${
                  settings.graphicsPreset === preset
                    ? 'bg-amber-500 text-slate-950 border-amber-300'
                    : 'bg-slate-900 text-slate-300 hover:text-white border-slate-700'
                }`}
              >
                <strong>{preset}</strong>
                <small>{({low:'Performance',medium:'Balanced',high:'Detail',ultra:'Max detail'})[preset]}</small>
              </button>
            ))}
          </div>
        </div>

        {/* Control Scheme (PC vs Android Virtual Touch HUD) */}
        <div>
          <div className="text-xs font-mono text-slate-400 uppercase mb-2">CONTROL SCHEME</div>
          <div className="grid grid-cols-3 gap-2">
            {([
              { id: 'auto', label: 'AUTO DETECT' },
              { id: 'pc', label: 'PC KEYBOARD' },
              { id: 'touch', label: 'TOUCH' },
            ] as Array<{ id: ControlScheme; label: string }>).map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={settings.controlScheme===c.id}
                onClick={() => onChange({ ...settings, controlScheme: c.id })}
                className={`py-2 text-xs font-display font-bold border cursor-pointer ${
                  settings.controlScheme === c.id
                    ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                    : 'bg-slate-900 text-slate-300 hover:text-white border-slate-700'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <TouchCalibration settings={settings} onChange={onChange}/>

        {/* Sliders */}
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-xs font-mono text-slate-300">
              <span>CAMERA SENSITIVITY</span>
              <span className="tabular-nums">{Math.round(settings.sensitivity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.0}
              step={0.1}
              value={settings.sensitivity}
              onChange={(e) => onChange({ ...settings, sensitivity: Number(e.target.value) })}
              className="accent-amber-400"
            />
          </label>

          <MasterAudioControl settings={settings} onChange={onChange}/>
          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-xs font-mono text-slate-300">
              <span className="flex items-center gap-1"><Volume2 className="w-3.5 h-3.5" /> SFX VOLUME</span>
              <span className="tabular-nums">{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => onChange({ ...settings, sfxVolume: Number(e.target.value) })}
              className="accent-amber-400"
            />
          </label>

          <div className="launch-settings-grid grid grid-cols-2 gap-3 text-xs text-slate-200">
            <label>Bot difficulty
              <select className="block w-full mt-1 bg-slate-800 p-2" value={settings.difficulty??1}
                onChange={e=>onChange({...settings,difficulty:+e.target.value})}>
                {['Recruit','Regular','Veteran','Elite'].map((level,i)=><option key={level} value={i}>{level}</option>)}
              </select>
            </label>
<label>Render resolution
<select className="block w-full mt-1 bg-slate-800 p-2" value={settings.resolutionScale??0} onChange={e=>onChange({...settings,resolutionScale:+e.target.value})}>
{[0,.5,.67,.75,.85,1,1.25].map(n=><option key={n} value={n}>{n?n*100+'%':'Preset'}</option>)}</select></label>

            <label>Match frame limit
              <select className="block w-full mt-1 bg-slate-800 p-2" value={settings.frameLimit??0}
                onChange={e=>onChange({...settings,frameLimit:+e.target.value})}>
                {[0,30,45,60,90,120].map(f=><option key={f} value={f}>{f?f+' FPS':'Display refresh'}</option>)}
              </select>
            </label>
            {sliders.map(([key,title,min,max,step,fallback])=>
              <label key={key}>{title} <span className="float-right text-cyan-200">{key==='fieldOfView'?(settings[key]??fallback)+'°':Math.round((settings[key]??fallback)*100)+'%'}</span>
                <input className="w-full mt-1 accent-amber-400" type="range" min={min} max={max} step={step}
                  value={settings[key]??fallback} onChange={e=>onChange({...settings,[key]:+e.target.value})}/>
              </label>)}
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={settings.telemetry??false} onChange={e=>onChange({...settings,telemetry:e.target.checked})}/>
            Show measured render cadence and device diagnostics during local matches (details in pause menu)
          </label>
          <label className="flex items-start gap-2 text-xs cursor-pointer match-caption-setting">
            <input type="checkbox" checked={settings.matchCaptions??false} onChange={e=>onChange({...settings,matchCaptions:e.target.checked})}/>
            <span><strong>Local match event captions</strong><small>Text and screen-reader announcements for visible match stages, condition and interaction changes. Recent events appear in the pause menu; this is not audio detection.</small></span>
          </label>
          <details className="text-xs bg-slate-900 p-3">
            <summary className="cursor-pointer font-bold">LOCAL MATCH KEYBOARD CONTROLS</summary>
            <p className="text-slate-300 my-2">{invalid ? 'Choose a letter, digit, Tab, left Shift or Space. P and browser shortcuts are reserved.' : 'Click an action and press a key. Conflicting controls swap. Escape cancels.'}</p>
            <div className="grid grid-cols-2 gap-1">
              {Object.entries(actions).map(([code,name])=>
                <button key={code} type="button" className="text-left bg-slate-800 p-2 cursor-pointer hover:bg-slate-700"
                  onClick={()=>{setEditing(code);setInvalid(false);}}
                  onBlur={()=>{setEditing('');setInvalid(false);}}
                  onKeyDown={e=>{
                    if(editing!==code)return;
                    e.preventDefault();
                    e.stopPropagation();
                    if(e.code==='Escape'){setEditing('');setInvalid(false);return;}
                    if(e.altKey||e.metaKey||e.ctrlKey||e.code==='KeyP'||!/^(Key[A-Z]|Digit[0-9]|Tab|Space|ShiftLeft)$/.test(e.code)){setInvalid(true);return;}
                    onChange({...settings,bindings:rebind(settings.bindings,code,e.code)});
                    setEditing('');setInvalid(false);
                  }}>
                  {name}<b className="float-right text-amber-300">{editing===code?'Press key':keyLabel(settings.bindings,code)}</b>
                </button>)}
            </div>
            <button type="button" className="mt-3 cursor-pointer text-cyan-300" onClick={()=>onChange({...settings,bindings:{}})}>Restore defaults</button>
          </details>
          {/* Auto-Fire Option */}
          <div className="flex items-center justify-between bg-slate-900 border border-slate-800 px-3 py-2.5">
            <div>
              <div className="text-xs font-display font-bold text-white">AUTO-FIRE ON ENEMY LOCK</div>
              <div className="text-[11px] text-slate-400">Automatically fires when crosshair aims at a visible enemy</div>
            </div>
            <button
              type="button"
              onClick={() => onChange({ ...settings, autoFire: !settings.autoFire })}
              className={`px-4 py-1.5 text-xs font-display font-bold border cursor-pointer ${
                settings.autoFire
                  ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                  : 'bg-slate-800 text-slate-300 border-slate-600'
              }`}
            >
              {settings.autoFire ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
        <BuildIdentity/>
      </div>
    </section>
  );
};

