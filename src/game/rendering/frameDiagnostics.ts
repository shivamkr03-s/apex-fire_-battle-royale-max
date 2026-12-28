import type {GraphicsPreset} from '../catalog';

/** CPU-side intervals between completed renderer.render calls; not GPU timing. */
export interface FrameSample {
 intervals:number;durationMs:number;meanMs:number;p95Ms:number;fps:number;overBudgetPercent:number;budgetMs:number;
}
export class FrameDiagnosticsWindow {
 private buffer:Float64Array;
 private cursor=0;private length=0;private previous:number|undefined;
 constructor(capacity=600){this.buffer=new Float64Array(Math.max(8,Math.min(600,Math.trunc(capacity)||600)));}
 reset(){this.previous=undefined;this.cursor=0;this.length=0;}
 record(now:number){
  if(!Number.isFinite(now))return;
  if(this.previous===undefined){this.previous=now;return;}
  const elapsed=now-this.previous;
  if(elapsed<=0)return;
  this.previous=now;this.buffer[this.cursor]=elapsed;
  this.cursor=(this.cursor+1)%this.buffer.length;this.length=Math.min(this.length+1,this.buffer.length);
 }
 sample(frameLimit=0):FrameSample|undefined{
  if(this.length<4)return undefined;
  // Prefer a recent ~4 s sample rather than averaging a full minute on a slow device.
  const values:number[]=[];let durationMs=0;
  for(let age=0;age<this.length&&(durationMs<4000||values.length<4);age++){
    const v=this.buffer[(this.cursor-1-age+this.buffer.length)%this.buffer.length];
    values.push(v);durationMs+=v;
  }
  if(durationMs<1000)return undefined;
  const meanMs=durationMs/values.length,budgetMs=1000/(frameLimit>0?frameLimit:30);
  const overBudgetPercent=100*values.filter(v=>v>budgetMs*1.25).length/values.length;
  values.sort((a,b)=>a-b);
  return {intervals:values.length,durationMs,meanMs,p95Ms:values[Math.ceil(values.length*.95)-1],fps:1000/meanMs,overBudgetPercent,budgetMs};
 }
}
export interface RendererSnapshot {
 adapter:string;softwareHint:boolean;preset:GraphicsPreset;frameLimit:number;pixelRatio:number;
 bufferWidth:number;bufferHeight:number;drawCalls:number;triangles:number;textures:number;actors:number;jsHeapMb?:number;
 automaticResolution:boolean;
}
export interface RenderDiagnostics extends RendererSnapshot {frames:FrameSample}
export function softwareRendererHint(adapter:string){return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(adapter);}
export function graphicsRecommendation(sample:RenderDiagnostics):string{
 const {frames,frameLimit,softwareHint,automaticResolution,preset}=sample;
 if(softwareHint)return 'Browser reports a software renderer. Try Low quality and enable browser graphics acceleration if supported.';
 const slow=frameLimit>0?frames.fps<frameLimit*.8||(frames.p95Ms>frames.budgetMs*2&&frames.overBudgetPercent>20):frames.fps<30||frames.p95Ms>60;
 if(slow){
  if(frameLimit>60)return 'Measured cadence is below the selected cap. Try a lower cap or quality; display refresh can also limit cadence.';
  if(preset==='low')return 'Long render intervals remain on Low. Try a lower render resolution or close other graphics-heavy apps.';
  return automaticResolution?'Long render intervals observed. Automatic resolution is selected; try a lower preset if the delay continues.':'Long render intervals observed. Try a lower preset or automatic resolution for the next match.';
 }
 return frameLimit>0?'Measured cadence is near the selected cap in this window. Keep current settings if play feels smooth.':'No sustained slowdown detected in this measured window. Display refresh mode has no fixed target.';
}
export function legacyTelemetry(sample:RenderDiagnostics){
 const {frames}=sample;
 return [Math.round(frames.fps)+' FPS (render cadence)',frames.meanMs.toFixed(1)+' ms mean',frames.p95Ms.toFixed(1)+' ms P95',sample.drawCalls+' draws',sample.triangles+' tris'].join(' · ');
}
