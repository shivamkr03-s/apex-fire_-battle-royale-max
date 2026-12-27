/** Target cadence over actual display ticks, rather than rounding 90 FPS down
 * to 60 on 120 Hz screens. No extra frames are produced beyond display refresh. */
export class FramePacer {
 private due:number|undefined;private target=0;
 reset(){this.due=undefined;this.target=0;}
 shouldRender(now:number,fps?:number):boolean{
  if(!Number.isFinite(now))return false;
  const target=Number.isFinite(fps)&&fps!>0?Math.max(20,Math.min(144,fps!)):0;
  if(!target){this.reset();return true;}
  const interval=1000/target;
  if(this.due===undefined||target!==this.target||now>this.due+interval*3){this.target=target;this.due=now+interval;return true;}
  if(now+0.3<this.due)return false;
  this.due+=interval;
  if(this.due<now-interval)this.due=now+interval;
  return true;
 }
}
