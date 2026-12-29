import assert from 'node:assert/strict'
import {arcadeActionCue85} from './actionAudio85.mjs'
let count=0
for(const kind of ['rifle','marksman','smg','shotgun','sniper','pistol','melee','unknown']){
 for(const rate of [8000,44100,48000,96000,undefined]){
  const clips=Array.from({length:5},(_,v)=>arcadeActionCue85(kind,rate,v))
  for(let v=0;v<clips.length;v++){
   const x=clips[v]
   assert(x.length>1000 && x[0]===0 && x[x.length-1]===0)
   let peak=0,energy=0,tail=0
   for(let i=0;i<x.length;i++){
    assert(Number.isFinite(x[i]))
    peak=Math.max(peak,Math.abs(x[i]))
    energy+=x[i]*x[i]
    if(i>x.length*.9)tail+=x[i]*x[i]
   }
   assert(peak<=.801&&peak>=.15)
   assert(tail < energy*.1)
   assert.deepEqual(x,arcadeActionCue85(kind,rate,v))
   if(v)assert.notDeepEqual(x,clips[v-1])
   count++
  }
 }
}
console.log(count+' bounded original game audio cue samples: finite, peak-limited, fading, distinct, deterministic')
