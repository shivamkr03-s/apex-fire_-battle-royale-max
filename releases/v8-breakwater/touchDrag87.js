// Manual touch-camera drag for the fictional mobile game. The same gesture
// tracks one pointer in local and networked play. No target lookup, automatic
// rotation, aiming assistance, inertia, or modified match rules.
const fireDragControls87=new WeakSet()
class ManualDrag87{
 constructor(){this.origin=null}
 get active(){return this.origin!==null}
 begin(id,x,y,element=null,control=null){
  if(this.active||!Number.isInteger(id)||!Number.isFinite(x)||!Number.isFinite(y))return false
  this.origin={id,x,y,element,control}
  if(element?.dataset)element.dataset.fireDragging='true'
  if(control&&typeof control==='object')fireDragControls87.add(control)
  return true
 }
 owns(id){return this.origin!==null&&this.origin.id===id}
 move(id,x,y){
  if(!this.owns(id)||!Number.isFinite(x)||!Number.isFinite(y))return null
  const p=this.origin,dx=x-p.x,dy=y-p.y
  p.x=x;p.y=y
  return Number.isFinite(dx)&&Number.isFinite(dy)?{dx,dy}:null
 }
 end(id){if(!this.owns(id))return false;this.reset();return true}
 reset(){
  const p=this.origin
  if(!p)return
  if(p.element?.dataset)delete p.element.dataset.fireDragging
  if(p.control)fireDragControls87.delete(p.control)
  this.origin=null
 }
}
// Transform a raw manual pointer delta once using the player's current
// touch options. No sensitivity boost or angle/target-specific adjustment.
function dragLook87(delta,t,aim,scope=''){
 const {dx,dy}=ft(delta.dx,delta.dy,t),gain=gain8(aim,scope,true)
 return {dx:dx*gain,dy:dy*gain}
}
