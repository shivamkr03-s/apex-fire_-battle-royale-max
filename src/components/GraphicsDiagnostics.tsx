import {Activity,Monitor} from 'lucide-react';
import {graphicsRecommendation,type RenderDiagnostics} from '../game/rendering/frameDiagnostics';

export function GraphicsDiagnostics({sample,detail=false,paused=false}:{sample?:RenderDiagnostics;detail?:boolean;paused?:boolean}){
 if(!sample)return <output className="graphics-diagnostics" aria-label="Graphics diagnostics"><span>RENDER CADENCE</span><small>Waiting for rendered-frame samples…</small></output>;
 const frames=sample.frames;
 return <section className={'graphics-diagnostics '+(detail?'graphics-diagnostics-detail':'')} aria-label="Measured graphics diagnostics">
  <header><Activity size={13}/><strong>{paused?'LAST ACTIVE WINDOW':'RENDER CADENCE'}</strong><span>{sample.frameLimit?sample.frameLimit+' FPS cap':'Display refresh'}</span></header>
  <div className="graphics-metrics"><div><strong>{Math.round(frames.fps)}</strong><small>render FPS</small></div><div><strong>{frames.meanMs.toFixed(1)}</strong><small>mean ms</small></div><div><strong>{frames.p95Ms.toFixed(1)}</strong><small>P95 ms</small></div></div>
  <small>{sample.preset.toUpperCase()} · {sample.pixelRatio.toFixed(2)}× buffer · {sample.automaticResolution?'adaptive':'fixed'} preference</small>
  {detail&&<>
    <dl><dt>Active canvas buffer</dt><dd>{sample.bufferWidth} × {sample.bufferHeight}</dd><dt>Last-render draw calls</dt><dd>{sample.drawCalls.toLocaleString()}</dd><dt>Last-render triangles</dt><dd>{sample.triangles.toLocaleString()}</dd><dt>Tracked textures / live actors</dt><dd>{sample.textures} / {sample.actors}</dd><dt>Sample intervals / duration</dt><dd>{frames.intervals} / {(frames.durationMs/1000).toFixed(1)}s</dd><dt>Intervals &gt; {(frames.budgetMs*1.25).toFixed(1)} ms</dt><dd>{frames.overBudgetPercent.toFixed(0)}%</dd>{sample.jsHeapMb!==undefined&&<><dt>Browser-reported JS heap</dt><dd>{sample.jsHeapMb} MB</dd></>}</dl>
    <p className="graphics-adapter"><Monitor size={14}/><span><strong>Browser-reported renderer</strong><small>{sample.adapter}</small><small>{sample.softwareHint?'Software rendering indicated':'Hardware acceleration not independently verified'}</small></span></p>
    <p>{graphicsRecommendation(sample)}</p><small>Measured CPU-side render intervals, including browser scheduling and rendering submission. Not GPU frame time, monitor refresh, or guaranteed device FPS. The uncapped slow-frame reference is 30 FPS, not a measured display target.</small>
  </>}
 </section>;
}
