import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
// Exercise the compiled/published helper, not an independent reimplementation.
// --baseline reproduces the failure against the original release input.
const baseline=process.argv.includes('--baseline')
const raw=baseline?fs.readFileSync(fs.readdirSync('web-assets').filter(s=>s.endsWith('.js')).map(s=>'web-assets/'+s)[0],'utf8'):fs.readFileSync('ApexV8Web.html','utf8')
const start=raw.indexOf('function rk('),end=raw.indexOf('function ik(',start)
assert.ok(start>=0&&end>start)
const extract=raw.slice(start,end)
const make=()=>{
 let id=0,next=new Map(),deletes=0,queries=0,flushes=0,callbacks=0
 let lost=false,signal=0,throwQuery=false,throwDelete=false,throwFence=false,missingFence=false,nullFence=false
 const gl={SYNC_GPU_COMMANDS_COMPLETE:1,SYNC_STATUS:2,UNSIGNALED:0,SIGNALED:1,isContextLost:()=>lost,
  fenceSync(){if(throwFence)throw Error('lost');return nullFence?null:{}},flush(){flushes++},getSyncParameter(){queries++;if(throwQuery)throw Error('lost');return signal},deleteSync(){deletes++;if(throwDelete)throw Error('lost')}}
 const timers={setTimeout(f,ms){next.set(++id,{f,ms});return id},clearTimeout(i){next.delete(i)}}
 const c=vm.createContext({window:timers,clearTimeout:timers.clearTimeout})
 vm.runInContext(extract,c)
 const run=()=>{const ent=next.entries().next().value;assert.ok(ent);next.delete(ent[0]);ent[1].f()}
 const setup=()=>c.rk({getContext:()=>missingFence?{}:gl},()=>callbacks++)
 const cancel=h=>baseline?timers.clearTimeout(h):c.cancelRenderTimeout95(h)
 return {next,run,setup,cancel,signal:()=>signal=1,lost:()=>lost=true,throwQuery:()=>throwQuery=true,throwDelete:()=>throwDelete=true,throwFence:()=>throwFence=true,missingFence:()=>missingFence=true,nullFence:()=>nullFence=true,get deletes(){return deletes},get callbacks(){return callbacks},get queries(){return queries},timers}
}
// Cancel after the first unsignaled poll: old clearTimeout(handle) only targets
// the elapsed initial timer, leaving recursive poll and the fence alive.
{
 const a=make(),h=a.setup();a.run();assert.equal(a.next.size,1);assert.equal(a.queries,1)
 a.cancel(h);assert.equal(a.next.size,0,'recursive fence poll still scheduled after cancellation')
 assert.equal(a.deletes,1);assert.equal(a.callbacks,0);a.cancel(h);assert.equal(a.deletes,1)
}
{
 const a=make(),h=a.setup();a.cancel(h);assert.equal(a.next.size,0);assert.equal(a.deletes,1);assert.equal(a.queries,0)
}
{
 const a=make(),h=a.setup();a.signal();a.run();assert.equal(a.deletes,1);assert.equal(a.next.size,1);a.cancel(h);assert.equal(a.next.size,0);assert.equal(a.callbacks,0);assert.equal(a.deletes,1)
}
{
 const a=make(),h=a.setup();for(let i=0;i<150;i++)a.run();assert.equal(a.next.size,1);assert.equal(a.callbacks,0)
 a.signal();a.run();a.run();assert.equal(a.callbacks,1);assert.equal(a.next.size,0);assert.equal(a.deletes,1);a.cancel(h);assert.equal(a.deletes,1)
}
for(const fail of ['lost','throwQuery','throwDelete','throwFence','missingFence','nullFence']){
 const a=make();if(fail==='throwDelete')a.signal();a[fail]();const h=a.setup()
 let count=0;while(a.next.size&&count++<3)a.run()
 assert.equal(a.callbacks,1,fail);assert.equal(a.next.size,0,fail);a.cancel(h)
}
{
 const a=make(),h=a.timers.setTimeout(()=>assert.fail('unexpected callback'),200);a.cancel(h);assert.equal(a.next.size,0)
}
assert.equal((raw.match(/cancelRenderTimeout95\(this.timerHandle\)/g)||[]).length,4)
assert.equal((raw.match(/cancelRenderTimeout95\(this.timer\)/g)||[]).length,1)
console.log('PASS cancellable software WebGL fence loop: five actual call sites, 150 pending polls, cancel-before/after-signal, context loss, ordinary timers, cleanup')
