import {useState} from 'react';
import {BookOpen,Check,Circle,ChevronDown,ChevronUp,Gamepad2,Keyboard,Smartphone} from 'lucide-react';
import { keyLabel } from '../game/controls';
import type {SettingsState} from '../game/types';
import {practiceSummary,type PracticeObservation,type PracticeStepId} from '../game/trainingPractice';

export function practiceInstruction(id:PracticeStepId,touch:boolean,bindings:SettingsState['bindings']){
 const key=(code:string)=>keyLabel(bindings,code);
 switch(id){
  case 'move':return touch?'Move the left thumbstick.':key('KeyW')+' / '+key('KeyA')+' / '+key('KeyS')+' / '+key('KeyD')+' to move.';
  case 'look':return touch?'Drag the right look area.':'With the game viewport active, move the mouse to look around.';
  case 'jump':return touch?'Tap the Jump button.':key('Space')+' to jump or vault.';
  case 'map':return touch?'Tap the minimap.':key('KeyM')+' or click the minimap.';
  case 'bag':return touch?'Tap the backpack icon.':key('Tab')+' or click the backpack icon.';
 }
}
export function ControlsHelp({touch,bindings}:{touch:boolean;bindings:SettingsState['bindings']}){
 const key=(code:string)=>keyLabel(bindings,code);
 const items=touch?[
  ['Move / run','Left thumbstick + Run button'],['Look','Drag right look area'],['Jump / crouch','Jump and crouch buttons'],
  ['Map / backpack','Minimap and backpack icons'],['Interact','Context action when available'],['Customize controls','HUD editor button']
 ]:[
  ['Move',[key('KeyW'),key('KeyA'),key('KeyS'),key('KeyD')].join(' / ')],['Look','Mouse in game viewport'],
  ['Sprint / crouch',key('ShiftLeft')+' / '+key('KeyC')],['Jump / interact',key('Space')+' / '+key('KeyF')],
  ['Map / backpack',key('KeyM')+' / '+key('Tab')],['Shoulder / pause',key('KeyX')+' / Esc or P'],
 ];
 return <section className="practice-controls" aria-label={touch?'Touch controls help':'Keyboard controls help'}>
  <h3>{touch?<Smartphone size={16}/>:<Keyboard size={16}/>} {touch?'Touch controls':'Keyboard controls'}</h3>
  <div>{items.map(([label,instruction])=><span key={label}><small>{label}</small><strong>{instruction}</strong></span>)}</div>
 </section>;
}
export function PracticeGuide({data,touch,bindings}:{data:PracticeObservation;touch:boolean;bindings:SettingsState['bindings']}){
 const [expanded,setExpanded]=useState(false);
 const [hidden,setHidden]=useState(false);
 const result=practiceSummary(data);
 if(hidden)return <button type="button" className="practice-reopen" onClick={()=>setHidden(false)}><BookOpen size={13}/> Practice guide</button>;
 const next=result.next;
 return <section className="practice-guide" aria-label="Optional local training guide">
  <button type="button" className="practice-chip" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}><Gamepad2 size={15}/><strong>Practice {result.complete}/{result.total}</strong>{expanded?<ChevronUp size={14}/>:<ChevronDown size={14}/>}</button>
  {!expanded&&<div className="practice-next">{next?<><span>{next.title}</span><small>{practiceInstruction(next.id,touch,bindings)}</small></>:<span>All five basics observed</span>}</div>}
  {expanded&&<div className="practice-detail">
   <header><div><small>OPTIONAL / LOCAL TRAINING</small><h3>Field orientation</h3></div><button type="button" onClick={()=>{setExpanded(false);setHidden(true);}}>Hide</button></header>
   <p>{result.activeSeconds}s active practice · No ranked match or reward attached.</p>
   <ul>{result.steps.map(step=><li key={step.id} className={step.complete?'practice-done':''}>
    {step.complete?<Check size={15}/>:<Circle size={13}/>}<div><strong>{step.title}</strong><small>{step.complete?'Observed':practiceInstruction(step.id,touch,bindings)}</small></div><b>{step.value}/{step.target}{step.unit}</b>
   </li>)}</ul><div className="practice-completion" role="status" aria-live="polite">{result.complete===result.total?'Orientation completed in this session. Keep exploring or return to the lobby.':result.complete+' of '+result.total+' actions observed'}</div>
  </div>}
 </section>;
}
