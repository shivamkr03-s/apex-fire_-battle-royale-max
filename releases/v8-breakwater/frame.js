// Poll the existing renderer only after a frame is presented.
let showMeter=false
window.addEventListener('keydown',e=>{
 if(e.code==='F8'&&!e.repeat){
  showMeter=!showMeter
  document.getElementById('v6-meter')?.remove()
 }
})
// Presentation-only quality governor. It neither advances game time nor
// overrides the user's saved graphics preset. Ignore isolated resume gaps,
// but count sustained very slow frames instead of hiding sub-2 FPS stalls.
function frameBudget92(m,time,hidden=false){
 const dt=time-m.stamp;m.stamp=time
 if(hidden||!Number.isFinite(dt)||dt<=0||dt>10000){m.times.length=0;m.slowGap=0;m.pressure=0;m.recovery=0;return null}
 if(dt>500&&++m.slowGap===1)return null
 if(dt<=500)m.slowGap=0
 m.times.push(dt);if(m.times.length>120)m.times.shift()
 if(dt>55){m.pressure=Math.min(8,(m.pressure||0)+1);m.recovery=0}
 else if(dt<35){m.pressure=Math.max(0,(m.pressure||0)-1);m.recovery=(m.recovery||0)+1}
 else {m.pressure=Math.max(0,(m.pressure||0)-.25);m.recovery=0}
 if(m.pressure>=4)m.reflectionSuppressed=true
 if((m.recovery||0)>=90){m.reflectionSuppressed=false;m.recovery=0}
 return dt
}
function frameV6(stage){
 if(stage.drift&&!stage.player.vehicleId){stage.drift.mesh.visible=false;for(const slot of stage.drift.slots)slot.life=0}
 const renderer=stage.renderer,screen=renderer.domElement,time=performance.now()
 if(!stage.cadence){
  const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
  stage.cadence={gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),times:[],stamp:time,paint:0,slowGap:0}
 }
 const m=stage.cadence
 const dt=frameBudget92(m,time,document.hidden)
 if(stage.matchGpu?.active)screen.dataset.reflection='webgpu-environment'
 else if(m.reflectionSuppressed){
  stage.v7ReflectSuspend?.()
  if(stage.v7Reflect)screen.dataset.reflection='environment-adaptive'
 }else if(!stage.reflectFrame||time-stage.reflectFrame>=(stage.forgedReflectionInterval??100)){
  stage.v7Reflect?.(time);stage.reflectFrame=time
 }
 if(stage.downpour)stage.downpour.position.set(stage.camera.position.x,-((time*.014)%18),stage.camera.position.z)
 if(m.paint+400>time||m.times.length<2)return
 m.paint=time
 const a=m.times.slice().sort((a,b)=>a-b),med=a[Math.floor(a.length*.5)],p95=a[Math.min(a.length-1,Math.floor(a.length*.95))]
 stage.forgedReflectionInterval=med>39?250:med>29?150:100
 screen.dataset.reflectionInterval=m.reflectionSuppressed?'adaptive-off':String(stage.forgedReflectionInterval)
 const gpu=stage.matchGpu?.stats,render=matchPresentationInfo(stage).render
 screen.dataset.frameRateKind='callback';screen.dataset.documentVisibility=document.visibilityState??(document.hidden?'hidden':'visible')
 const queue=gpu?.queue
 const line=(gpu?'WebGPU · '+gpu.adapter:m.gpu)+'\n'+(gpu?.width??screen.width)+' × '+(gpu?.height??screen.height)+'   '+(1000/med).toFixed(1)+' median FPS (callbacks)   p95 '+p95.toFixed(1)+' ms\n'+render.calls+' draws   '+render.triangles+' triangles'+(queue?'\nGPU queue '+queue.pending+'/2 · '+queue.skipped+' coalesced · '+queue.lastQueueMs.toFixed(1)+' ms completion':'')
 screen.dataset.performance=line
 if(!showMeter)return
 let box=document.getElementById('v6-meter')
 if(!box){
  box=document.createElement('pre');box.id='v6-meter';box.style.cssText='position:fixed;left:1vw;bottom:14vh;color:#acf8ec;background:#051423e9;padding:9px;font:11px monospace;max-width:80vw;white-space:pre-wrap;pointer-events:none;z-index:999999'
  document.body.append(box)
 }
 box.textContent=line
}
