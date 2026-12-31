import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {RIFT_ARENA,RIFT_PILLARS,RIFT_TYPES,RIFT_LEVELS,newRift,startRift,tickRift,riftScore,riftContract,RIFT_CONTRACTS} from './rift-rules.mjs'
const $=id=>document.getElementById(id)
const stage=$('stage'),overlay=$('overlay'),launch=$('launch'),notice=$('notice')
const touch=matchMedia('(pointer:coarse)').matches
const contest=document.body.dataset.contest==='true'
let selected='standard',compat=false
const bestKey=key=>'apex.rift.gauntlet.best.v1.'+key
function readBest(key){try{const n=Number(localStorage.getItem(bestKey(key)));return Number.isFinite(n)&&n>=0?n:0}catch{return 0}}
function updateBest(){if(contest)$('bestScore').textContent='PERSONAL BEST · '+readBest(selected).toLocaleString('en-US')}
if(contest){
 const picker=$('contractPicker')
 for(const b of picker.querySelectorAll('[data-contract]'))b.addEventListener('click',()=>{
  if(paused)return
  selected=riftContract(b.dataset.contract)
  for(const other of picker.querySelectorAll('[data-contract]'))other.setAttribute('aria-pressed',String(other===b))
  updateBest()
 })
 updateBest()
 $('challengeMenu').addEventListener('click',()=>{if(!ready)return;resetWorld();paused=false;state=newRift(selected);clearInput();$('pause').textContent='II';$('scoreDetails').textContent='';show('RIFT GAUNTLET','Seal five elemental levels. Dodge marked circles at the last moment to charge Lightning, then break the Sovereign’s guard.','ENTER THE RIFT','Choose a contract and play.','APEX FIRE • ORIGINAL SOLO CHALLENGE');updateHUD()})
}
function finishScore(){
 if(!contest)return ''
 const total=riftScore(state),old=readBest(state.contract)
 try{if(total>old)localStorage.setItem(bestKey(state.contract),String(total))}catch{}
 updateBest()
 const elapsed=Math.floor(state.time),mm=Math.floor(elapsed/60),ss=String(elapsed%60).padStart(2,'0')
 $('scoreDetails').textContent='Score '+total.toLocaleString('en-US')+' • '+mm+':'+ss+' • '+state.player.perfect+' perfect dodges • '+state.player.guards+' shield counters'+(total>old?' • NEW PERSONAL BEST':'')
 return 'Personal best stored only on this device.'
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const input={x:0,z:0,fire:false,lightning:false,dodge:false},keys=new Set,buttons=new Map,buttonKeys=new Set,pending=new Set
let state=newRift(),paused=false,ready=false,renderer,scene,camera,hero,mixer,idle,walk,castTimer=0,castKind='fire',castBones=[],last=0,loop,dead=false
let actors=new Map,fx=[],seen=0,frame=0,joy=null,joyAxis={x:0,z:0},damageFlashUntil=0
const loader=new GLTFLoader(),castQ=new T.Quaternion(),castEuler=new T.Euler()
function clearInput(){keys.clear();buttons.clear();buttonKeys.clear();pending.clear();joy=null;joyAxis={x:0,z:0};$('knob').style.transform='translate(-50%,-50%)'}
function syncInput(){
 let x=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)
 let z=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0)
 input.x=clamp(x+joyAxis.x,-1,1);input.z=clamp(z+joyAxis.z,-1,1)
 // Keep a tap until the next simulation step, even when press and release
 // both occur between rendered frames. Holding still repeats by cooldown.
 input.fire=keys.has('q')||keys.has('1')||buttons.has('fire')||buttonKeys.has('fire')||pending.has('fire')
 input.lightning=keys.has('e')||keys.has('2')||buttons.has('lightning')||buttonKeys.has('lightning')||pending.has('lightning')
 input.shield=keys.has('r')||keys.has('3')||buttons.has('shield')||buttonKeys.has('shield')||pending.has('shield')
 input.dodge=keys.has(' ')||buttons.has('dodge')||buttonKeys.has('dodge')||pending.has('dodge')
 pending.clear()
}
const spellKeys={'q':'fire','1':'fire','e':'lightning','2':'lightning',' ':'dodge','r':'shield','3':'shield'}
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','q','e','1','2','3','r',' ','escape'].includes(k))e.preventDefault();if(k==='escape'&&!e.repeat){togglePause();return}if(spellKeys[k]&&!keys.has(k))pending.add(spellKeys[k]);keys.add(k)})
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
addEventListener('blur',clearInput);document.addEventListener('visibilitychange',()=>{clearInput();if(document.hidden&&['active','reward'].includes(state.phase)&&!paused)togglePause()})
for(const k of ['fire','lightning','dodge','shield']){
 const el=$(k);el.addEventListener('pointerdown',e=>{e.preventDefault();if(buttons.has(k))return;buttons.set(k,e.pointerId);pending.add(k);el.setPointerCapture?.(e.pointerId)})
 const stop=(e,cancel=false)=>{if(buttons.get(k)!==e.pointerId)return;buttons.delete(k);if(cancel)pending.delete(k)}
 el.addEventListener('pointerup',e=>stop(e));el.addEventListener('pointercancel',e=>stop(e,true));el.addEventListener('lostpointercapture',e=>stop(e,true))
 el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();if(!buttonKeys.has(k))pending.add(k);buttonKeys.add(k)}})
 el.addEventListener('keyup',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();buttonKeys.delete(k)}});el.addEventListener('blur',()=>buttonKeys.delete(k))
}
const joyEl=$('joy')
function moveJoy(e){
 if(joy!==e.pointerId)return
 const r=joyEl.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dz=e.clientY-r.top-r.height/2,m=Math.hypot(dx,dz),limit=r.width*.32
 joyAxis={x:m?dx/Math.max(limit,m):0,z:m?dz/Math.max(limit,m):0}
 $('knob').style.transform='translate(calc(-50% + '+joyAxis.x*limit+'px),calc(-50% + '+joyAxis.z*limit+'px))'
}
joyEl.addEventListener('pointerdown',e=>{e.preventDefault();if(joy!==null)return;joy=e.pointerId;joyEl.setPointerCapture?.(joy);moveJoy(e)})
joyEl.addEventListener('pointermove',moveJoy)
for(const type of ['pointerup','pointercancel','lostpointercapture'])joyEl.addEventListener(type,e=>{if(joy===e.pointerId){joy=null;joyAxis={x:0,z:0};$('knob').style.transform='translate(-50%,-50%)'}})
function show(title,text,label,sub,kicker='ORIGINAL APEX FIRE PVE MODE'){
 overlay.hidden=false;if(contest){$('contractPicker').hidden=paused;$('objectiveHelp').hidden=paused;if(paused)$('scoreDetails').textContent=''}$('overlayKicker').textContent=kicker;$('overlayTitle').textContent=title;$('overlayText').textContent=text;launch.textContent=label;$('overlaySub').textContent=sub
}
let combatAudio=null,impactNoise=null
function beginSound(){
 if(!$('riftAudio').checked)return
 try{
  if(!combatAudio){
   combatAudio=new AudioContext()
   const c=combatAudio
   impactNoise=c.createBuffer(1,c.sampleRate,c.sampleRate)
   const v=impactNoise.getChannelData(0)
   let f=0
   for(let i=0;i<v.length;i++)v[i]=f=.67*f+(Math.random()-.5)*.64
  }
  combatAudio.resume().catch(()=>{})
 }catch{combatAudio=null}
}
function combatCue(e){
 const c=combatAudio
 if(!c||c.state!=='running'||!$('riftAudio').checked)return
 const opts={fire:[1180,100,.42,.31],lightning:[5900,280,.33,.42],ward:[720,1780,.26,.22],counter:[2000,240,.42,.35],guard:[220,460,.54,.25],death:[290,66,.63,.35],'enemy-impact':[449,62,.43,.31],windup:[101,244,.55,.15]}[e.type]
 if(!opts)return
 const [f1,f2,d,gain]=opts,src=c.createBufferSource(),filter=c.createBiquadFilter(),gainNode=c.createGain(),pan=c.createStereoPanner(),t=c.currentTime
 src.buffer=impactNoise;filter.type='bandpass';filter.Q.value=e.type==='ward'?4:1.3
 filter.frequency.setValueAtTime(f1,t);filter.frequency.exponentialRampToValueAtTime(f2,t+d)
 pan.pan.value=clamp(((e.x??state.player.x)-state.player.x)/14,-.86,.86)
 gainNode.gain.setValueAtTime(.0001,t);gainNode.gain.linearRampToValueAtTime(gain,t+.014);gainNode.gain.exponentialRampToValueAtTime(.0001,t+d)
 src.connect(filter).connect(gainNode).connect(pan).connect(c.destination)
 src.onended=()=>{src.disconnect();filter.disconnect();gainNode.disconnect();pan.disconnect()}
 src.start(t);src.stop(t+d+.02)
}
function togglePause(){
 if(!ready||!['active','reward'].includes(state.phase))return
 paused=!paused;clearInput();$('pause').textContent=paused?'▶':'II'
 if(paused)show('RIFT PAUSED','Your level and progress are safe for this session.','RESUME','Return to the same battle.')
 else overlay.hidden=true
}
$('pause').addEventListener('click',togglePause)
launch.addEventListener('click',()=>{
 if(!ready)return
 beginSound()
 if(paused){paused=false;overlay.hidden=true;$('pause').textContent='II';clearInput();return}
 resetWorld();state=startRift(contest?selected:'standard');paused=false;seen=0;overlay.hidden=true;clearInput();if(contest)$('scoreDetails').textContent='';updateHUD()
})
const geometries=[],materials=[],textures=[]
const geo=g=>(geometries.push(g),g)
const mat=m=>(materials.push(m),m)
function standard(color,opts={}){return mat(new T.MeshStandardMaterial({color,roughness:.77,metalness:.08,...opts}))}
function texture(path,repeat=1,color=false){
 const t=new T.TextureLoader().load(path);textures.push(t);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeat,repeat);if(color)t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
