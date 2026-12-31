// Original procedural adaptive score and fantasy game SFX. Uses Web Audio, no external recordings.
export function sonataMixer(ctx, destination){
 const bus=ctx.createGain(),lim=ctx.createDynamicsCompressor()
 bus.gain.value=.68;lim.threshold.value=-13;lim.knee.value=17;lim.ratio.value=5;lim.attack.value=.003;lim.release.value=.12
 bus.connect(lim).connect(destination)
 const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate), samples=noise.getChannelData(0)
 let seed=43721,p=0
 for(let i=0;i<samples.length;i++){seed=(seed*1664525+1013904223)>>>0;p=.58*p+.42*(seed/2147483648-1);samples[i]=p}
 const voices=new Set; let timer=null,mode='',generation=0,next=0,step=0,level=1
 function voice({f=80,to=f,d=.22,g=.1,type='sine',when=ctx.currentTime,pan=0,attack=.013,filter=0,noisy=false,q=1,lfo=0}={}){
  if(voices.size>=72)return
  const src=noisy?ctx.createBufferSource():ctx.createOscillator(),amp=ctx.createGain(),p=ctx.createStereoPanner()
  const node={src,amp,p};voices.add(node)
  if(noisy)src.buffer=noise;else {src.type=type;src.frequency.setValueAtTime(Math.max(18,f),when);src.frequency.exponentialRampToValueAtTime(Math.max(18,to),when+d)}
  p.pan.value=Math.max(-.8,Math.min(.8,pan))
  amp.gain.setValueAtTime(.0001,when);amp.gain.exponentialRampToValueAtTime(Math.max(.0002,g),when+Math.min(attack,d*.4));amp.gain.exponentialRampToValueAtTime(.0001,when+d)
  if(filter){node.filter=ctx.createBiquadFilter();node.filter.type=noisy?'bandpass':'lowpass';node.filter.Q.value=q;node.filter.frequency.setValueAtTime(filter,when);node.filter.frequency.exponentialRampToValueAtTime(Math.max(85,filter*.52),when+d);src.connect(node.filter).connect(amp)}
  else src.connect(amp)
  if(lfo&&!noisy){node.osc=ctx.createOscillator();node.mod=ctx.createGain();node.osc.frequency.value=lfo;node.mod.gain.value=Math.max(3,f*.12);node.osc.connect(node.mod).connect(src.frequency);node.osc.start(when);node.osc.stop(when+d+.02)}
  amp.connect(p).connect(bus)
  src.onended=()=>{voices.delete(node);for(const x of Object.values(node))try{x.disconnect()}catch{}}
  src.start(when);src.stop(when+d+.02)
 }
 const pitch=n=>440*2**((n-69)/12)
 function note(n,when,d,g,type='triangle',pan=0){voice({f:pitch(n),d,g,when,type,pan,attack:Math.min(.11,d*.2),filter:type==='triangle'?1400:0})}
 const chords=[[38,45,50,53],[34,41,46,50],[36,43,48,51],[33,40,45,48]]
 function measure(t){const battle=mode==='battle'||mode==='boss',boss=mode==='boss',b=battle?(boss?.38:.45):.66,c=chords[step++%chords.length]; 
  c.forEach((n,i)=>note(n,t+i*.075,b*3.9,battle?.027:.032,i===0?'sine':'triangle',i%2?.22:-.22))
  for(let i=0;i<4;i++){if(battle){voice({f:100,to:39,d:.32,g:.13,when:t+b*i});voice({d:.09,g:.038,when:t+b*i+.17,noisy:true,filter:2900});note(c[0]+12,t+b*i+.06,b*.48,.042,'triangle')}}
  if(battle){const motif=[c[2]+12,c[3]+12,c[1]+12,c[2]+12];motif.forEach((n,i)=>note(n,t+b*i+.15,b*.61,.024,'triangle',i%2?.3:-.3));if(boss)voice({f:58,to:49,d:1.05,g:.075,when:t+.22,filter:280,type:'sawtooth',lfo:8})}
  else {note(c[2]+12,t+b*.5,b*1.2,.025,'sine',-.25);note(c[3]+12,t+b*2,b*1.35,.022,'triangle',.25)}
  return b*4
 }
 function tick(){if(!mode||ctx.state!=='running')return;const t=ctx.currentTime;if(next<t-.2)next=t+.03;while(next<t+.19)next+=measure(next)}
 function stop(){generation++;if(timer!==null)clearInterval(timer);timer=null;mode='';for(const v of voices){try{v.src.stop(ctx.currentTime+.035)}catch{}}}
 function setMode(m){if(mode===m)return;stop();mode=m;if(m){next=ctx.currentTime+.035;step=0;tick();timer=setInterval(tick,150)}}
 function roar(element,pan=0,big=false){const f={ash:143,ember:83,frost:120,storm:109,venom:151,reaver:102,prism:168,sovereign:66}[element]||96,d=big?1.35:.64
  voice({f,to:f*.56,d,g:big?.20:.11,type:'sawtooth',filter:650,lfo:17,attack:.06,pan})
  voice({f:f*.51,to:f*.34,d:d*.93,g:.11,type:'triangle',lfo:11,pan})
  voice({d:d*.8,g:.12,noisy:true,filter:element==='frost'?1850:360,attack:.045,pan,q:2})
 }
 function cue(kind,e={},pan=0){if(ctx.state!=='running')return;const t=ctx.currentTime
  const thump=(g=.16,d=.32)=>voice({f:126,to:36,d,g,pan})
  const sweep=(f,d,g=.11)=>voice({d,g,noisy:true,filter:f,pan,attack:.008})
  switch(kind){
   case 'start':case 'arrival':thump(.21,.72);sweep(880,.7,.13);[38,45,50,57].forEach((n,i)=>note(n,t+.14*i,.64,.055,'triangle',pan));if(kind==='arrival')roar(e.element,pan,true);break
   case 'windup':roar(e.element,pan);break
   case 'enemy-impact':thump(.18,.43);sweep(e.element==='storm'?3600:630,.46,.16);break
   case 'death':roar(e.element,pan);thump(.12,.59);break
   case 'slash-wind':sweep(3600,.15,.07);break
   case 'slash':sweep(2800,.24,.34);voice({f:890+(e.combo||1)*135,to:350,d:.26,g:.06,type:'triangle',pan,filter:2200});break
   case 'hit':thump(.075,.15);sweep(1200,.13,.085);break
   case 'wall-hit':thump(.11,.19);sweep(710,.17,.12);break
   case 'wall-break':thump(.23,.54);[.01,.08,.19,.3].forEach((when,i)=>voice({when:t+when,d:.36-i*.04,g:.13-i*.023,noisy:true,filter:410+i*420,pan}));break
   case 'fire':thump(.2,.44);sweep(900,.55,.23);break
   case 'lightning':sweep(5100,.27,.2);voice({f:480,to:86,d:.33,g:.14,type:'sawtooth',filter:2200,pan,lfo:27});break
   case 'ward':case 'counter':case 'perfect': [62,69,74].forEach((n,i)=>note(n,t+i*.041,.42,.07,'sine',pan));if(kind==='counter')thump();break
   case 'guard':sweep(1700,.43);voice({f:190,to:85,d:.42,g:.12,type:'triangle',pan});break
   case 'dodge':sweep(2200,.25,.16);break
   case 'step':sweep(490,.13,.10);thump(.027,.11);break
   case 'player-hit':thump(.23,.26);sweep(430,.22,.11);break
   case 'reward':case 'victory':[50,57,62,65,69,74].slice(0,kind==='victory'?6:4).forEach((n,i)=>note(n,t+i*.13,.9,.055,'triangle'));break
   case 'defeat':[55,51,46,38].forEach((n,i)=>note(n,t+i*.25,1.2,.06,'triangle'));break
  }
 }
 return {setMode,cue,stop,level(n){level=n},volume(v){bus.gain.setTargetAtTime(v,ctx.currentTime,.035)},get mode(){return mode}}
}
