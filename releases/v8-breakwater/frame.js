// Poll the existing renderer only after a frame is presented.
let showMeter=false
window.addEventListener('keydown',e=>{
 if(e.code==='F8'&&!e.repeat){
  showMeter=!showMeter
  document.getElementById('v6-meter')?.remove()
 }
})
function frameV6(stage){
 if(stage.drift&&!stage.player.vehicleId){stage.drift.mesh.visible=false;for(const slot of stage.drift.slots)slot.life=0}
 const renderer=stage.renderer,screen=renderer.domElement,time=performance.now()
 const interval=stage.forgedReflectionInterval??60
 if(stage.matchGpu?.active)screen.dataset.reflection='webgpu-environment'
 else if(!stage.reflectFrame||time-stage.reflectFrame>=interval){stage.v7Reflect?.(time);stage.reflectFrame=time}
 if(stage.downpour)stage.downpour.position.set(stage.camera.position.x,-((time*.014)%18),stage.camera.position.z)
 if(!stage.cadence){
  const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
  stage.cadence={gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),times:[],stamp:time,paint:0}
 }
 const m=stage.cadence
 if(time>m.stamp&&time-m.stamp<500)m.times.push(time-m.stamp)
 if(m.times.length>120)m.times.shift()
 m.stamp=time
 if(m.paint+400>time||m.times.length<2)return
 m.paint=time
 const a=m.times.slice().sort((a,b)=>a-b),med=a[Math.floor(a.length*.5)],p95=a[Math.floor(a.length*.95)]
 stage.forgedReflectionInterval=med>39?160:med>29?100:60
 screen.dataset.reflectionInterval=String(stage.forgedReflectionInterval)
 const gpu=stage.matchGpu?.stats,render=matchPresentationInfo(stage).render
 const line=(gpu?'WebGPU · '+gpu.adapter:m.gpu)+'\n'+(gpu?.width??screen.width)+' × '+(gpu?.height??screen.height)+'   '+(1000/med).toFixed(1)+' median FPS   p95 '+p95.toFixed(1)+' ms\n'+render.calls+' draws   '+render.triangles+' triangles'
 screen.dataset.performance=line
 if(!showMeter)return
 let box=document.getElementById('v6-meter')
 if(!box){
  box=document.createElement('pre');box.id='v6-meter'
  box.style.cssText='position:fixed;left:1vw;bottom:14vh;color:#acf8ec;background:#051423e9;padding:9px;font:11px monospace;max-width:80vw;white-space:pre-wrap;pointer-events:none;z-index:999999'
  document.body.append(box)
 }
 box.textContent=line
}
