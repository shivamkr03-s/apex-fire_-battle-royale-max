import type {HudControlKey,HudLayoutConfig,HudLayoutSlots,SettingsState} from './types';
const keys:HudControlKey[]=['joystick','fire','scope','jump','crouch','reload'];
export const HUD_LAYOUT_SCHEMA='apex-hud-v1';
const object=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
export const cloneHudLayout=(layout:HudLayoutConfig):HudLayoutConfig=>Object.fromEntries(keys.map(k=>[k,{...layout[k]}])) as HudLayoutConfig;

/** Complete six-control layout only. Reject damaged or incompatible transfers
 * rather than replacing any of the player's active settings. */
export function validHudLayout(input:unknown):HudLayoutConfig|null{
 const src=object(input),out={} as HudLayoutConfig;
 for(const key of keys){
  const pos=object(src[key]),{dx,dy,scale}=pos;
  if(typeof dx!=='number'||!Number.isFinite(dx)||dx< -2000||dx>2000
    ||typeof dy!=='number'||!Number.isFinite(dy)||dy< -2000||dy>2000
    ||typeof scale!=='number'||!Number.isFinite(scale)||scale<.7||scale>1.45)return null;
  out[key]={dx,dy,scale};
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
 try{const p=object(JSON.parse(text));return p.format===HUD_LAYOUT_SCHEMA?validHudLayout(p.layout):null;}catch{return null;}
}
