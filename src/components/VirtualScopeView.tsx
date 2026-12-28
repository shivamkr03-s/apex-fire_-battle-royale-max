import React from 'react';
import {virtualScopeLabel,type VirtualScope} from '../game/virtualScope';
/** Original fictional HUD treatment; no real scope model, measuring marks,
 * range data or automatic targeting. This only changes game presentation. */
export function VirtualScopeView({mode}:{mode:Exclude<VirtualScope,'open'>}){
 return <div className="fx-virtual-lens" role="img" aria-label={virtualScopeLabel(mode)+' virtual game view'}>
   <div className="fx-lens-border"><div className="fx-lens-corner one"/><div className="fx-lens-corner two"/><div className="fx-lens-corner three"/><div className="fx-lens-corner four"/>
    <div className="fx-lens-reticle" aria-hidden="true"><i/><i/><i/><i/><b/></div>
    <div className="fx-lens-badge"><strong>{virtualScopeLabel(mode)}</strong><span>APEX VIEW</span></div>
   </div>
 </div>;
}
export function PracticeScopeSelector({selected,onSelect}:{selected:VirtualScope;onSelect:(mode:VirtualScope)=>void}){
 return <div className="fx-practice-scope" role="group" aria-label="Practice scope selection">
  <span>TRAINING VIEW</span>
  {(['open','2x','4x'] as const).map(m=><button key={m} type="button" aria-pressed={m===selected} aria-label={'Equip practice '+virtualScopeLabel(m)+' view'} onClick={()=>onSelect(m)}>{virtualScopeLabel(m)}</button>)}
 </div>;
}
