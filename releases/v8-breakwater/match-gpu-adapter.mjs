// The stable renderer still owns input, pointer lock, resize, settings,
// startup and fallback. Opt-in GPU presentation draws the real match scene
// with its exact camera and current actor/world transforms.
export function createMatchGpuPresentation(stage,options={}){
 const requested=options.requested??(typeof location!=='undefined'&&new URLSearchParams(location.search).get('renderer')==='webgpu')
 if(!requested||!stage?.renderer?.domElement||!stage.scene||!stage.camera)return null
 const legacy=stage.renderer,screen=legacy.domElement,parent=screen.parentElement
 const doc=options.documentRef??globalThis.document
 const gpuAvailable=options.gpuAvailable??Boolean(globalThis.navigator?.gpu)
 const importer=options.importer??(()=>import('/web-assets/match-gpu.mjs'))
 if(!parent||!doc)return null
 const oldOpacity=screen.style.opacity,oldAdapter=screen.dataset.gpuAdapter
 let state='loading',closed=false,bridge=null,canvas=null,stats=null,drewFirst=false
 function status(next,reason){
  state=next
  screen.dataset.renderBackend=next==='active'?'webgpu':'webgl2'
  screen.dataset.gpuStatus=next
  if(reason)screen.dataset.gpuReason=String(reason).slice(0,160)
  else delete screen.dataset.gpuReason
  if(canvas){
   canvas.dataset.renderBackend=screen.dataset.renderBackend
   canvas.dataset.gpuStatus=next
  }
 }
 function restore(){
  screen.style.opacity=oldOpacity
  if(oldAdapter!==undefined)screen.dataset.gpuAdapter=oldAdapter
  else delete screen.dataset.gpuAdapter
  legacy.shadowMap&&(legacy.shadowMap.needsUpdate=true)
 }
 function detachGpu(){
  canvas?.remove()
  const prev=bridge;bridge=null
  // Error callbacks may occur while the GPU frame is still encoding.
  if(prev)queueMicrotask(()=>{try{Promise.resolve(prev.dispose()).catch(()=>{})}catch{}})
 }
 function fail(reason){
  if(closed||state==='fallback')return
  status('fallback',reason);delete screen.dataset.gpuDraws;delete screen.dataset.gpuTriangles;delete screen.dataset.gpuQueuePending;delete screen.dataset.gpuQueueSkipped;delete screen.dataset.gpuQueueCompleted;delete screen.dataset.gpuQueueMs;restore();detachGpu()
  // If paused there may not be another normal schedule tick.
  if(stage.paused&&!stage.disposed)queueMicrotask(()=>{if(!stage.disposed&&state==='fallback')try{legacy.render(stage.scene,stage.camera)}catch{}})
 }
 function show(nextStats){
  if(closed||state!=='validating')return
  stats=nextStats
  status('active')
  screen.dataset.gpuAdapter=nextStats?.adapter??'WebGPU adapter'
  screen.style.opacity='0';canvas.style.opacity='1'
 }
 if(!gpuAvailable){status('fallback','WebGPU API unavailable');return {active:false,render:()=>false,close(){},get canvas(){return screen},get stats(){return null}}}
 status('loading')
 canvas=doc.createElement('canvas')
 canvas.setAttribute('aria-hidden','true')
 canvas.className='apex-webgpu-presentation'
 Object.assign(canvas.style,{position:'absolute',left:'0',top:'0',width:'100%',height:'100%',display:'block',pointerEvents:'none',opacity:'0'})
 parent.appendChild(canvas)
 const boot=Promise.resolve().then(importer).then(m=>m.createMatchGpu(stage.scene,stage.camera,canvas,{
  quality:stage.config?.graphicsPreset,onFailure:fail,onReady:show
 })).then(r=>{
  if(closed||state==='fallback'){r.dispose();return}
  bridge=r;status('validating')
 }).catch(e=>fail(e?.message??e))
 return {
  boot,
  get active(){return state==='active'},
  get canvas(){return state==='active'?canvas:screen},
  get stats(){return state==='active'?stats:null},
  get state(){return state},
  render(){
   if(closed||!bridge||!['validating','active'].includes(state))return false
   // Do only one validation draw while the stable frame remains visible.
   if(state==='validating'&&drewFirst)return false
   try{
    drewFirst=true
    const size=legacy.getSize?.({set(x,y){this.x=x;this.y=y;return this},x:0,y:0})
    const viewport={width:size?.x||screen.clientWidth||1280,height:size?.y||screen.clientHeight||720,ratio:legacy.getPixelRatio?.()||1}
    const nextStats=bridge.render(stage.scene,stage.camera,viewport)
    if(state==='active'&&nextStats){stats=nextStats;screen.dataset.gpuDraws=String(stats.draws);screen.dataset.gpuTriangles=String(stats.triangles);if(stats.queue){screen.dataset.gpuQueuePending=String(stats.queue.pending);screen.dataset.gpuQueueSkipped=String(stats.queue.skipped);screen.dataset.gpuQueueCompleted=String(stats.queue.completed);screen.dataset.gpuQueueMs=stats.queue.lastQueueMs.toFixed(1)}}
    return state==='active'
   }catch(e){fail(e?.message??e);return false}
  },
  close(){
   if(closed)return
   closed=true;restore();status('closed');detachGpu()
  }
 }
}
export function renderMatchPresentation(stage){
 if(!stage.matchGpu?.render())stage.renderer.render(stage.scene,stage.camera)
}
export function matchPresentationCanvas(stage){return stage.matchGpu?.canvas??stage.renderer.domElement}
export function matchPresentationInfo(stage){
 const s=stage.matchGpu?.stats
 return s?{render:{calls:s.draws,triangles:s.triangles},memory:{textures:s.textures}}:stage.renderer.info
}
