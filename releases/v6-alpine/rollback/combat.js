// Reuses the game's Three.js constructors. One bounded pool per match.
class MeridianBrass {
  constructor(scene) {
    this.geo = new um(.011,.012,.052,8)
    this.gold = new yd({color:0xefba55})
    this.red = new yd({color:0xb93621})
    this.slots = Array.from({length:12},()=>{
      const mesh = new J(this.geo,this.gold)
      mesh.visible=false
      scene.add(mesh)
      return {mesh,v:new U()}
    })
    this.cursor=0
  }
  emit(p,category) {
    const a=this.slots[this.cursor++%12], m=a.mesh
    const shell=category==='shotgun', x=Math.sin(p.yaw), z=Math.cos(p.yaw)
    m.material=shell?this.red:this.gold
    m.scale.setScalar(shell?1.5:1)
    m.visible=true
    m.position.copy(p.position)
    m.position.x+=.34*x-.24*z
    m.position.z+=.34*z+.24*x
    m.position.y+=p.isCrouching?.98:1.36
    const speed=1.3+Math.random()*.9
    a.v.set(-z*speed-.35*x,1+Math.random(),x*speed-.35*z)
    a.floor=p.position.y+.015
    a.life=1.14
    a.bounced=false
  }
  step(dt) {
    for(const a of this.slots){
      const m=a.mesh
      if(!m.visible)continue
      a.life-=dt
      if(a.life<=0){m.visible=false;continue}
      a.v.y-=9.81*dt
      m.position.addScaledVector(a.v,dt)
      m.rotation.x+=dt*17
      m.rotation.z+=dt*9
      if(m.position.y<a.floor){
        if(a.bounced){m.visible=false;continue}
        m.position.y=a.floor
        a.v.multiplyScalar(.42)
        a.v.y*=-.75
        a.bounced=true
      }
    }
  }
  close(){
    for(const a of this.slots)a.mesh.removeFromParent()
    this.geo.dispose()
    this.gold.dispose()
    this.red.dispose()
  }
}
