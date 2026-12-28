import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {FrameDiagnosticsWindow,softwareRendererHint,graphicsRecommendation,type RenderDiagnostics,type FrameSample} from './rendering/frameDiagnostics';
import {GraphicsDiagnostics} from '../components/GraphicsDiagnostics';
import {CombatEngine,type CombatHudSnapshot} from './three/CombatEngine';
const sample=(frames:FrameSample,patch:Partial<RenderDiagnostics>={}):RenderDiagnostics=>({frames,adapter:'Browser adapter',softwareHint:false,preset:'high',frameLimit:60,pixelRatio:1.25,bufferWidth:1600,bufferHeight:900,drawCalls:120,triangles:42000,textures:36,actors:8,automaticResolution:true,...patch});
function cadence(steps:number[],limit=60){
 const window=new FrameDiagnosticsWindow();let time=0;window.record(time);
 for(const step of steps){time+=step;window.record(time);}
 return window.sample(limit)!;
}
test('bounded CPU render interval window measures mean, P95, cadence and slow share from input timestamps',()=>{
 const w=new FrameDiagnosticsWindow();w.record(0);for(let i=1;i<=20;i++)w.record(i*16);assert.equal(w.sample(),undefined);
 const frames=cadence([...Array(90).fill(16),...Array(10).fill(48)],60);
 assert.equal(frames.intervals,100);assert.equal(frames.meanMs,19.2);assert.equal(frames.p95Ms,48);assert.ok(Math.abs(frames.fps-52.0833)<.001);assert.equal(frames.overBudgetPercent,10);
 w.reset();w.record(100000);w.record(100001);assert.equal(w.sample(),undefined);
 const fast=cadence(Array(500).fill(1000/360),0);assert.ok(fast.fps>350,'high-refresh display does not exhaust a too-short sample ring');
});
test('quality advice reflects actual cap and observed slow cadence, not a guaranteed GPU measurement',()=>{
 const normal=cadence(Array(120).fill(16.667));assert.match(graphicsRecommendation(sample(normal)),/near the selected cap/);
 const slow=cadence(Array(50).fill(90));assert.match(graphicsRecommendation(sample(slow,{frameLimit:120})),/display refresh can also limit/);
 assert.match(graphicsRecommendation(sample(slow,{frameLimit:60,automaticResolution:true})),/Automatic resolution is selected/);
 assert.match(graphicsRecommendation(sample(slow,{frameLimit:0,preset:'low'})),/Long render intervals remain on Low/);
 const uneven=cadence(Array.from({length:120},(_,i)=>i%3===2?16.667:8.333),90);
 assert.match(graphicsRecommendation(sample(uneven,{frameLimit:90})),/near the selected cap/);
 assert.equal(softwareRendererHint('ANGLE SwiftShader'),true);assert.equal(softwareRendererHint('WebGL renderer'),false);
 assert.match(graphicsRecommendation(sample(normal,{softwareHint:true})),/software renderer/);
});
test('diagnostics presentation labels actual buffer, adapter and JS heap distinctly and never invents unavailable data',()=>{
 const frames=cadence(Array(90).fill(16.667));
 const detail=renderToStaticMarkup(React.createElement(GraphicsDiagnostics,{sample:sample(frames,{adapter:'Test adapter',jsHeapMb:244}),detail:true,paused:true}));
 assert.match(detail,/LAST ACTIVE WINDOW/);assert.match(detail,/1600 × 900/);assert.match(detail,/Browser-reported JS heap/);assert.match(detail,/244 MB/);assert.match(detail,/Test adapter/);assert.match(detail,/Not GPU frame time/);
 const noHeap=renderToStaticMarkup(React.createElement(GraphicsDiagnostics,{sample:sample(frames),detail:true}));assert.doesNotMatch(noHeap,/JS heap/);
 const missing=renderToStaticMarkup(React.createElement(GraphicsDiagnostics,{}));assert.match(missing,/Waiting for rendered-frame samples/);assert.doesNotMatch(missing,/0 FPS|60 FPS/);
});
test('actual render-free engine never confuses simulated steps with measured graphics frames',()=>{
 let hud!:CombatHudSnapshot;
 const engine=new CombatEngine(null,{mode:'training',mapId:'mill_yard',playerName:'Test',characterId:'phantom',outfitId:'field_operator',primaryWeaponId:'m4a1_draco',
  evoLevel:1,graphicsPreset:'low',sensitivity:1,sfxVolume:0,onHudUpdate:s=>hud=s,onMatchFinished:()=>{}});
 try{engine.advanceSimulation(120);assert.equal(hud.diagnostics,undefined);assert.equal(hud.telemetry,'');}finally{engine.dispose();}
});
