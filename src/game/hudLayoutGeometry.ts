import type {HudControlKey,HudControlPos,HudLayoutConfig} from './types';
import {boundedDrag,dragBounds,type Rect} from './touchInput';

export type HudOffset=Pick<HudControlPos,'dx'|'dy'>;
export type HudMeasurement={key:HudControlKey;rect:Rect;applied:HudOffset};
export const HUD_SAFE_GAP=3;
export const HUD_GRID_SIZE=8;
const EDGE_MARGIN=4;
const MAX_OFFSET=2000;
const finiteRect=(r:Rect)=>[r.left,r.right,r.top,r.bottom].every(Number.isFinite)&&r.right>r.left&&r.bottom>r.top;
const bounded=(n:number,lo:number,hi:number)=>boundedDrag(n,Math.max(-MAX_OFFSET,lo),Math.min(MAX_OFFSET,hi));
const translated=(r:Rect,x:number,y:number):Rect=>({left:r.left+x,right:r.right+x,top:r.top+y,bottom:r.bottom+y});
export function hudRectsOverlap(a:Rect,b:Rect,gap=HUD_SAFE_GAP){
 return a.left<b.right+gap-1e-7&&a.right>b.left-gap+1e-7&&a.top<b.bottom+gap-1e-7&&a.bottom>b.top-gap+1e-7;
}
/** Rect of a transformed control for a proposed position and size. CSS scale
 * is centered; translate is measured in viewport pixels. No gameplay inputs. */
export function scaleHudRect(rect:Rect,ratio:number):Rect{
 const cx=(rect.left+rect.right)/2,cy=(rect.top+rect.bottom)/2;
 const w=(rect.right-rect.left)*ratio/2,h=(rect.bottom-rect.top)*ratio/2;
 return {left:cx-w,right:cx+w,top:cy-h,bottom:cy+h};
}
export function snapHudOffset(offset:HudOffset,enabled:boolean):HudOffset{
 return enabled?{dx:Math.round(offset.dx/HUD_GRID_SIZE)*HUD_GRID_SIZE,dy:Math.round(offset.dy/HUD_GRID_SIZE)*HUD_GRID_SIZE}:{...offset};
}
/** Closest unobstructed position to the requested offset. The finite candidate
 * set includes the clamped request, viewport edges and every blocker edge;
 * that is sufficient to find a nearest free rectangle if one exists.
 * Return null when a viewport is too crowded; never force an overlapping edit. */
export function nearestHudPosition(outer:Rect,measurement:HudMeasurement,desired:HudOffset,blockers:readonly Rect[],gap=HUD_SAFE_GAP):HudOffset|null{
 if(!finiteRect(outer)||!finiteRect(measurement.rect)||![desired.dx,desired.dy,measurement.applied.dx,measurement.applied.dy].every(Number.isFinite))return null;
 const base=translated(measurement.rect,-measurement.applied.dx,-measurement.applied.dy);
 const bounds=dragBounds(outer,base,0,0,EDGE_MARGIN);
 const {minX,maxX,minY,maxY}=bounds;
 if(Math.max(minX,-MAX_OFFSET)>Math.min(maxX,MAX_OFFSET)||Math.max(minY,-MAX_OFFSET)>Math.min(maxY,MAX_OFFSET))return null;
 const fitX=(n:number)=>bounded(n,minX,maxX),fitY=(n:number)=>bounded(n,minY,maxY);
 const x=fitX(desired.dx),y=fitY(desired.dy),valid=blockers.filter(finiteRect);
 const clear=(dx:number,dy:number)=>valid.every(b=>!hudRectsOverlap(translated(base,dx,dy),b,gap));
 if(clear(x,y))return {dx:x,dy:y};
 const xs=new Set([x,fitX(minX),fitX(maxX)]),ys=new Set([y,fitY(minY),fitY(maxY)]);
 for(const b of valid){xs.add(fitX(b.left-gap-base.right));xs.add(fitX(b.right+gap-base.left));ys.add(fitY(b.top-gap-base.bottom));ys.add(fitY(b.bottom+gap-base.top));}
 let best:HudOffset|null=null,score=Infinity;
 for(const dx of xs)for(const dy of ys){
  const d=(dx-desired.dx)**2+(dy-desired.dy)**2;
  if(d>=score||!clear(dx,dy))continue;best={dx,dy};score=d;
 }
 return best;
}
const priority:readonly HudControlKey[]=['map','joystick','fire','slots','vitals','run','scope','jump','reload','crouch','bag','barrier','medkit','bandage','skill'];
/** Reflow the visible hit rectangles only. Saved configuration is a separate
 * object and is not mutated on orientation changes or preset previews. */
export function projectHudLayout(outer:Rect,measurements:readonly HudMeasurement[],saved:HudLayoutConfig,protectedRects:readonly Rect[],avoidOverlap=true){
 const placed=protectedRects.filter(finiteRect).slice(),offsets:Partial<Record<HudControlKey,HudOffset>>={},unresolved:HudControlKey[]=[];
 const controls=[...measurements].filter(m=>finiteRect(m.rect)).sort((a,b)=>priority.indexOf(a.key)-priority.indexOf(b.key));
 for(const item of controls){
  const target=saved[item.key];if(!target)continue;
  let result=nearestHudPosition(outer,item,target,avoidOverlap?placed:[]);
  if(!result){
   // Keep a legacy oversized or impossible layout on screen as far as
   // possible; report the constraint rather than overwriting that save.
   const b=dragBounds(outer,item.rect,item.applied.dx,item.applied.dy,EDGE_MARGIN);
   result={dx:bounded(target.dx,b.minX,b.maxX),dy:bounded(target.dy,b.minY,b.maxY)};
   if(avoidOverlap)unresolved.push(item.key);
  }
  offsets[item.key]=result;
  placed.push(translated(item.rect,result.dx-item.applied.dx,result.dy-item.applied.dy));
 }
 return {offsets,unresolved};
}
