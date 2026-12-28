import type {HudControlKey,HudControlPos,HudLayoutConfig,HudLayoutSlots,SettingsState} from './types';
import {boundedDrag,dragBounds,type Rect} from './touchInput';
const legacy=['joystick','fire','scope','jump','crouch','reload'] as const;
const v2=[...legacy,'bag','barrier','medkit','bandage','skill','map'] as const;
const v3=[...v2,'run'] as const;
export const HUD_CONTROLS:readonly HudControlKey[]=[...v3,'slots','vitals'];
export const HUD_CONTROL_NAMES:Record<HudControlKey,string>={joystick:'Movement',fire:'Fire',scope:'Aim',jump:'Jump',crouch:'Crouch',reload:'Reload',bag:'Backpack',barrier:'Flux wall',medkit:'Medkit',bandage:'Bandage',skill:'Skill',map:'Tactical map',run:'Run',slots:'Weapon slots',vitals:'Health / armor'};
export const HUD_LAYOUT_SCHEMA='apex-hud-v4';
export const defaultHudControl=():HudControlPos=>({dx:0,dy:0,scale:1});
const object=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
export const cloneHudLayout=(layout:HudLayoutConfig):HudLayoutConfig=>Object.fromEntries(HUD_CONTROLS.map(k=>[k,{...(layout[k]??defaultHudControl())}])) as HudLayoutConfig;
const inRange=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;

/** Old complete six-control exports and saved slots remain usable, with new
 * utility controls defaulting in place. V2 requires twelve, V3 thirteen, and V4 all fifteen controls. */
export function validHudLayout(input:unknown,allowLegacy=true,allowV2=false,allowV3=false):HudLayoutConfig|null{
 const src=object(input),out={} as HudLayoutConfig;
 for(const key of HUD_CONTROLS){
  if(!(key in src)&&((allowLegacy&&!legacy.includes(key as typeof legacy[number]))||(allowV2&&!v2.includes(key as typeof v2[number]))||(allowV3&&!v3.includes(key as typeof v3[number])))){out[key]=defaultHudControl();continue;}
  const pos=object(src[key]),{dx,dy,scale,opacity}=pos;
  if(!inRange(dx,-2000,2000)||!inRange(dy,-2000,2000)||!inRange(scale,.7,1.45)
    ||(opacity!==undefined&&!inRange(opacity,.3,1)))return null;
  out[key]={dx,dy,scale,...(opacity===undefined?{}:{opacity})};
 }
 return out;
}
export function normalizeHudSlots(raw:unknown,current:HudLayoutConfig):HudLayoutSlots{
 if(!Array.isArray(raw))return [cloneHudLayout(current),null,null];
 return [validHudLayout(raw[0]),validHudLayout(raw[1]),validHudLayout(raw[2])];
}
export function saveHudSlot(settings:SettingsState,slot:0|1|2):SettingsState{
 const slots=normalizeHudSlots(settings.hudLayoutSlots,settings.hudLayout);
 slots[slot]=cloneHudLayout(settings.hudLayout);
 return {...settings,hudLayoutSlots:slots};
}
export function applyHudLayout(settings:SettingsState,preview:HudLayoutConfig):SettingsState{
 return {...settings,hudLayout:cloneHudLayout(preview)};
}
export function exportHudLayout(layout:HudLayoutConfig){
 return JSON.stringify({format:HUD_LAYOUT_SCHEMA,layout:cloneHudLayout(layout)},null,2);
}
export function importHudLayout(text:string):HudLayoutConfig|null{
 if(text.length>12000)return null;
 try{const p=object(JSON.parse(text));return p.format===HUD_LAYOUT_SCHEMA?validHudLayout(p.layout,false):p.format==='apex-hud-v3'?validHudLayout(p.layout,false,false,true):p.format==='apex-hud-v2'?validHudLayout(p.layout,false,true):p.format==='apex-hud-v1'?validHudLayout(p.layout,true):null;}catch{return null;}
}
/** Precise movement from the visible fitted position, clamped to the actual
 * canvas and the same bound used by drag. No changes to other controls. */
export function nudgeHudControl(control:HudControlPos,outer:Rect,element:Rect,deltaX:number,deltaY:number):HudControlPos{
 const b=dragBounds(outer,element,control.dx,control.dy);
 return {...control,dx:boundedDrag(Math.max(-2000,Math.min(2000,control.dx+deltaX)),b.minX,b.maxX),dy:boundedDrag(Math.max(-2000,Math.min(2000,control.dy+deltaY)),b.minY,b.maxY)};
}
export const hudControlOpacity=(control:HudControlPos,globalOpacity:number|undefined)=>control.opacity??globalOpacity??1;

export const HUD_STYLE_OPTIONS=[
 {id:'standard',name:'Field default',description:'Reset to original responsive control sizes.'},
 {id:'large',name:'Easy to read',description:'Larger movement and action controls, high opacity.'},
 {id:'minimal',name:'Clear screen',description:'Compact translucent controls for a less crowded view.'},
] as const;
export type HudStyleId=typeof HUD_STYLE_OPTIONS[number]['id'];
/** Original, display-only template. Apply through the same complete v4 layout
 * schema and slot workflow. Placement is fitted to the actual device later. */
export function hudStyleTemplate(id:HudStyleId,defaultLayout:HudLayoutConfig):HudLayoutConfig{
 const layout=cloneHudLayout(defaultLayout);
 if(id==='standard')return layout;
 for(const key of HUD_CONTROLS){
  const prominent=['joystick','fire','run','scope','jump','crouch','reload'].includes(key);
  const pos=layout[key];
  if(id==='large')layout[key]={...pos,scale:prominent?1.25:1,opacity:1};
  else layout[key]={...pos,scale:prominent ? .9 : .85,opacity:key==='vitals'||key==='slots' ? .8 : .65};
 }
 return layout;
}
