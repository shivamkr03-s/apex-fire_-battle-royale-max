import type {SettingsState} from './types';
/** Track each virtual control's own finger, even during simultaneous drag/look. */
export class TouchOwner {
  private id:number|null=null;
  begin(pointerId:number):boolean{if(this.id!==null)return false;this.id=pointerId;return true;}
  owns(pointerId:number):boolean{return this.id===pointerId;}
  end(pointerId:number):boolean{if(!this.owns(pointerId))return false;this.id=null;return true;}
  reset():void{this.id=null;}
}
export function clampTouchAxis(n:number):number{return Number.isFinite(n)?Math.max(-1,Math.min(1,n)):0;}
export function joystickVector(dx:number,dy:number,radius:number,deadZone=.12,response:'precision'|'linear'|'quick'='linear'){
  if(!Number.isFinite(dx)||!Number.isFinite(dy)||!Number.isFinite(radius)||radius<=0)return {x:0,y:0,visualX:0,visualY:0};
  const d=Math.hypot(dx,dy);if(d===0)return {x:0,y:0,visualX:0,visualY:0};
  const strength=Math.min(1,d/radius),dead=Number.isFinite(deadZone)?Math.max(0,Math.min(.95,deadZone)):.12;
  const adjusted=strength<=dead?0:(strength-dead)/(1-dead);
  const magnitude=response==='precision'?Math.pow(adjusted,1.6):response==='quick'?Math.pow(adjusted,.7):adjusted;
  return {x:dx/d*magnitude,y:dy/d*magnitude,visualX:dx/d*strength*radius,visualY:dy/d*strength*radius};
}
export type TouchTuning=Pick<SettingsState,'joystickDeadZone'|'joystickResponse'|'touchLookScale'|'invertTouchLookY'>;
export const defaultTouchTuning=():Required<TouchTuning>=>({joystickDeadZone:.12,joystickResponse:'linear',touchLookScale:1,invertTouchLookY:false});
export function calibratedJoystick(dx:number,dy:number,radius:number,preferences:TouchTuning={}){
 const dead=Number.isFinite(preferences.joystickDeadZone)?Math.max(0,Math.min(.35,preferences.joystickDeadZone!)):.12;
 return joystickVector(dx,dy,radius,dead,preferences.joystickResponse??'linear');
}
export function calibratedTouchLook(dx:number,dy:number,preferences:TouchTuning={}){
 if(!Number.isFinite(dx)||!Number.isFinite(dy))return {dx:0,dy:0};
 const scale=Number.isFinite(preferences.touchLookScale)?Math.max(.5,Math.min(1.8,preferences.touchLookScale!)):1;
 return {dx:dx*scale,dy:dy*scale*(preferences.invertTouchLookY===true?-1:1)};
}
export type Rect={left:number;right:number;top:number;bottom:number};
export function dragBounds(outer:Rect,element:Rect,dx:number,dy:number,margin=4){
  return {minX:dx+outer.left+margin-element.left,maxX:dx+outer.right-margin-element.right,minY:dy+outer.top+margin-element.top,maxY:dy+outer.bottom-margin-element.bottom};
}
export function boundedDrag(value:number,min:number,max:number):number{
  if(!Number.isFinite(value))return 0;if(min>max)return (min+max)/2;return Math.max(min,Math.min(max,value));
}

/** Input presentation is responsive while the renderer is paused too. A
 * resize/orientation event must notify the React HUD even when no game
 * snapshot is being emitted and all saved offsets already fit. */
export function prefersTouchViewport(width:number,touchPoints:number,hasTouchEvent:boolean){
 return hasTouchEvent||touchPoints>0||(Number.isFinite(width)&&width<860);
}
export function getTouchViewportSnapshot(){
 return typeof window!=='undefined'&&prefersTouchViewport(window.innerWidth,navigator.maxTouchPoints??0,'ontouchstart' in window);
}
export function subscribeTouchViewport(notify:()=>void,target:Pick<Window,'addEventListener'|'removeEventListener'>|undefined=typeof window==='undefined'?undefined:window){
 if(!target)return ()=>{};
 target.addEventListener('resize',notify);target.addEventListener('orientationchange',notify);
 return ()=>{target.removeEventListener('resize',notify);target.removeEventListener('orientationchange',notify);};
}

/** Pointer-local deltas for the virtual camera, including a held game action.
 * Never read another finger's position or accumulate a suppressed gesture. */
export class PointerDrag {
 private origin:{id:number;x:number;y:number}|null=null;
 begin(id:number,x:number,y:number){if(!Number.isFinite(x)||!Number.isFinite(y))return false;this.origin={id,x,y};return true;}
 move(id:number,x:number,y:number){
  const o=this.origin;if(!o||o.id!==id||!Number.isFinite(x)||!Number.isFinite(y))return null;
  const delta={dx:x-o.x,dy:y-o.y};this.origin={id,x,y};return delta;
 }
 end(id:number){if(this.origin?.id===id)this.origin=null;}
 reset(){this.origin=null;}
}
