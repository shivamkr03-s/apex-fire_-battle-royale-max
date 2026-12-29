const fs=require("fs"),assert=require("node:assert")
const html=fs.readFileSync('Apex-Fire-V5-Frostline.html','utf8')
const start=html.indexOf('spawnTracer(e,t,n){')
const stop=html.indexOf('resetFrameClock(){',start)
const tick=html.indexOf('this.brass?.step(e);',stop)
let count=0
class U{set(){}addScaledVector(){}copy(){}distanceTo(){return 7}lerpVectors(){}}
class J{constructor(){count++;this.scale=new U;this.position=new U}lookAt(){}}
const SF={},CF={},EF=x=>x,eI=EF
const Fx=eval('(class Fx{'+html.slice(start,stop)+'tick(e){'+html.slice(tick,html.indexOf('let n=this.container',tick))+'}})')
const fx=new Fx, v=new U
Object.assign(fx,{scene:{add(){},remove(){}},tracers:[],sparks:[]})
for(let i=0;i<1000;i++){
 for(let x=0;x<32;x++)fx.spawnTracer(v,v,x)
 fx.spawnSparks(v,i,57)
 assert.equal(fx.sparks.length,48)
 fx.tick(.4)
 assert.equal(fx.tracers.length+fx.sparks.length,0)
}
assert.equal(count,79)
console.log('1000 bursts, 79 meshes created')
