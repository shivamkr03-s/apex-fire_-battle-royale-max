/** The configured arena endpoint is part of the trusted release, never a query string or user input. */
export function resolveArenaEndpoint(locationLike:Pick<Location,'protocol'|'host'>,offline=false,configured?:string):string|null{
  if(locationLike.protocol==='file:')return null;
  if(configured){
    try{const u=new URL(configured);if(u.protocol!=='wss:'||u.username||u.password||u.hash||u.search||u.pathname!=='/arena')return null;return u.href;}catch{return null;}
  }
  if(offline||!['http:','https:'].includes(locationLike.protocol))return null;
  return (locationLike.protocol==='https:'?'wss://':'ws://')+locationLike.host+'/arena';
}
export function currentArenaEndpoint():string|null{
  if(typeof window==='undefined')return null;
  return resolveArenaEndpoint(window.location,window.__apexOffline,window.__apexArenaUrl);
}
/** Do not send a saved same-origin guest credential to a new configured server. */
export function arenaGuestKey(endpoint:string,currentHost:string):string{
  try{const u=new URL(endpoint);return u.host===currentHost?'af_guest':'af_guest:'+u.host;}catch{return 'af_guest:invalid';}
}

export function parseAllowedOrigins(value:string|undefined):ReadonlySet<string>{
  const result=new Set<string>();for(const raw of (value??'').split(',')){
    if(!raw.trim())continue;try{const u=new URL(raw.trim());if(u.protocol==='https:'&&!u.username&&!u.password&&u.pathname==='/'&&!u.search&&!u.hash)result.add(u.origin);}catch{/* reject malformed setting */}
  }return result;
}
export function allowArenaOrigin(origin:string|undefined,host:string|undefined,allowed:ReadonlySet<string>):boolean{
  // Native clients without an Origin still use the same guest, rate and capacity checks.
  if(origin===undefined)return true;
  try{const u=new URL(origin);if(u.protocol!=='http:'&&u.protocol!=='https:')return false;if(u.origin!==origin||u.username||u.password)return false;return u.host===host||allowed.has(u.origin);}catch{return false;}
}
export function boundedPeerLimit(value:number|undefined):number{return Number.isFinite(value)?Math.max(8,Math.min(256,Math.trunc(value!))):128;}
