/** Redundant BR flight prompts duplicate the always-visible Jump or Parachute
 * controls. Hide only those exact informational banners; unrelated feedback
 * (e.g. recording availability or recovery) must not be suppressed. */
export function conciseHudBanner(mode:string,phase:string,text:string|null){
 if(!text||!mode.startsWith('br_'))return text;
 if(phase==='plane'&&text==='BOARDING FLIGHT · PRESS [SPACE] TO JUMP')return null;
 if(phase==='freefall'&&text==='FREE-FALL · PRESS [SPACE] TO OPEN PARACHUTE')return null;
 if(phase==='parachuting'&&text==='PARACHUTE DEPLOYED · STEER TO POI')return null;
 if(phase==='active'&&text==='LANDED · LOOT WEAPONS & GEAR!')return 'LANDED';
 return text;
}
