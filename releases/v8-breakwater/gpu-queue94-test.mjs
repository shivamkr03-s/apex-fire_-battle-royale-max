import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createGpuQueueGate94} from './web-assets/match-gpu.mjs'
// Reproduce the old unbounded submission pattern with a deliberately slow
// GPU queue: 150 frames would be submitted before the first one completes.
const unresolved=[]
const queue={onSubmittedWorkDone(){return new Promise((resolve,reject)=>unresolved.push({resolve,reject}))}}
let time=0,failures=[]
const gate=createGpuQueueGate94(queue,2,()=>time,e=>failures.push(e)),work=[]
for(let n=0;n<150;n++){time+=8;const ticket=gate.reserve();if(ticket)work.push(ticket.submit())}
assert.equal(unresolved.length,2);assert.deepEqual(gate.snapshot(),{pending:2,skipped:148,submitted:2,completed:0,lastQueueMs:0})
unresolved.shift().resolve();await work.shift();assert.equal(gate.snapshot().pending,1)
const current=gate.reserve();work.push(current.submit());assert.equal(gate.snapshot().pending,2)
assert.equal(gate.reserve(),null)
time+=50
for(const p of unresolved.splice(0))p.resolve()
await Promise.all(work);assert.equal(gate.snapshot().pending,0);assert.equal(gate.snapshot().completed,3);assert.ok(gate.snapshot().lastQueueMs>0)
const abort=gate.reserve();abort.cancel();abort.cancel();assert.equal(gate.snapshot().pending,0)
const fail=gate.reserve().submit();unresolved.shift().reject(Error('simulated GPU device loss'));assert.equal(await fail,false);assert.deepEqual(failures,['simulated GPU device loss']);assert.equal(gate.snapshot().pending,0)
const pending=gate.reserve().submit();gate.close();assert.equal(gate.reserve(),null);unresolved.shift().reject(Error('closed'));assert.equal(await pending,false);assert.equal(failures.length,1)
const source=fs.readFileSync('match-gpu-source.mjs','utf8'),adapter=fs.readFileSync('match-gpu-adapter.mjs','utf8')
assert.ok(source.includes('if(!token)return stats()'));assert.ok(source.includes('work=token.submit()'));assert.ok(source.includes('gate.close()'));assert.ok(adapter.includes('return state===\'active\''))
console.log('PASS actual bundled gate: 150 attempted frames, 2 submitted/148 coalesced during backlog, latest frame resumes after queue completion; cancel, rejection, disposal, no unsafe fallback.')
