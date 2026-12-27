/** Track each virtual control's own finger, even during simultaneous drag/look. */
export class TouchOwner {
  private id:number|null=null;
  begin(pointerId:number):boolean{if(this.id!==null)return false;this.id=pointerId;return true;}
  owns(pointerId:number):boolean{return this.id===pointerId;}
  end(pointerId:number):boolean{if(!this.owns(pointerId))return false;this.id=null;return true;}
  reset():void{this.id=null;}
}
export function clampTouchAxis(n:number):number{return Number.isFinite(n)?Math.max(-1,Math.min(1,n)):0;}
export function joystickVector(dx:number,dy:number,radius:number,deadZone=.12){
  if(!Number.isFinite(dx)||!Number.isFinite(dy)||!Number.isFinite(radius)||radius<=0)return {x:0,y:0,visualX:0,visualY:0};
  const d=Math.hypot(dx,dy);if(d===0)return {x:0,y:0,visualX:0,visualY:0};
  const strength=Math.min(1,d/radius),dead=Number.isFinite(deadZone)?Math.max(0,Math.min(.95,deadZone)):.12;
  const magnitude=strength<=dead?0:(strength-dead)/(1-dead);
  return {x:dx/d*magnitude,y:dy/d*magnitude,visualX:dx/d*strength*radius,visualY:dy/d*strength*radius};
}
export type Rect={left:number;right:number;top:number;bottom:number};
export function dragBounds(outer:Rect,element:Rect,dx:number,dy:number,margin=4){
  return {minX:dx+outer.left+margin-element.left,maxX:dx+outer.right-margin-element.right,minY:dy+outer.top+margin-element.top,maxY:dy+outer.bottom-margin-element.bottom};
}
export function boundedDrag(value:number,min:number,max:number):number{
  if(!Number.isFinite(value))return 0;if(min>max)return (min+max)/2;return Math.max(min,Math.min(max,value));
}
