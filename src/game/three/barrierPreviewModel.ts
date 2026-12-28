import * as THREE from 'three';
import {disposeTree} from '../animation/skin';
import {normalizeBarrierSkin,type BarrierSkinId} from '../barrierCollection';
import {buildFluxWallVisual} from './fluxWallVisual';
import {animateFluxCosmetic} from './fluxCosmeticSculpture';

/** Preview and local match both call the exact same skin builder. */
export class BarrierPreviewModel{
  readonly holder=new THREE.Group();
  private root?:THREE.Group;
  private key='';
  private disposed=false;
  constructor(id:BarrierSkinId,detail=true){this.setSkin(id,detail);}
  setSkin(id:unknown,detail=true){
    if(this.disposed)return;
    const skin=normalizeBarrierSkin(id),key=skin+'/'+detail;
    if(key===this.key)return;
    const next=buildFluxWallVisual('A',skin,detail);
    if(this.root){this.root.removeFromParent();disposeTree(this.root);}
    this.root=next;this.key=key;this.holder.add(next);
  }
  update(time:number,flash=true){if(this.root)animateFluxCosmetic(this.root,time,flash);}
  dispose(){
    if(this.disposed)return;this.disposed=true;
    if(this.root){this.root.removeFromParent();disposeTree(this.root);this.root=undefined;}
    this.holder.removeFromParent();this.holder.clear();
  }
}
/** Keep the entire 3.72×2.3 metre cosmetic in frame across aspect ratios,
 * with a margin for the rounded stage. No clipping at the default view. */
export function barrierPreviewDistance(aspect:number){
  const safe=Number.isFinite(aspect)?Math.max(.25,aspect):1;
  return Math.max(5.45,2.12/(Math.tan(19*Math.PI/180)*safe)+.52);
}
