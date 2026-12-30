import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const source=fs.readFileSync('ApexV8Web.html','utf8'),frame=fs.readFileSync('frame.js','utf8')
const context=vm.createContext({window:{addEventListener(){}},document:{hidden:false},performance:{now:()=>clock},matchPresentationInfo:()=>({render:{calls:33,triangles:6000}})})
let clock=0
vm.runInContext(frame,context)
const m={stamp:0,times:[],slowGap:0}
for(let i=0;i<7;i++)context.frameBudget92(m,clock+=700)
assert.equal(m.reflectionSuppressed,true)
assert.ok(m.times.every(v=>v===700))
for(let i=0;i<89;i++)context.frameBudget92(m,clock+=16)
assert.equal(m.reflectionSuppressed,true)
context.frameBudget92(m,clock+=16);assert.equal(m.reflectionSuppressed,false)
const fresh={stamp:0,times:[],slowGap:0}
context.frameBudget92(fresh,25000)
assert.equal(fresh.times.length,0)
context.frameBudget92(fresh,25016);assert.equal(fresh.times[0],16)
context.frameBudget92(fresh,26000,true);assert.equal(fresh.times.length,0)
let reflected=0,suspended=0
const canvas={dataset:{}},stage={renderer:{domElement:canvas,getContext:()=>({getExtension:()=>null,getParameter:()=>"GPU"})},v7Reflect:()=>reflected++,v7ReflectSuspend:()=>suspended++}
for(let i=0;i<9;i++){clock+=650;context.frameV6(stage)}
assert.ok(suspended>0);assert.ok(reflected<9);assert.equal(canvas.dataset.reflection,'environment-adaptive');assert.match(canvas.dataset.performance,/1\.5 median FPS/)
// Execute the actual compiled online resolution logic with the real controller.
const controller=source.slice(source.indexOf('fP=()=>({slow:0,stable:0})'),source.indexOf('var mP=e=>e===`ultra`'))
const helper=source.slice(source.indexOf('function resolutionTarget96('),source.indexOf('// Shared pre-round equipment panel'))
vm.runInContext('const '+controller+'\n'+helper,context)
const renderer={ratio:2,apexAutoRatioMax87:2,getPixelRatio(){return this.ratio},setPixelRatio(v){this.ratio=v}}
const tick=context.onlineResolution87(renderer,{resolutionScale:0,frameLimit:60},false)
for(let t=0;t<16000;t+=700)tick(t,true)
assert.ok(renderer.ratio<=.8&&renderer.ratio>=.65,renderer.ratio)
const last=renderer.ratio;tick(60000,false);tick(62000,true);assert.equal(renderer.ratio,last)
for(let t=62016;t<160000;t+=16)tick(t,true)
assert.ok(renderer.ratio>last&&renderer.ratio<=2)
console.log('PASS severe slow-frame detection, accurate sub-2 FPS meter, reflection suppression/recovery, hidden/resume handling, compiled online dynamic resolution')
