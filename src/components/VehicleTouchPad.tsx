import {useEffect,useRef,useState,type PointerEvent} from 'react';
import {ChevronLeft,ChevronRight,ChevronUp,ChevronDown} from 'lucide-react';
import {VehiclePadInput,type VehicleDirection} from '../game/touchInput';
import type {CombatEngine} from '../game/three/CombatEngine';
const labels={left:'Steer left',right:'Steer right',forward:'Accelerate',reverse:'Reverse'} as const;
const icons={left:ChevronLeft,right:ChevronRight,forward:ChevronUp,reverse:ChevronDown};
const groups:VehicleDirection[][]=[['left','right'],['reverse','forward']];
export function VehicleTouchPad({engineRef}:{engineRef:{current:CombatEngine|null}}){
 const input=useRef(new VehiclePadInput());
 const [held,setHeld]=useState<Set<VehicleDirection>>(new Set());
 const emit=()=>{const v=input.current.snapshot();setHeld(v.held);engineRef.current?.setTouchMove(v.x,v.y);};
 const clear=()=>{input.current.reset();emit();};
 useEffect(()=>{
  clear();const hide=()=>{if(document.hidden)clear();};
  window.addEventListener('blur',clear);window.addEventListener('resize',clear);document.addEventListener('visibilitychange',hide);
  return ()=>{window.removeEventListener('blur',clear);window.removeEventListener('resize',clear);document.removeEventListener('visibilitychange',hide);input.current.reset();engineRef.current?.setTouchMove(0,0);};
 },[engineRef]);
 const start=(e:PointerEvent<HTMLButtonElement>,direction:VehicleDirection)=>{if(!input.current.begin(e.pointerId,direction))return;try{e.currentTarget.setPointerCapture(e.pointerId);}catch{/* pointer lost */}emit();};
 const end=(e:PointerEvent<HTMLButtonElement>)=>{if(input.current.end(e.pointerId))emit();};
 return <div className="vehicle-touch-pad" role="group" aria-label="Split vehicle controls">
  {groups.map((group,i)=><div className={'vehicle-pad-group vehicle-pad-'+(i===0?'steering':'throttle')} key={i}>{group.map(dir=>{const Icon=icons[dir];return <button type="button" key={dir} aria-label={labels[dir]} aria-pressed={held.has(dir)} onPointerDown={e=>start(e,dir)} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}><Icon aria-hidden="true"/><small>{labels[dir]}</small></button>})}</div>)}
 </div>;
}
