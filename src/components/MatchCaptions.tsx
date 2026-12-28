import {useEffect,useRef,useState} from 'react';
import {Captions,CheckCircle2,Info,TriangleAlert} from 'lucide-react';
import {MatchCaptionTracker,type MatchCaption,type CaptionSnapshot} from '../game/matchCaptions';

type CaptionState={history:MatchCaption[];announcement:string};
export function useMatchCaptions(hud:CaptionSnapshot,enabled:boolean):CaptionState{
 const tracker=useRef<MatchCaptionTracker|null>(null);
 const [state,setState]=useState<CaptionState>({history:[],announcement:''});
 useEffect(()=>{
  if(!enabled){if(tracker.current){tracker.current=null;setState({history:[],announcement:''});}return;}
  if(!tracker.current)tracker.current=new MatchCaptionTracker();
  const added=tracker.current.update(hud);
  if(added.length)setState({history:tracker.current.history,announcement:added.map(item=>item.text).join(' ')});
 },[hud,enabled]);
 return state;
}
const icons={stage:CheckCircle2,condition:TriangleAlert,interaction:Info};
export function MatchCaptionRail({history,announcement,visuallyHidden=false}:{history:MatchCaption[];announcement:string;visuallyHidden?:boolean}){
 const latest=history.at(-1),Icon=latest?icons[latest.kind]:Captions;
 return <div className={visuallyHidden?"sr-only":"match-caption-rail"} aria-label="Local match captions">
  <span><Captions size={13}/> RECENT MATCH CAPTION</span>
  <p role="status" aria-live="polite" aria-atomic="true" className="match-caption-event"><Icon size={14}/>{announcement||'Waiting for match events…'}</p>
 </div>;
}
export function RecentMatchCaptions({history}:{history:MatchCaption[]}){
 return <section className="match-caption-history" aria-label="Recent local match events"><h3><Captions size={16}/> Recent match activity</h3>
 {history.length===0?<p>No observed events yet.</p>:<ol>{[...history].reverse().map(item=>{const Icon=icons[item.kind];return <li key={item.id}><Icon size={14}/><span>{item.text}</span></li>;})}</ol>}
 <small>Text equivalents of already-visible event states in this local session. Not audio recognition or hidden opponent information.</small></section>;
}
