import type {GraphicsPreset} from '../catalog';

/**
 * Decorative shadow updates are separately paced from the main render and
 * simulation clocks. The previous full 2048² depth pass on every frame was
 * repeatedly re-rendering the same static geometry. A 30 Hz cap on High,
 * 20 Hz on Medium, and full cadence on Ultra preserves moving shadows while
 * freeing a portion of the budget for actual screen resolution.
 */
export function shadowIntervalMs(preset:GraphicsPreset):number{
 return preset==='ultra'?0:preset==='high'?1000/30:preset==='medium'?1000/20:Infinity;
}
export class ShadowCadence{
 private last=-Infinity;
 private gridX=Infinity;
 private gridZ=Infinity;
 reset(){this.last=-Infinity;this.gridX=this.gridZ=Infinity;}
 due(now:number,preset:GraphicsPreset,hide:boolean,gridX:number,gridZ:number){
  if(hide||preset==='low'||!Number.isFinite(now)||!Number.isFinite(gridX)||!Number.isFinite(gridZ)){this.reset();return false;}
  // Reanchor immediately on tile transition; a depth texture's coordinate
  // system must not lag its light/camera transform.
  const changedAnchor=gridX!==this.gridX||gridZ!==this.gridZ;
  if(changedAnchor||now<this.last||now-this.last>=shadowIntervalMs(preset)-.25){
   this.last=now;this.gridX=gridX;this.gridZ=gridZ;return true;
  }
  return false;
 }
}