function mesh(g,m,x,y,z,sx=1,sy=1,sz=1,parent=scene,shadow=true){
 const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=shadow;o.receiveShadow=true;parent.add(o);return o
}
function rockGeometry(detail=1){
 const g=geo(new T.IcosahedronGeometry(1,detail)),p=g.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=.85+.19*Math.sin(17*x+11*y+5*z)*Math.cos(9*x-8*y+13*z)
  p.setXYZ(i,x*n,y*n,z*n)
 }
 g.computeVertexNormals();return g
}
let stone,rock,darkStone,basalt,obsidian,metal,ringGeo,discGeo,boxGeo,rockGeo,coneGeo,sphereGeo
let lava,embers,lavaUniform,torchMat,torches=[],mapBase,monsterMaterials={}
const C={arena:'#131820',floor:'#41464b',rock:'#262a33',edge:'#222126'}
// One collision ring; perimeter instances are clear of its playable floor.
let paintRift=null
function createBiomes(hemi,sun){
 const palette=[
  [0x192b30,0x718880,0xb4e1c7,0xffbc65,0x769184,'Ashwood'],
  [0x341d20,0xa78369,0xffb498,0xff632a,0xc3672d,'Furnace'],
  [0x273e56,0xa8c3d2,0xd5f6ff,0x73e3ff,0x80c7df,'Frozen ruins'],
  [0x261e3b,0x877c9b,0xb3b3ff,0xad86ff,0x7249bc,'Storm crown'],
  [0x371a18,0xb28b79,0xfdc183,0xff4d19,0xea6224,'Red caldera']
 ]
 const groups=palette.map(()=>{let g=new T.Group();scene.add(g);return g})
 const wood=standard(0x392c28),pine=standard(0x234a38),ice=standard(0x90cfe1,{roughness:.21,metalness:.31,emissive:0x1c3540})
 const gilt=standard(0x96704b,{roughness:.44,metalness:.7}),veil=standard(0x333146,{emissive:0x2b1741})
 const tmp=new T.Object3D()
 function batch(i,g,m,poses){
  const b=new T.InstancedMesh(g,m,poses.length)
  poses.forEach(([x,y,z,sx,sy,sz,yaw=0,lean=0],j)=>{
   tmp.position.set(x,y,z);tmp.scale.set(sx,sy,sz);tmp.rotation.set(0,yaw,lean,'YXZ');tmp.updateMatrix()
   b.setMatrixAt(j,tmp.matrix)
  })
  b.receiveShadow=true;groups[i].add(b)
 }
 const trunks=[],branches=[],furnace=[],spires=[],arches=[],columns=[],crowns=[],crags=[]
 const random=i=>Math.abs(Math.sin(i*7.653)*931.8)%1
 const cone=geo(new T.ConeGeometry(1,1,9)),shaft=geo(new T.CylinderGeometry(.84,1,1,9))
 for(let k=0;k<51;k++){
  const a=2*Math.PI*k/51,r=21.6+random(k)*2.2,x=Math.sin(a)*r,z=Math.cos(a)*r
  // Keep clear silhouettes around the near-facing southern edge.
  const h=(4+random(k+42)*4)*(z>11?.39:1)
  trunks.push([x,h*.27-1,z,.29,h*.94,.26,a])
  for(let j=0;j<5;j++){
   const d=(1-j*.152)*h*.24
   branches.push([x,h*(.26+.129*j),z,d,h*.51,d,a+j*.54,.04*Math.sin(k+j)])
  }
  spires.push([x,h*.33,z,.82,h*1.19,.84,a,.29*Math.sin(2.07*k)])
  if(k%2===0)furnace.push([x,h*.22-1,z,1.14,h*1.07,.8,a,.12*Math.sin(k)])
  crags.push([x,h*.34-1,z,1.31,h*.96,1.14,a,.28])
 }
 for(let j=0;j<14;j++){
  const a=j*Math.PI/7,r=22.3,x=Math.sin(a)*r,z=Math.cos(a)*r,h=z>10?2.9:6.4
  for(const sign of [-1,1])columns.push([x+sign*Math.cos(a)*2,h/2-1,z-sign*Math.sin(a)*2,.44,h+1,.47,a])
  arches.push([x,h-.42,z,5,.55,1.1,a],[x,h+.06,z,4.1,.28,.85,a])
  crowns.push([x,h-.3,z,.94,h*.7,.86,a,.1])
 }
 const needles=geo(new T.ConeGeometry(1,1,24,3)),verts=needles.attributes.position
 for(let i=0;i<verts.count;i++){
  const q=.69+.35*random(i%25)+(i%2?.09:-.075)
  verts.setXYZ(i,verts.getX(i)*q,verts.getY(i)-random(i)*.15,verts.getZ(i)*q)
 }
 needles.computeVertexNormals()
 batch(0,shaft,wood,trunks);batch(0,needles,pine,branches)
 batch(1,shaft,obsidian,furnace);batch(1,boxGeo,metal,arches);batch(1,shaft,rock,columns)
 batch(2,cone,ice,spires);batch(2,shaft,rock,columns)
 batch(3,shaft,veil,columns);batch(3,boxGeo,veil,arches);batch(3,cone,gilt,crowns)
 batch(4,rockGeo,obsidian,crags);batch(4,cone,gilt,crowns)
 const shell=new T.Group(),boss=new T.Group();scene.add(shell,boss)
 const tint=mat(new T.MeshBasicMaterial({color:0x7effeb,transparent:true,opacity:.14,depthWrite:false}))
 const lines=mat(new T.MeshBasicMaterial({color:0x7dffeb,transparent:true,opacity:.38,wireframe:true,depthWrite:false}))
 const dome=geo(new T.IcosahedronGeometry(1.34,1))
 shell.add(new T.Mesh(dome,tint),new T.Mesh(dome,lines))
 boss.add(new T.Mesh(dome,mat(new T.MeshBasicMaterial({color:0xf49650,transparent:true,opacity:.41,wireframe:true,depthWrite:false}))))
 let lastLevel=0
 return function(level,t,p,foes){
  const [sky,floor,light,embersColor,flow,region]=palette[level-1]
  if(lastLevel!==level){
   groups.forEach((g,i)=>g.visible=i===level-1)
   scene.background?.set(sky);scene.fog?.color.set(sky)
   stone.color.set(floor);sun.color.set(light);hemi.color.set(light)
   lavaUniform.flow.value.set(flow);embers.material.color.set(embersColor);torchMat.emissive.set(embersColor)
   document.body.dataset.region=region;lastLevel=level
  }
  sun.intensity=level===4&&t%5.4<.095?4:2.4
  shell.visible=p.ward>0
  if(shell.visible){shell.position.set(p.x,1.01,p.z);shell.rotation.y=t*.55;shell.scale.setScalar(.96+.025*Math.sin(t*7))}
  const foe=foes.find(e=>e.guard>0&&e.alive)
  boss.visible=!!foe
  if(foe){boss.position.set(foe.x,1.9,foe.z);boss.scale.setScalar(2.1);boss.rotation.y=-t}
 }
}

