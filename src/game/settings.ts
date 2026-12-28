import type {HudControlKey,HudLayoutConfig,SettingsState} from './types';
import type {ControlScheme,GraphicsPreset} from './catalog';
import {normalizeHudSlots,HUD_CONTROLS,defaultHudControl} from './hudLayoutPresets';
export const SETTINGS_STORAGE_KEY='apex_fire_settings_v1';
const KEYS=HUD_CONTROLS;
export const DEFAULT_HUD_LAYOUT=Object.fromEntries(KEYS.map(key=>[key,{dx:0,dy:0,scale:1}])) as HudLayoutConfig;
export function defaultSettings(device:{cores?:number;touch?:boolean}={}):SettingsState{
 const cores=Number.isFinite(device.cores)&&device.cores!>0?device.cores!:8;
 return {graphicsPreset:cores<=4?'low':device.touch?'medium':'high',controlScheme:'auto',sensitivity:1,joystickMode:'fixed',vehicleControlMode:'stick',joystickDeadZone:.12,joystickResponse:'linear',touchLookScale:1,invertTouchLookY:false,masterVolume:1,audioMuted:false,sfxVolume:.7,bgmVolume:.5,autoFire:false,matchCaptions:false,frameLimit:device.touch?60:0,hudLayout:Object.fromEntries(KEYS.map(key=>[key,{...DEFAULT_HUD_LAYOUT[key]}])) as HudLayoutConfig};
}
const asObject=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
const number=(v:unknown,min:number,max:number,fallback:number)=>typeof v==='number'&&Number.isFinite(v)?Math.min(max,Math.max(min,v)):fallback;
const optionalNumber=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.min(max,Math.max(min,v)):undefined;
const choices=<T extends string|number>(v:unknown,allowed:readonly T[],fallback:T)=>allowed.includes(v as T)?v as T:fallback;
const codePattern=/^(?:Key[A-Z]|Digit[0-9]|Arrow(?:Up|Down|Left|Right)|Numpad[A-Za-z0-9]+|F(?:[1-9]|1[0-2])|Space|Tab|Enter|Escape|Backspace|Delete|Home|End|PageUp|PageDown|Insert|Shift(?:Left|Right)|Control(?:Left|Right)|Alt(?:Left|Right)|Meta(?:Left|Right)|Backquote|Minus|Equal|Bracket(?:Left|Right)|Backslash|Semicolon|Quote|Comma|Period|Slash|CapsLock)$/;
export function sanitizeSettings(raw:unknown,fallback:SettingsState=defaultSettings()):SettingsState{
 const s=asObject(raw),layout=asObject(s.hudLayout),hudLayout={} as HudLayoutConfig;
 for(const key of KEYS){const v=asObject(layout[key]),d=fallback.hudLayout[key]??defaultHudControl(),opacity=optionalNumber(v.opacity,.3,1);hudLayout[key]={dx:number(v.dx,-2000,2000,d.dx),dy:number(v.dy,-2000,2000,d.dy),scale:number(v.scale,.7,1.45,d.scale),...(opacity===undefined?{}:{opacity})};}
 const bindings:Record<string,string>={};for(const [key,value] of Object.entries(asObject(s.bindings)).slice(0,64))if(codePattern.test(key)&&typeof value==='string'&&codePattern.test(value))bindings[key]=value;
 return {graphicsPreset:choices<GraphicsPreset>(s.graphicsPreset,['low','medium','high','ultra'],fallback.graphicsPreset),controlScheme:choices<ControlScheme>(s.controlScheme,['auto','pc','touch'],fallback.controlScheme),sensitivity:number(s.sensitivity,.4,2,fallback.sensitivity),joystickMode:choices(s.joystickMode,['fixed','dynamic'] as const,fallback.joystickMode??'fixed'),vehicleControlMode:choices(s.vehicleControlMode,['stick','split'] as const,fallback.vehicleControlMode??'stick'),joystickDeadZone:number(s.joystickDeadZone,0,.35,fallback.joystickDeadZone??.12),joystickResponse:choices(s.joystickResponse,['precision','linear','quick'] as const,fallback.joystickResponse??'linear'),touchLookScale:number(s.touchLookScale,.5,1.8,fallback.touchLookScale??1),invertTouchLookY:typeof s.invertTouchLookY==='boolean'?s.invertTouchLookY:fallback.invertTouchLookY??false,masterVolume:number(s.masterVolume,0,1,fallback.masterVolume??1),audioMuted:typeof s.audioMuted==='boolean'?s.audioMuted:fallback.audioMuted??false,sfxVolume:number(s.sfxVolume,0,1,fallback.sfxVolume),bgmVolume:number(s.bgmVolume,0,1,fallback.bgmVolume),autoFire:typeof s.autoFire==='boolean'?s.autoFire:fallback.autoFire,hudLayout,hudLayoutSlots:normalizeHudSlots(s.hudLayoutSlots,hudLayout),
 difficulty:typeof s.difficulty==='number'?choices(s.difficulty,[0,1,2,3],fallback.difficulty??1):fallback.difficulty,fieldOfView:optionalNumber(s.fieldOfView,55,85),shake:optionalNumber(s.shake,0,1),telemetry:typeof s.telemetry==='boolean'?s.telemetry:fallback.telemetry,matchCaptions:typeof s.matchCaptions==='boolean'?s.matchCaptions:fallback.matchCaptions??false,opacity:optionalNumber(s.opacity,.3,1),bindings,frameLimit:choices(s.frameLimit,[0,30,45,60,90,120],fallback.frameLimit??0),resolutionScale:choices(s.resolutionScale,[0,.5,.67,.75,.85,1,1.25],fallback.resolutionScale??0)};
}
export function loadSavedSettings():SettingsState{
 const fallback=defaultSettings(typeof navigator==='undefined'?{}:{cores:navigator.hardwareConcurrency,touch:navigator.maxTouchPoints>0});
 if(typeof window==='undefined')return fallback;
 try{return sanitizeSettings(JSON.parse(window.localStorage.getItem(SETTINGS_STORAGE_KEY)||'null'),fallback);}catch{return fallback;}
}
