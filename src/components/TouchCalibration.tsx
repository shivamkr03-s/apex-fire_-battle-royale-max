import {useState} from 'react';
import {Gamepad2,RotateCcw} from 'lucide-react';
import type {SettingsState} from '../game/types';
import {calibratedJoystick,calibratedTouchLook,defaultTouchTuning} from '../game/touchInput';

export function TouchCalibration({settings,onChange}:{settings:SettingsState;onChange:(next:SettingsState)=>void}){
 const [deflection,setDeflection]=useState(50);
 const dead=settings.joystickDeadZone??.12,curve=settings.joystickResponse??'linear',look=settings.touchLookScale??1;
 const output=calibratedJoystick(deflection,0,100,settings);
 const outputPercent=Math.round(output.x*100);
 const swipe=calibratedTouchLook(0,20,settings);
 return <fieldset className="touch-calibration">
  <legend><Gamepad2 size={17}/> TOUCH CONTROL CALIBRATION</legend>
  <p>Adjust touch input separately from mouse controls. Same maximum movement and default behavior; no match or network rules change.</p>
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
