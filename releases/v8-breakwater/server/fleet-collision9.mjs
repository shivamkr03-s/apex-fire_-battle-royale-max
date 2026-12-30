// Original virtual transport contact. Conservative plan-view circles enclose
// the existing visual bodies (including accessory variants), independent of
// camera, mesh LOD, animation, network snapshots or rendering backend.
export function fleetRadius9(v){
 const minimum=v?.type==='horse'?1.48:v?.type==='moto'?1.58:2.52
 return Math.max(minimum,Number.isFinite(v?.radius)?v.radius:0)
}
function fleetPosition9(v){return v?.position??v}
function fleetOther9(v,o,from){
 if(!o||o===v||v?.id!=null&&o.id===v.id)return null
 const p=fleetPosition9(o)
 if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return null
 if(Math.abs((from.y??0)-(p.y??0))>3.1)return null
 return p
}
export function fleetClear9(v,point,others,padding=.035){
 for(const o of others??[]){
  const p=fleetOther9(v,o,point)
  if(p&&Math.hypot(point.x-p.x,point.z-p.z)<fleetRadius9(v)+fleetRadius9(o)+padding)return false
 }
 return true
}
// A swept circle, not an endpoint test. Even an unusually long update cannot
// cross another transport. Existing overlapping placements may move outward,
// but are not allowed to move deeper. Sequential authoritative updates share
// current positions, so two opposing vehicles cannot pass through each other.
export function fleetSweep9(v,from,to,others){
 const dx=to.x-from.x,dz=to.z-from.z,a=dx*dx+dz*dz
 if(!Number.isFinite(a)||a<1e-12)return {x:from.x,z:from.z,hit:false}
 let first=1,hit=false
 for(const o of others??[]){
  const p=fleetOther9(v,o,from)
  if(!p)continue
  const r=fleetRadius9(v)+fleetRadius9(o)+.035
  const x=from.x-p.x,z=from.z-p.z,b=x*dx+z*dz,c=x*x+z*z-r*r
  if(c<=1e-8){
   if(b< -1e-8){first=0;hit=true}
   continue
  }
  if(b>=0)continue
  const disc=b*b-a*c
  if(disc<=0)continue
  const u=(-b-Math.sqrt(disc))/a
  if(u>=0&&u<=first){first=u;hit=true}
 }
 const f=hit?Math.max(0,first-.006/Math.sqrt(a)):1
 return {x:from.x+dx*f,z:from.z+dz*f,hit}
}
