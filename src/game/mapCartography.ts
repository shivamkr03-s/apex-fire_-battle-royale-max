import type {MapId} from './catalog';
import {coastSites,coastRadius,sunSites,elevation} from './three/coast';
import {terrainBiome} from './three/terrainBiome';
import {islandRoadSegments} from './three/roadNetwork';

export type MapPoint={x:number;y:number};
type District=readonly [string,number,number];
const emeraldSites:readonly District[]=[['Central Compound',0,-16],['Cottage Village',0,34],['Depot',50,0],['Radar Ruins',-54,-18],['Northern Ruins',0,-62]];
export const islandRadius=(id:MapId)=>id==='suryagarh'?1250:id==='ember_coast'?coastRadius:134;
export const islandScale=(id:MapId)=>43/islandRadius(id);
export const islandPoint=(id:MapId,x:number,z:number):MapPoint=>({x:48+x*islandScale(id),y:48+z*islandScale(id)});
export const isIsland=(id:MapId)=>id==='suryagarh'||id==='ember_coast'||id==='emerald_island';
export const districts=(id:MapId):readonly District[]=>id==='suryagarh'?sunSites:id==='ember_coast'?coastSites:emeraldSites;
const palette=['#315947','#3e6049','#4e6648','#5f6e50','#776c50','#53675b','#63796b','#819080'];
export interface LandChart{layers:readonly {color:string;d:string}[];roads:string;sites:readonly {name:string;point:MapPoint;label:MapPoint;anchor:'start'|'end';short:string}[]}
const cache=new Map<MapId,LandChart>();
// One deterministic low-resolution relief map per island, sampled from the actual
// terrain and road coordinates. Group runs into eight SVG paths (not thousands of nodes).
export function getLandChart(id:MapId):LandChart{
 const found=cache.get(id);if(found)return found;
 const sun=id==='suryagarh',big=sun||id==='ember_coast',scale=islandScale(id);
 const paths=palette.map(()=>''),step=1;
 for(let y=5;y<91;y+=step){
  let run=-1,start=5;
  for(let x=5;x<=91;x+=step){
   let next=-1;
   if(x<91&&Math.hypot(x+step/2-48,y+step/2-48)<=43){
    const wx=(x+step/2-48)/scale,wz=(y+step/2-48)/scale;
    const biome=terrainBiome(wx,wz,sun),h=big?elevation(wx,wz,sun):0;
    next=h>22?7:h>11?6:biome.rock>.72?5:Math.min(4,Math.max(0,Math.floor((1-biome.wet)*5)));
   }
   if(next!==run){
    if(run>=0)paths[run]+='M'+start+' '+y+'h'+(x-start)+'v'+step+'h-'+(x-start)+'z';
    run=next;start=x;
   }
  }
 }
 const p=(x:number,z:number)=>{const r=islandPoint(id,x,z);return r.x.toFixed(2)+' '+r.y.toFixed(2)};
 const layout=islandRoadSegments(big,sun,districts(id));
 const roads=[layout[1],layout[0],...layout.slice(2)].map(s=>s.axis==='x'?'M'+p(s.start,s.fixed)+'L'+p(s.end,s.fixed):'M'+p(s.fixed,s.start)+'L'+p(s.fixed,s.end)).join('');
 // Offset labels away from the central road; the full name remains in the SVG title.
 const points=districts(id).map(([name,x,z])=>({name,point:islandPoint(id,x,z)}));
 const occupied:{l:number;r:number;t:number;b:number}[]=points.map(({point:{x,y}})=>({l:x-1.2,r:x+1.2,t:y-1.2,b:y+1.2}));
 const sites=points.map(({name,point})=>{
  const short=name.replace('International ','Intl. ').replace('Abandoned ','').replace('Mountain ','Mt. ').replace('Industrial ','Ind. ').replace('Residential ','Res. ').replace('Research Center','Research').replace('Railway Junction','Rail Jct.').replace('Railway Station','Rail Sta.').replace('Coastal ','Coast ').replace('Underground ','');
  const w=short.length*1.08+.8,preferred=point.x>48?'end':'start';
  const choices=[] as {label:MapPoint;anchor:'start'|'end';d:number;box:typeof occupied[number]}[];
  for(const dy of [-1.8,3.4,-4.8,6.4,-7.8,9.4,-10.8,12.4])for(const anchor of [preferred,preferred==='start'?'end':'start'] as const)for(const dx of [1.5,4,7]){
   const label={x:point.x+(anchor==='start'?dx:-dx),y:point.y+dy};
   const box={l:anchor==='start'?label.x-.35:label.x-w,r:anchor==='start'?label.x+w:label.x+.35,t:label.y-2.1,b:label.y+.65};
   if(box.l<5||box.r>91||box.t<5||box.b>91)continue;
   const collisions=occupied.filter(p=>box.l<p.r&&box.r>p.l&&box.t<p.b&&box.b>p.t).length;
   choices.push({label,anchor,d:collisions*1000+Math.hypot(dx,dy)+(anchor!==preferred?1:0),box});
  }
  choices.sort((a,b)=>a.d-b.d);
  const best=choices[0]??{label:{x:Math.max(5,Math.min(91,point.x)),y:Math.max(5,Math.min(91,point.y-2))},anchor:preferred,box:{l:0,r:0,t:0,b:0}};
  occupied.push(best.box);
  return {name,point,short,label:best.label,anchor:best.anchor};
 });
 const chart={layers:palette.map((color,i)=>({color,d:paths[i]})),roads,sites};
 cache.set(id,chart);return chart;
}
