"""Keep software-renderer polling under ownership of its loop handle."""
OLD='function rk(e,t){let n=e.getContext();if(!n||typeof n.fenceSync!=`function`)return window.setTimeout(t,80);let r=n.fenceSync(n.SYNC_GPU_COMMANDS_COMPLETE,0);n.flush();let i=()=>{(r&&n.getSyncParameter(r,n.SYNC_STATUS))===n.UNSIGNALED?window.setTimeout(i,5):(r&&n.deleteSync(r),window.setTimeout(t,8))};return window.setTimeout(i,5)}'
NEW='''function rk(renderer,callback){
 let gl=null,sync=null,timer=null,finished=false;
 // Every scheduled poll is owned by this handle, including the final
 // delayed callback. Releasing a fence is idempotent even on context loss.
 const clearFence=()=>{
  const owned=sync;sync=null;
  if(owned&&gl){try{gl.deleteSync(owned)}catch{/* context may be gone */}}
 };
 const cancel=()=>{
  if(finished)return;finished=true;
  if(timer!==null)window.clearTimeout(timer);
  timer=null;clearFence()
 };
 const queue=(fn,delay)=>{
  if(finished)return;
  timer=window.setTimeout(()=>{timer=null;if(!finished)fn()},delay)
 };
 const complete=(delay)=>{
  clearFence();queue(()=>{finished=true;callback()},delay)
 };
 const poll=()=>{
  try{
   if(gl.isContextLost?.()){complete(80);return}
   if(gl.getSyncParameter(sync,gl.SYNC_STATUS)===gl.UNSIGNALED){queue(poll,5);return}
   complete(8)
  }catch{complete(80)}
 };
 try{
  gl=renderer.getContext();
  if(gl&&typeof gl.fenceSync==='function'&&!gl.isContextLost?.()){
   sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
   if(sync){gl.flush();queue(poll,5)}else complete(80)
  }else complete(80)
 }catch{complete(80)}
 return {cancel}
}
function cancelRenderTimeout95(handle){
 if(handle&&typeof handle.cancel==='function')handle.cancel();
 else window.clearTimeout(handle)
}'''
def upgradeFence95(s):
 assert s.count(OLD)==1
 s=s.replace(OLD,NEW)
 edits=[
  ('this.isSoftwareGl?clearTimeout(this.timerHandle):cancelAnimationFrame(this.timerHandle)','this.isSoftwareGl?cancelRenderTimeout95(this.timerHandle):cancelAnimationFrame(this.timerHandle)',3),
  ('this.timerKind===`raf`?cancelAnimationFrame(this.timerHandle):clearTimeout(this.timerHandle)','this.timerKind===`raf`?cancelAnimationFrame(this.timerHandle):cancelRenderTimeout95(this.timerHandle)',1),
  ('this.software?clearTimeout(this.timer):cancelAnimationFrame(this.timer)','this.software?cancelRenderTimeout95(this.timer):cancelAnimationFrame(this.timer)',1)
 ]
 for a,b,count in edits:
  assert s.count(a)==count,(a,s.count(a))
  s=s.replace(a,b)
 return s
