import type { EmoteDef } from '../catalog';

export interface EmoteFrame {
  emote: EmoteDef;
  elapsed: number;
  phase: number;
  weight: number;
  ending: boolean;
}
const clamp01 = (x:number) => Math.max(0, Math.min(1,x));
const smooth = (x:number) => { const p=clamp01(x); return p*p*(3-2*p); };
export const EMOTE_FADE_SECONDS = .3;
export const EMOTE_INTERRUPT_SECONDS = .22;

/** Isolated, local cosmetic timeline; it never references global clock phase. */
export class EmotePlayback {
  private current: EmoteDef|null = null;
  private queued: EmoteDef|null = null;
  private elapsed = 0;
  private release: {elapsed:number;weight:number}|null = null;

  get frame(): EmoteFrame|null {
    const emote=this.current;
    if(!emote)return null;
    const duration=Math.max(.01,emote.durationSec);
    const fade=Math.min(EMOTE_FADE_SECONDS,duration*.25);
    const weight=this.release
      ? this.release.weight*(1-smooth(this.release.elapsed/EMOTE_INTERRUPT_SECONDS))
      : smooth(Math.min(this.elapsed,duration-this.elapsed)/fade);
    return {emote,elapsed:this.elapsed,phase:clamp01(this.elapsed/duration),weight,ending:!!this.release||this.elapsed>=duration-fade};
  }

  play(emote:EmoteDef){
    if(!this.current){this.begin(emote);return;}
    this.queued=emote;
    this.release ??= {elapsed:0,weight:this.frame?.weight??0};
  }

  stop(){
    this.queued=null;
    if(this.current)this.release ??={elapsed:0,weight:this.frame?.weight??0};
  }

  reset(){
    this.current=null;this.queued=null;this.elapsed=0;this.release=null;
  }

  private begin(emote:EmoteDef){
    this.current=emote;this.queued=null;this.elapsed=0;this.release=null;
  }

  step(seconds:number):EmoteFrame|null{
    const dt=Number.isFinite(seconds)?Math.max(0,seconds):0;
    if(!this.current)return null;
    this.elapsed=Math.min(this.current.durationSec,this.elapsed+dt);
    if(this.release)this.release.elapsed+=dt;
    if(this.elapsed>=this.current.durationSec || (this.release&&this.release.elapsed>=EMOTE_INTERRUPT_SECONDS)){
      const next=this.queued;
      this.reset();
      if(next)this.begin(next);
    }
    return this.frame;
  }
}
