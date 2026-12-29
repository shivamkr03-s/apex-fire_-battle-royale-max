// Original non-musical movement foley. No downloaded samples.
// The existing audio manager owns the gesture gate, master/effect buses and mute.
export function surfacePalette(map, height=0) {
  if(height>1.2) return {low:420,grit:1450,duration:.115,level:.08}
  if(map==='mill_yard') return {low:280,grit:2100,duration:.145,level:.085}
  if(map==='ember_coast'||map==='suryagarh'||map==='coastal_village')
    return {low:275,grit:950,duration:.115,level:.075}
  return {low:410,grit:1700,duration:.09,level:.08}
}
export function footFoley(manager,map,height=0,running=false) {
  const ctx=manager.effectContext()
  if(!ctx||!manager.noiseBuffer||!manager.sfxBus)return false
  const palette=surfacePalette(map,height)
  const at=ctx.currentTime
  manager.foleySide=-(manager.foleySide||-1)
  const length=palette.duration*(running?.85:1)
  const nodes=[]
  // A low, short heel component with a softer gritty toe component.
  const pan=typeof ctx.createStereoPanner==='function'?ctx.createStereoPanner():null
  if(pan){pan.pan.value=manager.foleySide*.24;pan.connect(manager.sfxBus)}
  const dest=pan||manager.sfxBus
  let active=2
  const release=()=>{if(--active)return;for(const node of nodes)try{node.disconnect()}catch{};try{pan?.disconnect()}catch{}}
  for(const [frequency,volume,when] of [[palette.low,palette.level,0],[palette.grit,palette.level*.43,.025]]){
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
    nodes.push(src,filter,gain)
    src.buffer=manager.noiseBuffer
    filter.type='bandpass';filter.Q.value=.7
    filter.frequency.value=frequency*(.93+Math.random()*.14)
    const start=at+when,end=start+length
    gain.gain.setValueAtTime(.001,start)
    gain.gain.linearRampToValueAtTime(manager.gainVal(volume*(running?1.2:1)),start+.008)
    gain.gain.exponentialRampToValueAtTime(.001,end)
    src.connect(filter).connect(gain).connect(dest)
    src.addEventListener('ended',release,{once:true})
    src.start(start,Math.random()*.18)
    src.stop(end)
  }
  return true
}
