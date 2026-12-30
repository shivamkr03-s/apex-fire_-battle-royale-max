// Bounded, stylized, non-graphic virtual hit feedback and game NPC pacing.
function brBotReady87(actor, now) {
  return Number.isFinite(now) && now >= (actor.brRestUntil87 || 0)
}
function brBotAction87(actor, now) {
  if (!Number.isFinite(now)) return
  if (now - (actor.brLastAction87 ?? -1e9) > 1.1) actor.brActions87 = 0
  actor.brLastAction87 = now
  actor.brActions87 = (actor.brActions87 || 0) + 1
  if (actor.brActions87 >= 3) {
    actor.brActions87 = 0
    actor.brRestUntil87 = now + 0.8
  }
}
class BrImpact87 {
  constructor(scene, api = {Mesh:J,Geometry:Tg,Material:yd,Vector:U,Group:G}) {
    this.root = new api.Group()
    this.root.name = 'br-hit-feedback87'
    this.scene = scene
    this.scene.add(this.root)
    this.geometry = new api.Geometry(.025,0)
    this.cursor = this.serial = 0
    this.disposed = false
    this.slots = Array.from({length:24}, (_,i)=>{
      const material = new api.Material({
        color:[0xa3273c,0xc0434a,0xd45b60][i%3],
        transparent:true, opacity:0, depthWrite:false
      })
      const mesh = new api.Mesh(this.geometry,material)
      mesh.visible=false
      this.root.add(mesh)
      return {mesh,material,velocity:new api.Vector(),age:0}
    })
  }
  hit(pos) {
    if(typeof window!=='undefined' && window.__apexNoImpact)return false
    if(this.disposed || !pos || ![pos.x,pos.y,pos.z].every(Number.isFinite))return false
    // Four tiny abstract red particles, no wounds, marks or persistent geometry.
    for(let i=0;i<4;i++){
      const slot=this.slots[this.cursor++%this.slots.length]
      const angle=(this.serial++%41)*2.399963
      slot.mesh.position.set(pos.x+Math.cos(angle)*.018,pos.y+.015,pos.z+Math.sin(angle)*.018)
      slot.velocity.set(Math.cos(angle)*(.4+i*.08),.5+i*.12,Math.sin(angle)*(.4+i*.08))
      slot.age=0
      slot.material.opacity=.76
      slot.mesh.scale.setScalar(1)
      slot.mesh.visible=true
    }
    return true
  }
  step(delta) {
    if(this.disposed||!Number.isFinite(delta)||delta<=0)return
    const dt=Math.min(.45,delta)
    for(const p of this.slots){
      if(!p.mesh.visible)continue
      p.age+=dt
      if(p.age>=.32){p.mesh.visible=false;p.material.opacity=0;continue}
      p.velocity.y-=2.6*dt
      p.mesh.position.addScaledVector(p.velocity,dt)
      const f=1-p.age/.32
      p.mesh.scale.setScalar(.45+.55*f)
      p.material.opacity=.76*f*f
    }
  }
  clear(){
    for(const p of this.slots){p.mesh.visible=false;p.material.opacity=0}
  }
  close(){
    if(this.disposed)return
    this.disposed=true
    this.clear()
    this.scene.remove(this.root)
    this.geometry.dispose()
    for(const p of this.slots)p.material.dispose()
  }
}
// Online rendering consumes already-authoritative game hit events, not a
// client-side guess. Existing snapshot history is not replayed on join.
function lastBrImpact87(state){
  return (state.events||[]).reduce((n,e)=>Number.isSafeInteger(e.id)?Math.max(n,e.id):n,0)
}
function onlineBrImpacts87(effect,state,last,observer){
  if(!effect||!state.br)return last
  for(const event of state.events||[]){
    if(!Number.isSafeInteger(event.id)||event.id<=last)continue
    if(!(event.n>0))continue
    const victim=state.players.find(p=>p.id===event.to)
    if(victim && !victim.air && (!observer || Math.hypot(victim.x-observer.x,victim.z-observer.z) <= 60)){
      effect.hit({x:victim.x,y:victim.y+(victim.crouch?.85:1.1),z:victim.z})
    }
  }
  return Math.max(last,lastBrImpact87(state))
}
