import {GAME_MODES,MAPS_INFO} from '../catalog/maps';
import type {GameModeId,MapId} from '../catalog/types';

export const LOBBY_ROUTE_KEY='apex.route';
export type LobbyRoute={mode:GameModeId;map:MapId};
const fallback=():LobbyRoute=>({mode:'br_ranked',map:'suryagarh'});
type RouteStorage=Pick<Storage,'getItem'|'setItem'>;
/** Keep saved route parsing and persistence independent of React and the
 * gameplay runtime. Matches exactly the prior route key and default. */
export function readLobbyRoute(storage?:Pick<RouteStorage,'getItem'>):LobbyRoute{
 try{
  const [mode,map]=((storage??localStorage).getItem(LOBBY_ROUTE_KEY)||'').split('/') as [GameModeId,MapId];
  if(GAME_MODES.some(m=>m.id===mode&&mode!=='custom')&&Object.hasOwn(MAPS_INFO,map))return {mode,map};
 }catch{/* private browsing or unavailable storage */}
 return fallback();
}
export function persistLobbyRoute(route:LobbyRoute,storage?:Pick<RouteStorage,'setItem'>):void{
 try{(storage??localStorage).setItem(LOBBY_ROUTE_KEY,route.mode+'/'+route.map);}catch{/* storage unavailable */}
}
