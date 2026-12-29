import assert from 'node:assert/strict'
import {surfacePalette,footFoley} from './immersiveAudio.mjs'
let count=0,disconnects=0, ended=[]
const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}})
function node(){return {connect(n){return n},disconnect(){disconnects++},frequency:param(),gain:param(),Q:param(),pan:param(),addEventListener(_,fn){ended.push(fn)},start(){count++},stop(){}}}
const ctx={currentTime:1,createStereoPanner:node,createBufferSource:node,createBiquadFilter:node,createGain:node}
const manager={effectContext:()=>ctx,noiseBuffer:{},sfxBus:node(),gainVal:v=>v}
assert.equal(footFoley({...manager,effectContext:()=>null},'mill_yard'),false)
assert.notDeepEqual(surfacePalette('mill_yard'),surfacePalette('ember_coast'))
assert.notDeepEqual(surfacePalette('mill_yard'),surfacePalette('mill_yard',3))
assert.equal(footFoley(manager,'mill_yard',0,true),true)
assert.equal(count,2);assert.equal(manager.foleySide,1);ended.forEach(f=>f())
assert.equal(disconnects,7)
ended=[];footFoley(manager,'meridian_court');assert.equal(manager.foleySide,-1)
console.log('Foley: gesture/mute gate, map and level palettes, 2-layer playback, alternating stereo, cleanup verified')