function environment(){
 const diff=texture('/web-assets/fort-stone-diff-a0850353c69b7868.jpg',6,true)
 const normal=texture('/web-assets/fort-stone-normal-eef2387b3956c2d1.jpg',6)
 const rough=texture('/web-assets/fort-stone-rough-f4dd3817ad144142.jpg',6)
 stone=standard(0x8d8580,{map:diff,normalMap:normal,roughnessMap:rough,normalScale:new T.Vector2(.65,.65)})
 const rockDiff=texture('/web-assets/fort-stone-diff-a0850353c69b7868.jpg',1,true)
 darkStone=standard(0x726a67,{map:rockDiff});rock=standard(0x4a474a,{map:rockDiff,roughness:.96});basalt=standard(0x303039,{roughness:.91});obsidian=standard(0x1a1c26,{roughness:.7,metalness:.25})
 metal=standard(0x7c6657,{roughness:.6,metalness:.55})
 boxGeo=geo(new T.BoxGeometry(1,1,1));rockGeo=rockGeometry(1);coneGeo=geo(new T.ConeGeometry(1,1,7));sphereGeo=geo(new T.SphereGeometry(1,14,10));ringGeo=geo(new T.RingGeometry(.91,1,64));discGeo=geo(new T.CircleGeometry(1,64))
 mapBase=mesh(geo(new T.CylinderGeometry(RIFT_ARENA+.26,RIFT_ARENA+.5,.7,96)),rock,0,-.35,0)
 mapBase.receiveShadow=true
 const floor=mesh(geo(new T.CircleGeometry(RIFT_ARENA+.18,96)),stone,0,.006,0,1,1,1,scene,false);floor.rotation.x=-Math.PI/2
 lavaUniform={time:{value:0},flow:{value:new T.Color(0xed8334)}}
 const lavaMat=mat(new T.ShaderMaterial({uniforms:lavaUniform,vertexShader:`
 varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,fragmentShader:`
 varying vec2 p;uniform float time;uniform vec3 flow;
 float rnd(vec2 v){return fract(sin(dot(v,vec2(41.7,97.3)))*43758.54);}
 float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.0-2.0*f);return mix(mix(rnd(i),rnd(i+vec2(1,0)),f.x),mix(rnd(i+vec2(0,1)),rnd(i+vec2(1,1)),f.x),f.y);}
 void main(){vec2 v=p*.32+vec2(time*.018,-time*.013);float a=n(v*2.0)+.52*n(v*4.4)+.2*n(v*13.0);float vein=pow(max(0.0,1.0-abs(a-.83)*5.0),5.0);vec3 col=mix(flow*.12,flow,vein);col+=flow*pow(vein,4.0)*.45;gl_FragColor=vec4(col,1.0);}`}))
 lava=mesh(geo(new T.CircleGeometry(32,96)),lavaMat,0,-.42,0,1,1,1,scene,false);lava.rotation.x=-Math.PI/2
 const rimMat=standard(0x565156,{roughness:.85}),ornament=mat(new T.MeshBasicMaterial({color:0xb97145,transparent:true,opacity:.65,side:T.DoubleSide}))
 for(const r of [5.2,10.4,17.9]){const o=mesh(geo(new T.RingGeometry(r-.035,r,96)),ornament,0,.018,0,1,1,1,scene,false);o.rotation.x=-Math.PI/2}
 for(let i=0;i<12;i++){const angle=i*Math.PI/6;const o=mesh(boxGeo,metal,Math.cos(angle)*5.2,.022,Math.sin(angle)*5.2,.12,.012,.65,scene,false);o.rotation.y=-angle}
 const foundation=geo(new T.CylinderGeometry(.9,1.13,.35,8)),shaft=geo(new T.CylinderGeometry(.57,.69,1,8))
 for(const p of RIFT_PILLARS){
  mesh(foundation,basalt,p.x,.18,p.z)
  mesh(shaft,darkStone,p.x,1.1,p.z,1,1.75,1)
  mesh(rockGeo,rock,p.x,2.12,p.z,.71,.43,.7)
  for(let i=0;i<3;i++){const a=i*2.094;mesh(boxGeo,metal,p.x+Math.cos(a)*.48,1.65,p.z+Math.sin(a)*.48,.09,.34,.10)}
 }
 // Perimeter ring of crumbling vaulted ruins. All architecture is original,
 // outside the playable floor; real pillar colliders match the six inner shafts.
 for(let i=0;i<9;i++){
  const a=i*2*Math.PI/9,group=new T.Group();group.position.set(Math.cos(a)*20.0,-.05,Math.sin(a)*20.0);group.rotation.y=-a+Math.PI/2;scene.add(group)
  for(const x of [-1.9,1.9]){
   mesh(boxGeo,basalt,x,.35,0,1.25,.70,1.5,group)
   for(let j=0;j<5;j++){const o=mesh(boxGeo,darkStone,x,.78+j*.64,0,.95,.61,1.05,group);o.rotation.y=(j%2?.03:-.03)}
   mesh(boxGeo,metal,x,4.02,0,1.15,.24,1.22,group)
  }
  const pieces=i%3===1?5:9
  for(let k=0;k<pieces;k++){
   const angle=Math.PI*k/8,ox=1.9*Math.cos(angle),oy=4.06+1.9*Math.sin(angle)
   const o=mesh(boxGeo,darkStone,ox,oy,0,.78,.57,1.05,group);o.rotation.z=angle+Math.PI/2
  }
  if(i%2===0){const h=mesh(coneGeo,basalt,0,7.1,-.15,.31,.8,.31,group);h.rotation.z=.06}
 }
 // Basalt stacks beyond the lava, with a deliberately irregular jagged skyline.
 let seed=72491;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<55;i++){
  const ang=rand()*Math.PI*2,r=24+rand()*12,h=1+rand()*8,w=.7+rand()*2.3
  const o=mesh(rockGeo,i%3?rock:obsidian,Math.cos(ang)*r,h*.45-1,Math.sin(ang)*r,w,h*.67,w*.9,scene,false);o.rotation.set(rand()*.22,ang,rand()*.24-.12)
 }
 torchMat=standard(0xff8c38,{emissive:0xff5b17,emissiveIntensity:2.4,roughness:.55})
 for(let i=0;i<8;i++){
  const ang=i*Math.PI/4+.18,x=Math.cos(ang)*17.2,z=Math.sin(ang)*17.2
  mesh(foundation,darkStone,x,.19,z,.55,.75,.55)
  mesh(shaft,metal,x,.67,z,.29,.8,.29)
  mesh(geo(new T.CylinderGeometry(.35,.21,.14,10)),basalt,x,1.18,z)
  const flame=mesh(rockGeo,torchMat,x,1.51,z,.19,.4,.19,scene,false);torches.push(flame)
 }
 // Fixed (not thousands of translucent billboards) drifting glowing motes.
 const count=105,arr=new Float32Array(count*3)
 for(let i=0;i<count;i++){arr[i*3]=(rand()-.5)*40;arr[i*3+1]=.5+rand()*5;arr[i*3+2]=(rand()-.5)*40}
 embers=new T.Points(geo(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(arr,3))),mat(new T.PointsMaterial({color:0xff9354,size:.063,transparent:true,opacity:.65,depthWrite:false,blending:T.AdditiveBlending})));scene.add(embers)
 const hemi=new T.HemisphereLight(0xbdc9ff,0x82513d,2.1);scene.add(hemi)
 const sun=new T.DirectionalLight(0xcad9ff,2.4);sun.position.set(9,17,7);sun.castShadow=true;sun.shadow.mapSize.set(touch?1024:2048,touch?1024:2048);Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:.5,far:60});sun.shadow.bias=-.0008;sun.shadow.normalBias=.02;scene.add(sun)
 const rim=new T.DirectionalLight(0xff7c38,1.3);rim.position.set(-10,7,-16);scene.add(rim)
 paintRift=createBiomes(hemi,sun)
}
async function loadCliffs(){
 try{
  const asset=await loader.loadAsync('/web-assets/ph-rock-face-lod-2a3bc71889a831a9.glb')
  if(dead)return
  const model=asset.scene,bounds=new T.Box3().setFromObject(model),size=bounds.getSize(new T.Vector3()),centre=bounds.getCenter(new T.Vector3())
  const scale=7.9/Math.max(size.x,size.y,size.z,.01)
  for(let i=0;i<8;i++){
   const angle=i*Math.PI/4+.2,group=new T.Group(),o=model.clone(true);o.scale.multiplyScalar(scale);o.position.set(-centre.x*scale,-bounds.min.y*scale,-centre.z*scale)
   group.position.set(Math.cos(angle)*24.5,-.45,Math.sin(angle)*24.5);group.rotation.y=Math.PI/2-angle;group.add(o);scene.add(group)
  }
  document.body.dataset.cliffs='photogrammetry'
 }catch(err){document.body.dataset.cliffs='procedural'}
}
function monsterMats(type){
 if(monsterMaterials[type])return monsterMaterials[type]
 const colors={ash:[0x605251,0x28262f],ember:[0x5f3b36,0x282028],frost:[0x516979,0x283a53],storm:[0x54536d,0x27283f],sovereign:[0x664047,0x26202e]}
 const [a,b]=colors[type],accent=new T.Color(RIFT_TYPES[type].color)
 const result={body:standard(a,{roughness:.86}),plate:standard(b,{roughness:.64,metalness:.22}),glow:standard(accent,{emissive:accent,emissiveIntensity:2.1,roughness:.44}),eye:mat(new T.MeshBasicMaterial({color:accent,toneMapped:false}))}
 monsterMaterials[type]=result;return result
}
function createMonster(e){
 const type=e.type,d=RIFT_TYPES[type],m=monsterMats(type),root=new T.Group(),body=new T.Group()
 root.add(body);scene.add(root);root.scale.setScalar(d.scale)
 const wide=type==='ember'||type==='sovereign'?1.15:1,thick=type==='frost'?.91:1
 mesh(rockGeo,m.body,0,.87,0,.43*wide,.62,.31*thick,body)
 mesh(rockGeo,m.plate,0,1.26,.03,.59*wide,.49,.31,body)
 mesh(rockGeo,m.body,0,1.69,.015,.34,.33,.28,body)
 mesh(rockGeo,m.plate,0,1.58,.17,.27,.17,.21,body)
 mesh(rockGeo,m.glow,0,1.18,.299,.13,.17,.065,body,false)
 for(const side of [-1,1]){
  mesh(sphereGeo,m.eye,side*.127,1.74,.235,.065,.043,.061,body,false)
  const horn=mesh(coneGeo,m.plate,side*.23,1.99,-.035,.105,.53,.10,body);horn.rotation.z=-side*.49;horn.rotation.x=-.12
  const jaw=mesh(rockGeo,m.body,side*.17,1.56,.20,.11,.16,.12,body)
  const shoulder=mesh(rockGeo,m.plate,side*.55*wide,1.35,0,.32,.31,.33,body)
  const spike=mesh(coneGeo,m.plate,side*.7*wide,1.68,-.08,.13,.50,.13,body);spike.rotation.z=-side*.44
  const stripe=mesh(boxGeo,m.glow,side*.31*wide,1.18,.275,.065,.29,.03,body,false);stripe.rotation.z=side*-.52
 }
 const arms=[],legs=[]
 for(const side of [-1,1]){
  const arm=new T.Group();arm.position.set(side*.59*wide,1.25,0);body.add(arm);arms.push(arm)
  mesh(rockGeo,m.body,side*.04,-.25,0,.22,.4,.24,arm)
  mesh(rockGeo,m.plate,side*.065,-.54,.026,.26,.30,.28,arm)
  mesh(rockGeo,m.glow,side*.08,-.62,.20,.066,.17,.07,arm,false)
  mesh(rockGeo,m.body,side*.05,-.77,.04,.19,.22,.19,arm)
  const leg=new T.Group();leg.position.set(side*.27,.66,0);body.add(leg);legs.push(leg)
  mesh(rockGeo,m.body,0,-.20,0,.2,.33,.21,leg)
  mesh(rockGeo,m.plate,0,-.48,.04,.22,.27,.25,leg)
  mesh(rockGeo,m.plate,0,-.58,.13,.25,.14,.32,leg)
 }
 // Type silhouettes are genuinely different: ice crown, storm antlers and
 // sovereign dorsal spikes, rather than only recoloured copies.
 if(type==='frost'||type==='storm'||type==='sovereign'){
  const count=type==='sovereign'?5:3
  for(let j=0;j<count;j++){
   const angle=(j-(count-1)/2)*.43,o=mesh(coneGeo,m.body,Math.sin(angle)*.27,2.04+Math.cos(angle)*.07,-.11,.10,.53+.1*(j%2),.10,body);o.rotation.z=-angle*1.3
  }
 }
 if(type==='sovereign'){for(let i=0;i<5;i++){const x=(i-2)*.18;const spike=mesh(coneGeo,m.plate,x,1.56+Math.abs(x)*.22,-.36,.10,.55,.10,body);spike.rotation.x=-.44}}
 const bar=new T.Group();scene.add(bar);mesh(boxGeo,obsidian,0,0,0,1.28,.095,.015,bar,false)
 const hp=mesh(boxGeo,m.eye,-.02,0,.014,1.20,.052,.012,bar,false)
 const tele=new T.Group();scene.add(tele);const color=new T.Color(d.color)
 const fill=mesh(discGeo,mat(new T.MeshBasicMaterial({color:0xe84032,transparent:true,opacity:.14,side:T.DoubleSide,depthWrite:false})),0,.025,0,1,1,1,tele,false);fill.rotation.x=-Math.PI/2
 const border=mesh(ringGeo,mat(new T.MeshBasicMaterial({color,transparent:true,opacity:.94,side:T.DoubleSide,depthWrite:false})),0,.035,0,1,1,1,tele,false);border.rotation.x=-Math.PI/2
 const countdown=mesh(ringGeo,mat(new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.62,side:T.DoubleSide,depthWrite:false})),0,.045,0,1,1,1,tele,false);countdown.rotation.x=-Math.PI/2
 tele.visible=false
 return {root,body,arms,legs,bar,hp,tele,fill,border,countdown}
}
function removeMonster(a){scene.remove(a.root,a.bar,a.tele);for(const o of [a.fill,a.border,a.countdown])o.material.dispose()}
function resetWorld(){
 if(!compat){for(const a of actors.values())removeMonster(a);for(const f of fx)disposeFX(f)}actors.clear();fx=[];seen=0
}
function updateMonsters(t){
 const active=new Set(state.enemies.map(e=>e.id))
 for(const [id,a] of actors)if(!active.has(id)){removeMonster(a);actors.delete(id)}
 for(const e of state.enemies){
  let a=actors.get(e.id);if(!a){a=createMonster(e);actors.set(e.id,a)}
  const d=RIFT_TYPES[e.type];a.root.position.set(e.x,0,e.z);a.root.rotation.y=e.yaw;a.root.visible=e.alive||e.death<.8
  const h=e.alive?1:Math.max(.02,1-e.death*.92),phase=t*(e.type==='ash'?7.3:4.7),wind=e.target?1-e.wind/d.wind:0
  a.root.scale.setScalar(d.scale*h);a.body.position.y=(e.alive?Math.sin(phase)*.035*e.move:0)-wind*.16
  a.body.rotation.z=Math.sin(phase)*.044*e.move
  a.body.rotation.x=wind*-.16+(e.alive?0:.22*e.death)
  for(let i=0;i<2;i++){const sign=i?1:-1;a.arms[i].rotation.set(sign*Math.sin(phase)*.45*e.move-wind*1.65,0,sign*(.10+.14*wind));a.legs[i].rotation.x=-sign*Math.sin(phase)*.32*e.move+wind*.11}
  a.bar.visible=e.alive;a.bar.position.set(e.x,d.scale*2.38+.13,e.z);a.bar.quaternion.copy(camera.quaternion)
  a.hp.scale.x=1.2*e.hp/e.maxHp;a.hp.position.x=-.6+.6*e.hp/e.maxHp
  a.tele.visible=!!e.target&&e.alive
  if(e.target){
   const radius=d.radius*(1+(state.level-1)*.025),progress=e.wind/d.wind;a.tele.position.set(e.target.x,0,e.target.z);a.tele.scale.set(radius,1,radius)
   a.countdown.scale.setScalar(.2+.79*progress);const last=e.wind<=.22
   a.fill.material.color.setHex(last?0xf89b39:0xbb322e)
   a.countdown.material.color.setHex(last?0x8effff:0xffffff)
   a.countdown.material.opacity=last?1:.78
   a.fill.material.opacity=last?.40:.09+.18*(1-progress)
  }
 }
}
function basic(color,opacity=.8){return new T.MeshBasicMaterial({color,transparent:true,opacity,side:T.DoubleSide,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending})}
function effectRing(event,color,life=.75){
 const g=new T.Group(),m=basic(color,.85),o=new T.Mesh(ringGeo,m);g.add(o);o.rotation.x=-Math.PI/2;g.position.set(event.x,.08,event.z);scene.add(g)
 const particles=new T.BufferGeometry(),arr=new Float32Array(36),v=[]
 for(let i=0;i<12;i++){const angle=i*Math.PI/6;v.push([Math.cos(angle),.4+Math.sin(i*1.7)**2,Math.sin(angle)])}
 particles.setAttribute('position',new T.BufferAttribute(arr,3));const pm=new T.PointsMaterial({color,size:.13,transparent:true,opacity:.9,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})
 g.add(new T.Points(particles,pm));return {root:g,own:[m,pm,particles],life,age:0,ring:o,particles,v,radius:event.radius||1.2,color,kind:'ring'}
}
function effectFire(event){
 const f=effectRing(event,0xff8d35,.85),g=f.root
 const core=new T.Mesh(sphereGeo,basic(0xffecd0,.95)),shell=new T.Mesh(rockGeo,basic(0xff5e20,.70)),tail=new T.Mesh(sphereGeo,basic(0xff922d,.54))
 core.scale.setScalar(.19);shell.scale.setScalar(.32);tail.scale.set(.22,.18,.43)
 const flight=new T.Group();flight.add(tail,shell,core);g.add(flight);f.own.push(core.material,shell.material,tail.material)
 f.kind='fire';f.flight=flight;f.tail=tail;f.shell=shell;f.offset={x:event.from.x-event.x,z:event.from.z-event.z};return f
}
function effectBolt(event,color=0x9deeff){
 const g=new T.Group(),lines=[]
 for(let j=1;j<event.chain.length;j++){
  const a=event.chain[j-1],b=event.chain[j],points=[]
  for(let k=0;k<=8;k++){const t=k/8,jitter=k===0||k===8?0:Math.sin(k*14.7+j*3)*.27;points.push(new T.Vector3(a.x+(b.x-a.x)*t+jitter,.95+Math.sin(t*Math.PI)*.7+jitter,a.z+(b.z-a.z)*t-jitter))}
  const geom=new T.BufferGeometry().setFromPoints(points),m=new T.LineBasicMaterial({color,transparent:true,opacity:1,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),line=new T.Line(geom,m);g.add(line);lines.push(geom,m)
  const core=new T.Mesh(sphereGeo,basic(color,.7));core.scale.setScalar(.21);core.position.set(b.x,1.05,b.z);g.add(core);lines.push(core.material)
 }
 scene.add(g);return {root:g,own:lines,life:.36,age:0,kind:'bolt'}
}
function disposeFX(f){scene.remove(f.root);for(const o of f.own)o.dispose()}
function updateFX(dt){
 for(const e of state.events)if(e.id>seen){
  seen=e.id;combatCue(e);let f=null
  if(e.type==='fire'){f=effectFire(e);castTimer=.42;castKind='fire'}
  if(e.type==='lightning'){f=effectBolt(e,e.charged?0x68ffcb:0x9deeff);castTimer=.42;castKind='lightning'}
  if(['ward','guard','counter'].includes(e.type))f=effectRing(e,e.type==='guard'?0xffa982:0x66ffce,.67)
  if(e.type==='enemy-impact'){f=effectRing(e,new T.Color(RIFT_TYPES[e.element]?.color||'#ff663e'),.64)}
  if(e.type==='death'){f=effectRing({...e,radius:1.55},0xdeb779,.55)}
  if(e.type==='perfect')f=effectRing(e,0x8efff4,.56)
  if(e.type==='dodge'){f=effectRing({...e,radius:.75},0x9cbaff,.4)}
  if(e.type==='reward'){f=effectRing({x:state.player.x,z:state.player.z,radius:2.2},0x84ffd0,.85)}
  if(e.type==='player-hit')damageFlashUntil=performance.now()+185
  if(f){fx.push(f);if(fx.length>24)disposeFX(fx.shift())}
 }
 for(let i=fx.length-1;i>=0;i--){
  const f=fx[i];f.age+=dt;const p=f.age/f.life
  if(p>=1){disposeFX(f);fx.splice(i,1);continue}
  if(f.kind==='ring'||f.kind==='fire'){
   let burst=p
   if(f.kind==='fire'){
    const q=Math.min(1,p/.31);burst=Math.max(0,(p-.23)/.77);f.flight.visible=q<1
    f.flight.position.set(f.offset.x*(1-q),1.1-Math.sin(q*Math.PI/2)*.67+Math.sin(q*Math.PI)*.45,f.offset.z*(1-q))
    f.flight.rotation.y=Math.atan2(-f.offset.x,-f.offset.z);f.tail.position.z=-.24;f.shell.rotation.y=p*22
   }
   f.ring.scale.setScalar(f.radius*(.08+.92*burst));f.ring.material.opacity=burst>0?(1-burst)*.8:0;const pos=f.particles.attributes.position
   for(let j=0;j<f.v.length;j++){const a=f.v[j];pos.setXYZ(j,a[0]*f.radius*burst,a[1]*Math.sin(burst*Math.PI)*.8,a[2]*f.radius*burst)}pos.needsUpdate=true}
  else f.root.traverse(o=>{if(o.material)o.material.opacity=(1-p)*.92})
 }
}
async function loadHero(){
 const asset=await loader.loadAsync('/web-assets/phantom-studio-07c3fe85b3ed8e65.glb')
 if(dead)return
 hero=new T.Group();const model=asset.scene,bounds=new T.Box3().setFromObject(model),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3())
 const scale=1.93/Math.max(size.y,.001);model.scale.multiplyScalar(scale);model.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale)
 model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}})
 const idleClip=asset.animations.find(x=>x.name==='idle'),walkClip=asset.animations.find(x=>x.name==='stride')
 if(!idleClip||!walkClip)throw Error('Operator animation missing')
 hero.add(model);scene.add(hero);mixer=new T.AnimationMixer(model);idle=mixer.clipAction(idleClip);walk=mixer.clipAction(walkClip)
 castBones=['rightArm','rightForearm','leftArm','leftForearm','torso'].map(name=>model.getObjectByName(name))
 idle.play();walk.play();walk.setEffectiveWeight(0);document.body.dataset.operator='original-rig'
}
function fallbackHero(){
 hero=new T.Group();scene.add(hero);const armor=standard(0x4b616e,{metalness:.35}),trim=standard(0x17232c,{metalness:.2}),skin=standard(0x997b69)
 mesh(boxGeo,armor,0,1.18,0,.65,.71,.38,hero);mesh(sphereGeo,skin,0,1.76,0,.19,.23,.18,hero);mesh(sphereGeo,trim,0,1.88,0,.21,.13,.20,hero)
 for(const s of [-1,1]){mesh(boxGeo,armor,s*.20,.47,0,.24,.8,.27,hero);mesh(boxGeo,trim,s*.20,.1,.07,.27,.16,.38,hero);mesh(boxGeo,armor,s*.42,1.12,0,.24,.62,.24,hero)}
 document.body.dataset.operator='original-procedural-fallback'
}
function resize(){
 if(!renderer)return
 const w=innerWidth,h=innerHeight;camera.aspect=w/h;camera.fov=w<h?55:47;camera.updateProjectionMatrix();renderer.setSize(w,h)
}
function updateHUD(){
 const p=state.player,level=state.level,remaining=state.enemies.filter(e=>e.alive).length
 $('waveTitle').textContent='LEVEL '+String(level).padStart(2,'0')
 $('waveSub').textContent=RIFT_LEVELS[level-1].title
 $('remaining').textContent=state.phase==='ready'?'5 levels · 14 monsters':remaining+' remaining'
 $('hp').textContent=Math.round(p.hp)+' / '+p.maxHp+' HP';$('hpBar').style.width=(p.hp/p.maxHp*100)+'%'
 $('power').textContent='POWER '+Math.round(p.power*100)+'% · '+state.kills+(contest?' DEFEATED':' KILLS')
 if(contest)$('scoreHud').textContent=RIFT_CONTRACTS[state.contract].name+' · SCORE '+riftScore(state).toLocaleString('en-US');
 const ticks=$('waveTicks');if(!ticks.children.length)for(let i=0;i<5;i++)ticks.append(document.createElement('i'));for(let i=0;i<5;i++)ticks.children[i].className=i<state.cleared?'done':i===level-1?'now':''
 notice.textContent=state.notice;notice.classList.toggle('show',state.noticeTime>0&&['active','reward'].includes(state.phase))
 for(const [key,base] of [['fire',1.25],['lightning',3.3],['dodge',2.2],['shield',8.5]]){
  const b=$(key),v=p[key];b.querySelector('i').style.height=(v/base*100)+'%';b.querySelector('small').textContent=v>.02?v.toFixed(1)+'s':key==='fire'?'1 / Q':key==='lightning'?'2 / E':key==='shield'?'3 / R':'SPACE';b.setAttribute('aria-label',key+(v>.02?' recharging':' ready'))
 }
 $('shield').classList.toggle('live',p.ward>0)
 $('lightning').classList.toggle('live',p.surge>0)
 if(p.surge>0)$('lightning').querySelector('small').textContent='BOOST '+p.surge.toFixed(1)
 const danger=state.enemies.filter(e=>e.alive&&e.target&&Math.hypot(p.x-e.target.x,p.z-e.target.z)<=RIFT_TYPES[e.type].radius*(1+(level-1)*.025)+.2).sort((a,b)=>a.wind-b.wind)[0]
 if(danger&&danger.wind<=.66&&p.dodge<=0)$('dodge').querySelector('small').textContent=danger.wind<=.22?'NOW':danger.wind.toFixed(1)+'s'
 document.body.dataset.perfect=String(p.perfect)
 const target=state.enemies.filter(e=>e.alive).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0]
 $('enemy').hidden=!target
 if(target){$('enemyName').textContent=RIFT_TYPES[target.type].name;$('enemyHealth').textContent='  '+Math.ceil(target.hp)+' / '+target.maxHp;$('enemyBar').style.width=target.hp/target.maxHp*100+'%'}
 document.body.dataset.phase=state.phase;document.body.dataset.level=String(level);document.body.dataset.hp=String(p.hp);document.body.dataset.kills=String(state.kills)
 if(state.phase==='defeat'&&overlay.hidden){clearInput();const summary=finishScore();show('RIFT DEFEAT','You cleared '+state.cleared+' of 5 levels and defeated '+state.kills+' monsters. Dodge the marked attack circles and use both elemental powers.','TRY AGAIN',summary||'Progress in this solo mode is session-only.')}
 if(state.phase==='victory'&&overlay.hidden){clearInput();const summary=finishScore();show('RIFT SEALED','You defeated all '+state.kills+' monsters across 5 levels. Spell power reached '+Math.round(p.power*100)+'%.','PLAY AGAIN',summary||'No ranked or online profile changes. Great work!','MISSION COMPLETE')}
}
const targetCam=new T.Vector3(),targetLook=new T.Vector3(),look=new T.Vector3()
let fpsCount=0,fpsTime=0
function render(now){
 if(dead)return
 const dt=last?Math.min(.045,(now-last)/1000):1/60;last=now
 if(ready&&!paused){syncInput();tickRift(state,input,dt);updateFX(dt)}
 const p=state.player,t=now*.001
 if(hero){hero.position.set(p.x,0,p.z);const yaw=castTimer>0&&Number.isFinite(p.castYaw)?p.castYaw:p.yaw,delta=Math.atan2(Math.sin(yaw-hero.rotation.y),Math.cos(yaw-hero.rotation.y));hero.rotation.y+=delta*(1-Math.exp(-dt*14));hero.scale.setScalar(state.phase==='defeat'?.9:1)}
 if(mixer){walk.setEffectiveWeight(p.moving>.05&&state.phase==='active'&&!paused?1:0);idle.setEffectiveWeight(p.moving>.05&&state.phase==='active'&&!paused?0:1);walk.timeScale=p.dash>0?1.9:1.18;mixer.update(dt)}
 castTimer=Math.max(0,castTimer-dt)
 if(hero&&castTimer>0){
  const envelope=Math.sin(Math.PI*castTimer/.42)**.65
  hero.rotation.z=Math.sin(castTimer*9)*.065
  const angles=castKind==='lightning'?[[-1.93,-.12,-.25],[-.52,0,.1],[-1.12,.20,.38],[-.74,0,-.14],[-.11,-.09,.02]]:[[-1.50,-.12,-.19],[-.26,0,.03],[-.64,.20,.26],[-.93,0,-.12],[.10,.08,.025]]
  for(let i=0;i<castBones.length;i++)if(castBones[i])castBones[i].quaternion.slerp(castQ.setFromEuler(castEuler.set(...angles[i])),envelope*.9)
 }else if(hero)hero.rotation.z=0
 const portrait=camera.aspect<1
 targetCam.set(p.x,portrait?14.3:10.8,p.z+(portrait?15.4:12.6));targetLook.set(p.x,.75,p.z-3.3)
 camera.position.lerp(targetCam,1-Math.exp(-dt*5.8));look.lerp(targetLook,1-Math.exp(-dt*6));camera.lookAt(look)
 paintRift(state.level,t,p,state.enemies);updateMonsters(t);lavaUniform.time.value=t
 for(let i=0;i<torches.length;i++){const flame=torches[i];flame.scale.y=.36+.09*Math.sin(t*9+i*2.3);flame.rotation.y=t*.9+i}
 embers.rotation.y=t*.012
 if(frame++%6===0){updateHUD();$('damageFlash').classList.toggle('show',now<damageFlashUntil)}
 renderer.render(scene,camera)
 fpsCount++;if(now-fpsTime>1500){document.body.dataset.fps=String(Math.round(fpsCount*1000/Math.max(1,now-fpsTime)));fpsCount=0;fpsTime=now}
 loop=requestAnimationFrame(render)
}
function bootCompat(){
 compat=true;renderer?.dispose();stage.replaceChildren()
 const cv=document.createElement('canvas');cv.setAttribute('aria-label','Playable compatibility arena');stage.append(cv)
 const cx=cv.getContext('2d');if(!cx)throw new Error('Canvas unavailable')
 let tw=0,th=0;let traces=[]
 function size(){const d=Math.min(devicePixelRatio||1,1.5);tw=innerWidth;th=innerHeight;cv.width=Math.round(tw*d);cv.height=Math.round(th*d);cx.setTransform(d,0,0,d,0,0)}
 size();addEventListener('resize',size)
 const circle=(x,y,r,fill,stroke=null,width=1)=>{cx.beginPath();cx.arc(x,y,Math.max(0,r),0,2*Math.PI);if(fill){cx.fillStyle=fill;cx.fill()}if(stroke){cx.lineWidth=width;cx.strokeStyle=stroke;cx.stroke()}}
 let prev=0
 function draw(now){
  if(dead)return
  const dt=prev?Math.min(.05,(now-prev)/1000):1/60;prev=now
  if(ready&&!paused){syncInput();tickRift(state,input,dt)}
  const scale=Math.max(3.5,Math.min(tw,th)*.38/(RIFT_ARENA+1)),x0=tw/2,y0=th*.49
  const X=x=>x0+x*scale,Y=z=>y0+z*scale,rad=RIFT_ARENA*scale
  let g=cx.createRadialGradient(x0,y0,rad*.15,x0,y0,rad*1.6);g.addColorStop(0,'#182733');g.addColorStop(.61,'#191721');g.addColorStop(1,'#080b11');cx.fillStyle=g;cx.fillRect(0,0,tw,th)
  circle(x0,y0,rad+8,'#171921','#fda66166',3);circle(x0,y0,rad,'#252a33','#7c6365',2)
  cx.save();cx.beginPath();cx.arc(x0,y0,rad,0,Math.PI*2);cx.clip()
  for(let q=-19;q<=19;q+=2.5){cx.strokeStyle='#91bdd114';cx.lineWidth=1;cx.beginPath();cx.moveTo(X(q),Y(-19));cx.lineTo(X(q),Y(19));cx.moveTo(X(-19),Y(q));cx.lineTo(X(19),Y(q));cx.stroke()}
  circle(x0,y0,rad*.34,null,'#ea9e4e35',2)
  for(const o of RIFT_PILLARS){circle(X(o.x)+3,Y(o.z)+4,o.radius*scale+3,'#0008');circle(X(o.x),Y(o.z),o.radius*scale,'#4b4a53','#ada0a0',1.4)}
  for(const e of state.enemies){if(!e.alive)continue;const d=RIFT_TYPES[e.type];if(e.target){const r=d.radius*(1+(state.level-1)*.025)*scale;circle(X(e.target.x),Y(e.target.z),r,'#db4b4b36',d.color,2);circle(X(e.target.x),Y(e.target.z),r*(1-e.wind/d.wind),null,'#ffe4bc',2)}}
  if(contest&&state.phase!=='ready')for(const e of state.events)if(e.id>seen){seen=e.id;combatCue(e);if(e.type==='lightning'||e.type==='fire'||e.type==='counter'||e.type==='perfect')traces.push({...e,life:.5})}
  for(const f of traces){
   const a=Math.min(1,f.life*3)
   if(f.type==='lightning'){cx.save();cx.globalAlpha=a;cx.strokeStyle=f.charged?'#e8eaff':'#7cf0ff';cx.lineWidth=f.charged?4:2.5;cx.shadowColor='#8cf3ff';cx.shadowBlur=12;cx.beginPath();for(const [i,o] of f.chain.entries()){const x=X(o.x),y=Y(o.z);if(i===0)cx.moveTo(x,y);else cx.lineTo(x,y)}cx.stroke();cx.restore()}
   else if(Number.isFinite(f.x)&&Number.isFinite(f.z)){cx.globalAlpha=a;circle(X(f.x),Y(f.z),(f.radius||2.5)*scale*(1.15-f.life),null,f.type==='fire'?'#ffb372':'#91fff0',3);cx.globalAlpha=1}
   f.life-=dt
  }traces=traces.filter(f=>f.life>0)
  for(const e of state.enemies){if(!e.alive)continue;const d=RIFT_TYPES[e.type],x=X(e.x),y=Y(e.z),r=Math.max(8,d.scale*scale*.52);circle(x+2,y+3,r+2,'#0008');circle(x,y,r,d.color,e.guard>0?'#e6fafb':'#151623',e.guard>0?3:2);circle(x,y-r*.28,r*.40,'#21242d');cx.fillStyle='#080b0f';cx.fillRect(x-r,y-r-8,r*2,3);cx.fillStyle=d.color;cx.fillRect(x-r,y-r-8,r*2*e.hp/e.maxHp,3)}
  const p=state.player,x=X(p.x),y=Y(p.z),r=Math.max(8,scale*.58);if(p.ward>0)circle(x,y,r+7,'#65e8df22','#65e8df',3);if(p.surge>0)circle(x,y,r+11,null,'#fdf2b3',2);circle(x+2,y+4,r+2,'#0008');circle(x,y,r,p.invuln>0?'#c0f9eb':'#80c5cc','#effaff',2)
  cx.fillStyle='#e9fbff';cx.beginPath();cx.moveTo(x+Math.sin(p.yaw)*r*1.8,y+Math.cos(p.yaw)*r*1.8);cx.lineTo(x+Math.sin(p.yaw+2.25)*r*.82,y+Math.cos(p.yaw+2.25)*r*.82);cx.lineTo(x+Math.sin(p.yaw-2.25)*r*.82,y+Math.cos(p.yaw-2.25)*r*.82);cx.closePath();cx.fill()
  cx.restore()
  if(frame++%4===0)updateHUD();loop=requestAnimationFrame(draw)
 }
 ready=true;launch.disabled=false;launch.textContent='ENTER THE RIFT';$('overlaySub').textContent='Compatibility mode · same five levels, abilities and scoring';document.body.dataset.backend='canvas2d'
 const a=$('compatLink');if(a){a.href=location.pathname;a.textContent='Try full 3D'}
 loop=requestAnimationFrame(draw)
}
async function boot(){
 try{
  if(contest&&new URLSearchParams(location.search).get('render')==='2d'){bootCompat();return}
  renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
  renderer.setPixelRatio(Math.min(devicePixelRatio,touch?1.45:1.7));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05
  stage.append(renderer.domElement);scene=new T.Scene();scene.background=new T.Color(0x151924);scene.fog=new T.FogExp2(0x151924,.025);camera=new T.PerspectiveCamera(47,1,.1,100);camera.position.set(0,10.8,18);look.set(0,.75,2.7)
  environment();resize();addEventListener('resize',resize);loadCliffs()
  try{await loadHero()}catch(err){fallbackHero();console.warn('Rift operator fallback:',err?.message)}
  ready=true;launch.disabled=false;launch.textContent='ENTER THE RIFT';$('overlaySub').textContent='No sign-in required · solo session · touch or keyboard';document.body.dataset.backend='webgl2'
  last=performance.now();fpsTime=last;loop=requestAnimationFrame(render)
 }catch(err){if(contest){console.warn('3D unavailable; using playable compatibility view');try{bootCompat();return}catch{}}show('3D UNAVAILABLE','Your browser could not start WebGL2. Try a recent Chrome or Edge browser with hardware acceleration enabled.','3D REQUIRED','Return to the Apex Fire lobby.');launch.disabled=true;document.body.dataset.error='true';console.error(err)}
}
boot()
addEventListener('pagehide',e=>{if(e.persisted){clearInput();if(!paused&&['active','reward'].includes(state.phase))togglePause();return}dead=true;clearInput();cancelAnimationFrame(loop);mixer?.stopAllAction();resetWorld();for(const x of [...geometries,...materials,...textures])x.dispose();scene?.traverse(o=>{if(o.isMesh){o.geometry?.dispose();if(Array.isArray(o.material))for(const m of o.material)m.dispose();else o.material?.dispose()}});renderer?.dispose()})
