import {useEffect,useRef,useState,type PointerEvent} from 'react';
import {Gamepad2,RotateCcw} from 'lucide-react';
import type {SettingsState} from '../game/types';
import {calibratedJoystick,calibratedTouchLook,defaultTouchTuning,MovementStick} from '../game/touchInput';

const neutralStick={x:0,y:0,knobX:0,knobY:0,anchorX:0,anchorY:0};
export function MovementStickPreview({settings}:{settings:SettingsState}){
 const stick=useRef(new MovementStick());
 const [value,setValue]=useState(neutralStick);
 const reset=()=>{stick.current.reset();setValue(neutralStick);};
 useEffect(()=>{reset();window.addEventListener('blur',reset);window.addEventListener('resize',reset);return ()=>{window.removeEventListener('blur',reset);window.removeEventListener('resize',reset);};},[settings.joystickMode,settings.joystickDeadZone,settings.joystickResponse]);
 const start=(e:PointerEvent<HTMLDivElement>)=>{
  const v=stick.current.begin(e.pointerId,e.clientX,e.clientY,e.currentTarget.getBoundingClientRect(),e.currentTarget.offsetWidth,settings);
  if(!v)return;try{e.currentTarget.setPointerCapture(e.pointerId);}catch{/* synthetic/disconnected pointer */}setValue(v);
 };
 const move=(e:PointerEvent<HTMLDivElement>)=>{const v=stick.current.move(e.pointerId,e.clientX,e.clientY,settings);if(v)setValue(v);};
 const end=(e:PointerEvent<HTMLDivElement>)=>{if(stick.current.end(e.pointerId))setValue(neutralStick);};
 return <div className="stick-preview" aria-label="Movement joystick test area">
  <div className="stick-preview-pad" aria-label="Drag to test movement joystick" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
   <div className="stick-preview-ring" style={{transform:`translate(${value.anchorX}px,${value.anchorY}px)`}}><span style={{transform:`translate(${value.knobX}px,${value.knobY}px)`}}/></div>
  </div>
  <div><strong>Try your joystick</strong><small>Touch and drag the circle. Nothing in the match moves while testing here.</small>
   <output aria-label="Live movement magnitude">{Math.round(Math.hypot(value.x,value.y)*100)}%</output><small>Movement magnitude</small>
  </div>
 </div>;
}

export function TouchCalibration({settings,onChange}:{settings:SettingsState;onChange:(next:SettingsState)=>void}){
 const [deflection,setDeflection]=useState(50);
 const dead=settings.joystickDeadZone??.12,curve=settings.joystickResponse??'linear',look=settings.touchLookScale??1;
 const output=calibratedJoystick(deflection,0,100,settings);
 const outputPercent=Math.round(output.x*100);
 const swipe=calibratedTouchLook(0,20,settings);
 return <fieldset className="touch-calibration">
  <legend><Gamepad2 size={17}/> TOUCH CONTROL CALIBRATION</legend>
  <p>Adjust touch input separately from mouse controls. Same maximum movement and default behavior; no match or network rules change.</p>
  <div><span className="touch-calibration-label">Movement joystick position</span><div className="touch-response-options touch-position-options">{(['fixed','dynamic'] as const).map(id=><button key={id} type="button" aria-pressed={(settings.joystickMode??'fixed')===id} onClick={()=>onChange({...settings,joystickMode:id})}><strong>{id}</strong><small>{id==='fixed'?'Anchored center':'Starts at your touch'}</small></button>)}</div><small>Dynamic mode begins at the first touch inside your customized joystick area, so a tap alone never moves the character. The control returns when released.</small></div>
  <MovementStickPreview settings={settings}/>
  <div><span className="touch-calibration-label">Vehicle touch controls</span><div className="touch-response-options touch-position-options">{(['stick','split'] as const).map(id=><button type="button" key={id} aria-pressed={(settings.vehicleControlMode??'stick')===id} onClick={()=>onChange({...settings,vehicleControlMode:id})}><strong>{id==='stick'?'One hand':'Two hands'}</strong><small>{id==='stick'?'Combined joystick':'Steering + throttle'}</small></button>)}</div><small>Split mode shows separate directional pads only while driving; on foot the normal custom HUD returns.</small></div>
  <label><span>Joystick dead zone <strong>{Math.round(dead*100)}%</strong></span><input type="range" aria-label="Joystick dead zone" min={0} max={.35} step={.01} value={dead} onChange={e=>onChange({...settings,joystickDeadZone:+e.target.value})}/><small>Ignore very small finger movement to reduce accidental input.</small></label>
  <div><span className="touch-calibration-label">Joystick response</span><div className="touch-response-options">{(['precision','linear','quick'] as const).map(id=><button key={id} type="button" aria-pressed={curve===id} onClick={()=>onChange({...settings,joystickResponse:id})}><strong>{id}</strong><small>{id==='precision'?'Gentler':id==='quick'?'Quicker':'Default'}</small></button>)}</div></div>
  <section className="touch-calibration-demo" aria-label="Live joystick response preview">
   <label><span>Test stick deflection <strong>{deflection}%</strong></span><input aria-label="Preview stick deflection" type="range" min={0} max={100} step={1} value={deflection} onChange={e=>setDeflection(+e.target.value)}/></label>
   <div role="meter" aria-label="Normalized joystick output" aria-valuemin={0} aria-valuemax={100} aria-valuenow={outputPercent}><div style={{width:outputPercent+'%'}}/></div>
   <p><strong>{outputPercent}% movement output</strong> · {outputPercent===0?'Inside dead zone':'Measured from the selected input curve'}</p>
  </section>
  <label><span>Touch look multiplier <strong>{Math.round(look*100)}%</strong></span><input type="range" aria-label="Touch look multiplier" min={.5} max={1.8} step={.05} value={look} onChange={e=>onChange({...settings,touchLookScale:+e.target.value})}/><small>Applied to touch swipes in addition to existing camera sensitivity; mouse feel is unchanged.</small></label>
  <label className="touch-invert"><input type="checkbox" checked={settings.invertTouchLookY??false} onChange={e=>onChange({...settings,invertTouchLookY:e.target.checked})}/> Invert vertical touch look</label>
  <small>Example: a downward 20 px swipe maps to {Math.abs(swipe.dy).toFixed(0)} px {swipe.dy<0?'upward':'downward'} before the existing camera sensitivity.</small>
  <button type="button" className="touch-reset" onClick={()=>onChange({...settings,...defaultTouchTuning()})}><RotateCcw size={14}/> Restore touch defaults</button>
 </fieldset>;
}
