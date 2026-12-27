import React from 'react';
import {getLandChart} from '../game/mapCartography';
import type {MapId} from '../game/catalog';

// Static cartographic layer stays memoized when the live player HUD updates.
export const IslandChart=React.memo(function IslandChart({id,expanded=false}:{id:MapId;expanded?:boolean}){
 const chart=getLandChart(id);
 return <g aria-label="Island terrain and districts">
  <circle cx="48" cy="48" r="46" fill="#123c49" stroke="#36606a" strokeWidth=".28"/>
  <circle cx="48" cy="48" r="43.7" fill="#bcaa7c"/>
  <circle cx="48" cy="48" r="43" fill="#385c4a"/>
  {chart.layers.map(({color,d})=><path key={color} d={d} fill={color}/>)}
  <path d={chart.roads} fill="none" stroke="#132b2b" strokeWidth=".83" strokeLinecap="round"/>
  <path d={chart.roads} fill="none" stroke="#c6be9d" strokeWidth=".32" strokeLinecap="round"/>
  <path d="M48 5V91M5 48H91M26.5 11V85M69.5 11V85M11 26.5H85M11 69.5H85" stroke="#e0e8d7" strokeDasharray=".7 1.9" strokeWidth=".18" opacity=".52"/>
  {chart.sites.map(({name,point,label,anchor,short})=><g key={name}><title>{name}</title><rect x={point.x-.75} y={point.y-.75} width="1.5" height="1.5" rx=".2" stroke="#132c32" strokeWidth=".35" fill="#f5dca8"/>
   {expanded&&Math.hypot(label.x-point.x,label.y-point.y)>4&&<line x1={point.x} y1={point.y} x2={label.x} y2={label.y-.6} stroke="#e1e1c8" strokeWidth=".22" opacity=".8"/>}
   {expanded&&<text x={label.x} y={label.y} textAnchor={anchor} fontWeight="700" fontSize="1.85" fill="#fff9e9" stroke="#0d2428" strokeWidth=".55" paintOrder="stroke">{short}</text>}
  </g>)}
  <g fill="#e7ede7" textAnchor="middle" fontWeight="700" fontSize={expanded?2.3:3}><text x="48" y="4">N</text>{expanded&&<><text x="48" y="94">S</text><text x="3" y="49">W</text><text x="93" y="49">E</text></>}</g>
 </g>
});
