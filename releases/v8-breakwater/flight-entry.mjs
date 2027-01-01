import {sonataMixer} from './sonata.mjs'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {duel,powers,radiusFor,reachesPlayer,RIFT_ARENA,RIFT_PILLARS,RIFT_WALLS,RIFT_TYPES,RIFT_LEVELS,newRift,startRift,tickRift,riftScore,riftContract,RIFT_CONTRACTS} from './flight-rules.mjs'
const $=id=>document.getElementById(id)
const stage=$('stage'),overlay=$('overlay'),launch=$('launch'),notice=$('notice')
const touch=matchMedia('(pointer:coarse)').matches
const contest=document.body.dataset.contest==='true'
let selected='standard',compat=false,riftSoftware=false
const bestKey=key=>'apex.rift.gauntlet.best.flight.v1.'+key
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
 $('challengeMenu').addEventListener('click',()=>{if(!ready)return;resetWorld();paused=false;state=newRift(selected);clearInput();$('pause').textContent='II';$('scoreDetails').textContent='';show('MONSTER RIFT','Seal eight elemental levels. Dodge marked circles at the last moment to charge Lightning, then break the drake’s guard.','ENTER THE RIFT','Choose a contract and play.','APEX FIRE • ORIGINAL SOLO CHALLENGE');updateHUD()})
}
function finishScore(){
 if(state.duel){$('scoreDetails').textContent='Practice • '+state.time.toFixed(1)+'s • '+state.player.guards+' counters';return 'Practice does not change your personal best.'}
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
 input.slash=keys.has('f')||buttons.has('slash')||buttonKeys.has('slash')||pending.has('slash')
 input.fly=pending.has('fly')
 input.sprint=keys.has('shift')||buttons.has('sprint')||buttonKeys.has('sprint')||pending.has('sprint')
 pending.clear()
}
const spellKeys={'v':'fly','q':'fire','1':'fire','e':'lightning','2':'lightning',' ':'dodge','r':'shield','3':'shield','f':'slash','shift':'sprint'}
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(editing)return;if(intro){if(k===' '||k==='escape'||k==='enter'){e.preventDefault();skip()}return}if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','q','e','1','2','3','r','v','f','shift',' ','escape'].includes(k))e.preventDefault();if(k==='escape'&&!e.repeat){togglePause();return}if(spellKeys[k]&&!keys.has(k))pending.add(spellKeys[k]);keys.add(k)})
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
addEventListener('blur',clearInput);document.addEventListener('visibilitychange',()=>{clearInput();if(document.hidden&&['active','reward'].includes(state.phase)&&!paused)togglePause()})
for(const k of ['fire','lightning','dodge','shield','slash','sprint','fly']){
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
function show(title,text,label,sub,kicker='APEX FIRE   /   RIFT GAUNTLET'){
 $('objectiveHelp').open=false;document.querySelector('.card').scrollTop=0
 $('duel').hidden=paused;overlay.hidden=false;if(contest){$('contractPicker').hidden=paused;$('objectiveHelp').hidden=paused;if(paused)$('scoreDetails').textContent=''}$('overlayKicker').textContent=kicker;$('overlayTitle').textContent=title;$('overlayText').textContent=text;launch.textContent=label;$('overlaySub').textContent=sub
}
let combatAudio=null,riftSound=null,sonataState='',lastStep=0
const soundCheck=$('riftAudio'),soundButton=$('soundToggle')
try{soundCheck.checked=localStorage.getItem('rift.sonata.sound')!=='off'}catch{soundCheck.checked=true}
function refreshSound(){
 soundButton.textContent=soundCheck.checked?'♫ SOUND':'♫ MUTED'
 soundButton.setAttribute('aria-pressed',String(soundCheck.checked))
 if(!riftSound||!combatAudio)return
 const next=!soundCheck.checked||document.hidden||paused?'':state.phase==='ready'?'menu':state.phase==='active'||state.phase==='reward'?(state.level>=6?'boss':'battle'):''
 riftSound.setMode(next)
 if((compat||!mixer)&&soundCheck.checked&&state.phase==='active'&&!paused&&!intro&&!state.player.altitude&&state.player.moving>.1&&state.time-lastStep>(state.player.sprinting?.25:.4)){lastStep=state.time;riftSound.cue('step')}
 if(sonataState!==state.phase){
  sonataState=state.phase
  if(soundCheck.checked&&['defeat','victory'].includes(sonataState))riftSound.cue(sonataState)
 }
}
function beginSound(){
 if(!soundCheck.checked)return
 try{
  if(!combatAudio){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;combatAudio=new C({latencyHint:'interactive'});riftSound=sonataMixer(combatAudio,combatAudio.destination)}
  combatAudio.resume().then(()=>{refreshSound();document.body.dataset.audio='running'}).catch(()=>{})
 }catch{combatAudio=null;riftSound=null}
}
function changeSound(){
 try{localStorage.setItem('rift.sonata.sound',soundCheck.checked?'on':'off')}catch{}
 if(soundCheck.checked){beginSound();refreshSound()}
 else{riftSound?.stop();document.body.dataset.audio='muted'}
 refreshSound()
}
soundCheck.addEventListener('change',changeSound)
soundButton.addEventListener('click',()=>{soundCheck.checked=!soundCheck.checked;changeSound()})
document.addEventListener('pointerdown',()=>{if(soundCheck.checked&&combatAudio?.state!=='running')beginSound()},{capture:true})
document.addEventListener('visibilitychange',refreshSound)
function combatCue(e){
 if(!soundCheck.checked||document.hidden||paused||combatAudio?.state!=='running')return
 const source=e.type==='lightning'?e.chain?.[0]:e
 riftSound?.cue(({land:'wall-hit',lift:'dodge',power:e.skill===3?'lightning':e.skill===5?'wall-break':'fire',charge:'windup'})[e.type]||e.type,e,clamp(((source?.x??state.player.x)-state.player.x)/14,-.8,.8))
}
function togglePause(){
 if(editing||intro||!ready||!['active','reward'].includes(state.phase))return
 paused=!paused;clearInput();refreshSound();$('pause').textContent=paused?'▶':'II'
 if(paused)show('RIFT PAUSED','Your level and progress are safe for this session.','RESUME','Return to the same battle.')
 else overlay.hidden=true
}
$('pause').addEventListener('click',togglePause)
$('duel').onclick=()=>launchRun(true)
launch.addEventListener('click',()=>launchRun(false))
function launchRun(practice){
 if(!ready||editing)return
 beginSound()
 if(paused){paused=false;overlay.hidden=true;$('pause').textContent='II';clearInput();return}
 resetWorld();state=practice?duel(selected):startRift(contest?selected:'standard');paused=false;seen=0;lastStep=0;sonataState='';combatCue({type:'start'});overlay.hidden=true;clearInput();if(contest)$('scoreDetails').textContent='';updateHUD()
}
const geometries=[],materials=[],textures=[]
const geo=g=>(geometries.push(g),g)
const mat=m=>(materials.push(m),m)
function standard(color,opts={}){return mat(new T.MeshStandardMaterial({color,roughness:.77,metalness:.08,...opts}))}
function texture(path,repeat=1,color=false){
 const t=new T.TextureLoader().load(path);textures.push(t);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeat,repeat);if(color)t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer?.capabilities.getMaxAnisotropy()||1);return t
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
  [0x0b2824,0x768a79,0xaaf4b0,0x92f87a,0x2b985d,'Poison grove'],
  [0x360e1c,0x967475,0xffae95,0xfa2840,0xc02137,'Crimson hunt'],
  [0x372838,0xc2af8f,0xffe1a7,0xffda6a,0xcd9746,'Cathedral of glass'],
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
   groups.forEach((g,i)=>g.visible=i===[0,1,2,3,0,1,2,4][level-1])
   scene.background?.set(sky);scene.fog?.color.set(sky)
   stone.color.set(floor);sun.color.set(light);hemi.color.set(light)
   lavaUniform.flow.value.set(flow);embers.material.color.set(embersColor);torchMat.emissive.set(embersColor)
   document.body.dataset.region=region;lastLevel=level
  }
  sun.intensity=level===4&&t%5.4<.095?4:2.4
  shell.visible=p.ward>0
  if(shell.visible){shell.position.set(p.x,p.altitude+1.01,p.z);shell.rotation.y=t*.55;shell.scale.setScalar(.96+.025*Math.sin(t*7))}
  const foe=foes.find(e=>e.guard>0&&e.alive)
  boss.visible=!!foe
  if(foe){boss.position.set(foe.x,1.9,foe.z);boss.scale.setScalar(2.1);boss.rotation.y=-t}
 }
}

// Render repeated masonry and pillars in shared batches; animated torches stay independent.
function batchArena(){
 const bins=new Map()
 scene.updateMatrixWorld(true)
 scene.traverse(o=>{
  if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||torches.includes(o)||o.material.transparent)return
  const key=o.geometry.uuid+o.material.uuid+o.castShadow
  if(!bins.has(key))bins.set(key,[])
  bins.get(key).push(o)
 })
 for(const list of bins.values()){
  if(list.length<3)continue
  const o=list[0],group=new T.InstancedMesh(o.geometry,o.material,list.length)
  group.castShadow=o.castShadow;group.receiveShadow=true
  list.forEach((part,i)=>{group.setMatrixAt(i,part.matrixWorld);part.removeFromParent()})
  scene.add(group)
 }
}
function packArmour(node,key){
 const bins=new Map()
 for(const part of [...node.children])if(part.isMesh){
  const mat=part.material
  if(!bins.has(mat))bins.set(mat,[])
  bins.get(mat).push(part)
 }
 for(const [mat,parts] of bins)if(parts.length>1){
  const k=key+'-'+mat.uuid
  if(!forged.has(k)){
   const components=parts.map(p=>{
    p.updateMatrix()
    const g=p.geometry.index?p.geometry.toNonIndexed():p.geometry.clone()
    return g.applyMatrix4(p.matrix)
   })
   forged.set(k,geo(mergeGeometries(components)))
   components.forEach(g=>g.dispose())
  }
  parts.forEach(p=>p.removeFromParent())
  mesh(forged.get(k),mat,0,0,0,1,1,1,node,parts.some(p=>p.castShadow))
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
 batchArena()
 paintRift=createBiomes(hemi,sun)
}
// Radially cut stone, darkened joints and a pulse through the level's mineral seams.
function riftPaving(){
 stone.onBeforeCompile=shader=>{
  shader.uniforms.strataTime=lavaUniform.time
  shader.uniforms.strataColor=lavaUniform.flow
  shader.vertexShader='varying vec3 vSlab;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vSlab=(modelMatrix*vec4(transformed,1.)).xyz;')
  shader.fragmentShader='varying vec3 vSlab; uniform float strataTime; uniform vec3 strataColor;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 cutXZ=vSlab.xz;
   float rad=length(cutXZ);
   float angle=atan(cutXZ.y,cutXZ.x+.00001);
   float grit=texture2D(map,cutXZ*.087).g;
   float row=floor(rad/1.3);
   float rays=max(8.,8.*row);
   vec2 grid=vec2(rad/1.3,angle*rays/6.283185+row*.478)+grit*.059;
   vec2 border=abs(fract(grid)-.5);
   float joint=max(border.x,border.y);
   float tamp=smoothstep(.45,.493,joint)*smoothstep(.6,1.4,rad);
   float face=fract(sin(dot(floor(grid),vec2(44.135,83.227)))*847.13);
   diffuseColor.rgb*=mix(.52,1.38,face)*(.79+grit*.8)*(1.-.84*tamp);
   float beat=.55+.38*sin(strataTime*1.32-rad*.47+angle*3.);
   float veins=smoothstep(.48,.50,joint)*smoothstep(.06,.26,grit)*smoothstep(1.5,4.,rad);
  `).replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    totalEmissiveRadiance+=strataColor*veins*beat*.78;
  `)
 }
 stone.needsUpdate=true
}
async function riftVista(){
 try{
  const {scene:model}=await loader.loadAsync('/web-assets/vista-v1.glb')
  if(dead)return
  const stack=model.getObjectByName('Basalt'),rim=model.getObjectByName('Escarpment')
  if(!stack||!rim)return
  geo(stack.geometry);geo(rim.geometry);mat(stack.material);mat(rim.material)
  rim.material.side=T.DoubleSide;rim.material.color.set(0x685d71)
  rim.scale.set(36,37,36);rim.position.y=-1;scene.add(rim)
  const basaltRing=new T.InstancedMesh(stack.geometry,stack.material,17),tmp=new T.Object3D()
  for(let i=0;i<17;i++){
   const a=i*2*Math.PI/17,r=24.1+Math.sin(5*a)*1.3
   tmp.position.set(Math.cos(a)*r,-.47,Math.sin(a)*r)
   tmp.scale.set(1.17,1.68+.84*Math.cos(9*a),1.16)
   tmp.rotation.y=a*3;tmp.updateMatrix();basaltRing.setMatrixAt(i,tmp.matrix)
  }
  basaltRing.receiveShadow=true;scene.add(basaltRing)
  document.body.dataset.riftVista='basalt'
 }catch{ /* Retain the existing cliff geometry when offline. */ }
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
// Sculpted keratin, articulated pinions and ridged armour. Batch by surface.
// A single seamless, layered mineral grain shared by every guardian.
let scales,granite,halo,skinNormal
function mineral(){
 const cv=document.createElement('canvas');cv.width=cv.height=512
 const c=cv.getContext('2d')
 let seed=13
 for(let size=4;size<=512;size*=2){
  const layer=document.createElement('canvas');layer.width=layer.height=size
  const x=layer.getContext('2d'),img=x.createImageData(size,size)
  for(let j=0;j<img.data.length;j+=4){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   img.data[j]=img.data[j+1]=img.data[j+2]=80+175*seed/4294967295;img.data[j+3]=255
  }
  x.putImageData(img,0,0);c.globalAlpha=size===4?1:.34;c.drawImage(layer,0,0,512,512)
 }
 granite=new T.CanvasTexture(cv);granite.wrapS=granite.wrapT=T.RepeatWrapping;granite.anisotropy=4
 skinNormal=stone.normalMap.clone();skinNormal.repeat.set(1.26,1.26);skinNormal.needsUpdate=true
 const g=document.createElement('canvas');g.width=g.height=128
 const ctx=g.getContext('2d'),grad=ctx.createRadialGradient(64,64,1,64,64,64)
 for(const [r,a] of [[0,1],[.2,.52],[.55,.115],[1,0]])grad.addColorStop(r,'rgba(255,255,255,'+a+')')
 ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);halo=new T.CanvasTexture(g)
 textures.push(halo,granite,skinNormal)
 scales=geo(new T.IcosahedronGeometry(1,3))
 const pos=scales.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),f=.91+.065*Math.cos(8*y+3*x)*Math.sin(8*z-3*y+x)
  pos.setXYZ(i,x*f,y*f,z*f)
 }
 scales.computeVertexNormals()
}
const forged=new Map()
function forge(type,m,part){
 const key=type+part
 if(forged.has(key))return forged.get(key)
 const batches=new Map()
 function add(g,material,x,y,z,w,h,l,a=0,b=0,c=0){
  g=g.index?g.toNonIndexed():g.clone()
  g.scale(w,h,l);g.rotateX(a);g.rotateY(b);g.rotateZ(c);g.translate(x,y,z)
  if(!batches.has(material))batches.set(material,[])
  batches.get(material).push(g)
 }
 function fang(surface,points,radius,tip=.02){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  const g=new T.TubeGeometry(path,14,1,8,false),v=g.attributes.position
  for(let i=0;i<v.count;i++){
   const t=Math.floor(i/9)/14,q=path.getPointAt(t)
   const r=radius*((1-t)**.72+tip)*(1+.086*Math.sin(t*31))
   const f=new T.Vector3().fromBufferAttribute(v,i).sub(q).multiplyScalar(r).add(q)
   v.setXYZ(i,f.x,f.y,f.z)
  }
  g.computeVertexNormals();add(g,surface,0,0,0,1,1,1);g.dispose()
 }
 const high=['sovereign','storm','frost','prism'].includes(type)
 const bone=high?m.ivory:m.plate
 if(part==='torso'){
  // inset face and nose guard
  add(sphereGeo,m.plate,0,1.677,.28,.241,.20,.096)
  add(scales,bone,0,1.8,.332,.077,.21,.059,.28)
  for(let i=-3;i<=3;i++)add(coneGeo,m.ivory,.047*i,1.579+.002*i*i,.367-.005*i*i,.025,.082+(i%2)*.028,.023,Math.PI)
  for(const s of [-1,1]){
   add(sphereGeo,m.eye,s*.101,1.722,.363,.089,.023,.024,0,s*.19,s*.34)
   add(scales,bone,s*.144,1.802,.349,.164,.054,.079,0,s*.27,s*.4)
   fang(m.ivory,[[s*.127,1.46,.28],[s*.218,1.51,.356],[s*.234,1.65,.38]],.048)
   const r=type==='sovereign'?.86:high?.6:type==='ember'?.72:.43
   fang(bone,[[s*.216,1.84,.04],[s*r*.78,2.02,.07],[s*r,high?2.4:2.13,-.03],[s*r*.84,high?2.76:2.19,-.27]],.148)
   if(type==='reaver'||type==='ash')fang(m.ivory,[[s*.12,1.65,.17],[s*.23,1.64,.46],[s*.15,1.35,.61]],.072)
   for(let j=0;j<5;j++){
    const y=1.4-.137*j,x=.316-.03*j
    add(scales,m.plate,s*x,y,.218,.355-.03*j,.122,.162,.15,s*.38,s*.34)
    fang(j%2?m.glow:bone,[[s*.069,y-.135,.376],[s*x,y-.05,.351],[s*(x+.26),y+.1,.117]],j%2?.015:.042)
    if(high||type==='ember')add(scales,bone,s*(.52+.079*j),1.58-j*.054,-.102+j*.029,.136,.33-j*.02,.19,-.52,0,-s*(.24+.19*j))
   }
  }
  add(sphereGeo,m.glow,0,1.21,.372,.082,.138,.057)
 }else if(part==='greaves'){
  for(let j=0;j<3;j++){
   add(scales,m.plate,0,-.26-j*.129,.191,.235-j*.018,.145,.135,.21)
   add(scales,bone,0,-.258-j*.126,.278,.186-j*.02,.044,.067,.31)
   add(coneGeo,m.ivory,(j-1)*.133,-.595,.369,.065,.24,.058,1.89)
  }
  add(scales,m.glow,0,-.314,.308,.038,.078,.038)
 }else if(part==='claws'){
  for(let j=-2;j<=2;j++){
   const l=type==='reaver'?.74:.34
   fang(m.ivory,[[j*.064,-.76,.086],[j*.085,-.88,.234],[j*.104,-.88-l*.6,.3],[j*.082,-.9-l*.73,.204]],.048)
  }
 }else{
  const n=type==='prism'?7:5
  const prev=[]
  for(let j=0;j<=n;j++){
   const a=j/n,tip=[1.48+.62*Math.sin(a*3.2)-1.09*a*a,1.42-2.21*a,-.49-.36*Math.sin(a*3)]
   const edge=[.87+.12*Math.sin(a*3),1.25-1.09*a,-.45]
   if(type==='prism'||type==='frost'){
    add(scales,m.plate,edge[0]*.63,edge[1]*.7,-.13,.116,1.01-.055*j,.138,0,.1,-.28-.205*j)
    add(scales,m.glow,edge[0]*.63,edge[1]*.7,-.002,.027,.76-.05*j,.025,0,.1,-.28-.205*j)
   }else{
    const base=[0,.14,-.02],knee=[.58,.88,-.21]
    fang(bone,[base,knee,edge,tip],.084)
    fang(m.glow,[[.53,.84,-.14],[edge[0],edge[1],edge[2]+.04],tip],.019)
    if(j){
     const [p,q]=prev,mid=tip.map((v,i)=>.4*(v+q[i]))
     const g=new T.BufferGeometry()
     const verts=[knee,p,edge,p,q,mid,p,mid,edge,edge,mid,tip,base,knee,edge,base,edge,tip]
     g.setAttribute('position',new T.Float32BufferAttribute(verts.flat(),3));g.computeVertexNormals()
     g.setAttribute('uv',new T.Float32BufferAttribute(verts.flatMap(([x,y])=>[x*.64,y*.67]),2))
     add(g,m.hide,0,0,0,1,1,1);g.dispose()
    }
    prev.splice(0,2,edge,tip)
   }
  }
 }
 const result=[]
 for(const [material,parts] of batches){
  const merged=geo(mergeGeometries(parts))
  for(const g of parts)g.dispose()
  result.push([merged,material])
 }
 forged.set(key,result);return result
}
function equip(parent,type,m,part){
 for(const [g,material] of forge(type,m,part))mesh(g,material,0,0,0,1,1,1,parent,material!==m.glow&&material!==m.eye)
}
function dress(type,m,body,arms){
 equip(body,type,m,'torso')
 for(const arm of arms)equip(arm,type,m,'claws')
 const wings=[]
 if(['venom','storm','prism','frost','sovereign'].includes(type)){
  for(const side of [-1,1]){
   const wing=new T.Group(),r=type==='storm'?.65:type==='venom'?1.1:1
   wing.position.set(.28*side,1.35,-.21);wing.scale.set(side*r,r,r)
   body.add(wing);equip(wing,type,m,'wing');wings.push(wing)
  }
 }
 return wings
}
let sparkPool,flashLight,edgeLight
const sparks=[],tempSpark=new T.Object3D()
function setupFlare(){
 flashLight=new T.PointLight(0xff8e4f,0,10)
 edgeLight=new T.PointLight(0xff6033,0,13)
 sparkPool=new T.InstancedMesh(geo(new T.OctahedronGeometry(1)),mat(new T.MeshBasicMaterial({toneMapped:false})),touch?130:270)
 sparkPool.frustumCulled=false;sparkPool.count=0
 sparkPool.instanceMatrix.setUsage(T.DynamicDrawUsage)
 scene.add(sparkPool,edgeLight,flashLight)
}
function burst(event){
 const death=event.type==='death',ground=event.type==='enemy-impact'
 const red=!ground&&$('blood').checked
 const n=death?48:ground?16:red?29:14
 const d=RIFT_TYPES[state.enemies.find(o=>o.id===event.enemy)?.type||event.element]
 const y=ground?.08:(d?.scale||1)*1.24
 const tint=event.element==='lightning'?0x8deaff:ground?0xfe5930:0xffb546
 flashLight.position.set(event.x,y+.8,event.z+.6);flashLight.color.set(tint);flashLight.intensity=death?34:18
 for(let i=0;i<n;i++){
  const a=i*2.4,v=(death?6.2:4.5)*(.2+Math.random()),blood=red&&i%3!==0
  if(sparks.length>=sparkPool.instanceMatrix.count)sparks.shift()
  sparks.push({x:event.x,z:event.z,y,vx:Math.cos(a)*v,vz:Math.sin(a)*v,vy:Math.random()*5+1,life:blood?.78:.46+Math.random()*.37,blood,color:new T.Color(blood?(i%2?0xd01628:0x880822):i%4?tint:0xfff4cf)})
 }
}
function splash(dt){
 flashLight.intensity*=Math.exp(-dt*10)
 let n=0
 for(let i=sparks.length-1;i>=0;i--){
  const a=sparks[i];a.life-=dt
  if(a.life<=0||a.blood&&!$('blood').checked){sparks.splice(i,1);continue}
  a.vy-=19*dt;a.x+=a.vx*dt;a.z+=a.vz*dt;a.y+=a.vy*dt
  if(a.y<.03){a.y=.03;a.vx=a.vz=0;a.vy=0}
  const r=Math.min(.064,a.life*.31)*(a.blood?1.19:.62)
  tempSpark.position.set(a.x,a.y,a.z);tempSpark.scale.set(r,a.y<=.03?.012:r,r*(a.blood?1.55:3.4))
  if(a.y>.03)tempSpark.lookAt(a.x+a.vx,a.y+a.vy,a.z+a.vz)
  else tempSpark.rotation.set(0,i,0)
  tempSpark.updateMatrix();sparkPool.setMatrixAt(n,tempSpark.matrix);sparkPool.setColorAt(n++,a.color)
 }
 sparkPool.count=n;sparkPool.instanceMatrix.needsUpdate=true
 if(sparkPool.instanceColor)sparkPool.instanceColor.needsUpdate=true
}

function monsterMats(type){
 if(monsterMaterials[type])return monsterMaterials[type]
 const colors={ash:[0x605251,0x28262f],ember:[0x5f3b36,0x282028],frost:[0x516979,0x283a53],storm:[0x54536d,0x27283f],venom:[0x35624c,0x1e3632],reaver:[0x953744,0x321122],prism:[0x887251,0x382b42],sovereign:[0x664047,0x26202e]}
 const [a,b]=colors[type],accent=new T.Color(RIFT_TYPES[type].color)
 const skin={map:granite,normalMap:skinNormal,normalScale:new T.Vector2(1.6,1.6),roughnessMap:granite}
 const result={aura:mat(new T.SpriteMaterial({map:halo,color:accent,blending:T.AdditiveBlending,opacity:.75,transparent:true,depthWrite:false,toneMapped:false})),ivory:standard(type==='prism'?0xf9c256:0xbd997b,{...skin,roughness:.65,metalness:.22}),hide:standard(a,{...skin,normalMap:null,bumpMap:granite,bumpScale:.19,side:T.DoubleSide,emissive:accent,emissiveIntensity:.07}),body:standard(new T.Color(a).multiplyScalar(1.78),{...skin,roughness:.93}),plate:standard(new T.Color(b).multiplyScalar(2.32),{...skin,roughness:.74,metalness:.28}),glow:standard(accent,{emissive:accent,emissiveIntensity:2.1,roughness:.44}),eye:mat(new T.MeshBasicMaterial({color:accent,toneMapped:false}))}
 monsterMaterials[type]=result;return result
}
function createMonster(e){
 const type=e.type,d=RIFT_TYPES[type],m=monsterMats(type),root=new T.Group(),body=new T.Group()
 root.add(body);scene.add(root);root.scale.setScalar(d.scale)
 let wings=[],arms=[],legs=[]
 if(type!=='sovereign'||!dragon){
 const wide=type==='ember'||type==='sovereign'?1.15:1,thick=type==='frost'?.91:1
 mesh(scales,m.body,0,.87,0,.43*wide,.62,.31*thick,body)
 mesh(scales,m.plate,0,1.26,.03,.59*wide,.49,.31,body)
 mesh(scales,m.body,0,1.69,.015,.34,.33,.28,body)
 mesh(scales,m.plate,0,1.58,.17,.27,.17,.21,body)
 mesh(scales,m.glow,0,1.18,.299,.13,.17,.065,body,false)
 for(const side of [-1,1]){
  mesh(sphereGeo,m.eye,side*.127,1.74,.235,.065,.043,.061,body,false)
  const horn=mesh(coneGeo,m.plate,side*.23,1.99,-.035,.105,.53,.10,body);horn.rotation.z=-side*.49;horn.rotation.x=-.12
  const jaw=mesh(scales,m.body,side*.17,1.56,.20,.11,.16,.12,body)
  const shoulder=mesh(scales,m.plate,side*.55*wide,1.35,0,.32,.31,.33,body)
  const spike=mesh(coneGeo,m.plate,side*.7*wide,1.68,-.08,.13,.50,.13,body);spike.rotation.z=-side*.44
  const stripe=mesh(boxGeo,m.glow,side*.31*wide,1.18,.275,.065,.29,.03,body,false);stripe.rotation.z=side*-.52
 }

 for(const side of [-1,1]){
  const arm=new T.Group();arm.position.set(side*.59*wide,1.25,0);body.add(arm);arms.push(arm)
  mesh(scales,m.body,side*.04,-.25,0,.22,.4,.24,arm)
  mesh(scales,m.plate,side*.065,-.54,.026,.26,.30,.28,arm)
  mesh(scales,m.glow,side*.08,-.62,.20,.066,.17,.07,arm,false)
  mesh(scales,m.body,side*.05,-.77,.04,.19,.22,.19,arm)
  const leg=new T.Group();leg.position.set(side*.27,.66,0);body.add(leg);legs.push(leg)
  mesh(scales,m.body,0,-.20,0,.2,.33,.21,leg)
  mesh(scales,m.plate,0,-.48,.04,.22,.27,.25,leg)
  mesh(scales,m.plate,0,-.58,.13,.25,.14,.32,leg)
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
 for(const leg of legs)equip(leg,type,m,'greaves')
 wings=dress(type,m,body,arms)
 const core=new T.Sprite(m.aura);core.scale.setScalar(.91);core.position.set(0,1.21,.482);body.add(core)
 for(const i of [-1,1]){const eye=new T.Sprite(m.aura);eye.position.set(i*.095,1.72,.409);eye.scale.set(.31,.19,1);body.add(eye)}
 packArmour(body,type+'body');arms.forEach((a,i)=>packArmour(a,type+'a'+i));legs.forEach(a=>packArmour(a,type+'leg'))
 }
 const beast=type==='sovereign'&&dragon?installDrake(body):null
 const bar=new T.Group();scene.add(bar);mesh(boxGeo,obsidian,0,0,0,1.28,.095,.015,bar,false)
 const hp=mesh(boxGeo,m.eye,-.02,0,.014,1.20,.052,.012,bar,false)
 const tele=new T.Group();scene.add(tele);const color=new T.Color(d.color)
 const fill=mesh(discGeo,mat(new T.MeshBasicMaterial({color:0xe84032,transparent:true,opacity:.14,side:T.DoubleSide,depthWrite:false})),0,.025,0,1,1,1,tele,false);fill.rotation.x=-Math.PI/2
 const border=mesh(ringGeo,mat(new T.MeshBasicMaterial({color,transparent:true,opacity:.94,side:T.DoubleSide,depthWrite:false})),0,.035,0,1,1,1,tele,false);border.rotation.x=-Math.PI/2
 const countdown=mesh(ringGeo,mat(new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.62,side:T.DoubleSide,depthWrite:false})),0,.045,0,1,1,1,tele,false);countdown.rotation.x=-Math.PI/2
 tele.visible=false
 return {root,body,beast,wings,arms,legs,bar,hp,tele,fill,border,countdown}
}
function removeMonster(a){if(a.beast)drakeStream.visible=fireSector.visible=false;scene.remove(a.root,a.bar,a.tele);for(const o of [a.fill,a.border,a.countdown]){o.material.dispose();const i=materials.indexOf(o.material);if(i>=0)materials.splice(i,1)}}
function resetWorld(){
 lensKick=0;locomotion=null
 clearScene()
 if(!compat){for(const a of actors.values())removeMonster(a);for(const f of fx)disposeFX(f)}actors.clear();fx=[];seen=0
}
function updateMonsters(t){
 const list=state.phase==='ready'?[preview]:state.enemies
 const active=new Set(list.map(e=>e.id))
 for(const [id,a] of actors)if(!active.has(id)){removeMonster(a);actors.delete(id)}
 for(const e of list){
  let a=actors.get(e.id);if(!a){a=createMonster(e);actors.set(e.id,a)}
  const d=RIFT_TYPES[e.type];a.root.position.set(e.x,0,e.z);a.root.rotation.y=e.yaw;a.root.visible=(!intro||intro.e===e)&&(e.alive||e.death<.8)
  const h=e.alive?1:Math.max(.02,1-e.death*.92),phase=t*(e.type==='ash'?7.3:4.7),wind=e.target?1-e.wind/d.wind:0
  a.root.scale.setScalar(d.scale*h);a.body.position.y=(e.alive?Math.sin(phase)*.035*e.move:0)-wind*.16
  a.body.rotation.z=Math.sin(phase)*.044*e.move
  a.body.position.y+=Math.sin(t*2.9+e.id)*.019
  a.wings.forEach((w,j)=>{w.rotation.y=(j?1:-1)*(.25+Math.sin(t*2.42)*.22+wind*.45);w.rotation.z=(j?1:-1)*Math.sin(t*2.42)*.108})
  a.body.rotation.x=(e.type==='ash'?.15:e.type==='reaver'?.09:0)-e.hit*1.31+wind*-.16+(e.attackFlash||0)*1.8+(e.alive?0:.22*e.death)
  for(let i=0;i<a.arms.length;i++){const sign=i?1:-1;a.arms[i].rotation.set(sign*Math.sin(phase)*.45*e.move-wind*1.65+(e.attackFlash||0)*4.0,sign*(e.attackFlash||0)*1.9,sign*(.19+.14*wind+.07*Math.sin(t*2.5)));a.legs[i].rotation.x=-sign*Math.sin(phase)*.32*e.move+wind*.11}
  a.bar.visible=e.alive&&!intro&&state.phase!=='ready';a.bar.position.set(e.x,d.scale*2.78+.13,e.z);a.bar.quaternion.copy(camera.quaternion)
  if(a.beast)dragonMotion(a,e,t,wind)
  a.hp.scale.x=1.2*e.hp/e.maxHp;a.hp.position.x=-.6+.6*e.hp/e.maxHp
  a.tele.visible=!!e.target&&e.alive
  if(e.target){
   const radius=radiusFor(e,state.level),progress=e.wind/d.wind;a.tele.position.set(e.target.x,0,e.target.z);a.tele.scale.set(radius,1,radius)
   a.countdown.scale.setScalar(.2+.79*progress);const last=e.wind<=.22
   a.fill.material.color.setHex(last?0xf89b39:0xbb322e)
   a.countdown.material.color.setHex(last?0x8effff:0xffffff)
   a.countdown.material.opacity=last?1:.78
   a.fill.material.opacity=last?.40:.09+.18*(1-progress)
  }
 }
}
function basic(color,opacity=.8){return new T.MeshBasicMaterial({color,transparent:true,opacity,side:T.DoubleSide,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending})}
let lensKick=0
// Delta yaw uses the same +Z convention as swordImpact. Taper both ends.
function bladeArc(e){
 const root=new T.Group(),own=[],heavy=e.combo===3,sign=e.combo===2?-1:1
 root.position.set(e.x,1.08,e.z);root.rotation.y=e.yaw;scene.add(root)
 const angle=Math.acos(-.16)
 for(const [width,radius,tint,gain] of [[.58,.99,heavy?0xff691f:0xff923f,.34],[.075,1,0xfff6dc,1],[.032,.856,0xffbf76,.72]]){
  const points=[],indices=[]
  for(let i=0;i<=48;i++){
   const u=i/48,a=sign*(2*u-1)*angle,k=Math.sin(Math.PI*u)**.62
   for(const inner of [0,1]){
    const r=radius*e.radius-inner*k*width
    points.push(Math.sin(a)*r,(.5-u)*(heavy?1.44:.85)+inner*.045*k,Math.cos(a)*r)
   }
   const j=2*i
   if(i)indices.push(j-2,j-1,j,j,j-1,j+1)
  }
  const g=new T.BufferGeometry(),m=basic(tint)
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(indices)
  m.userData.gain=gain;root.add(new T.Mesh(g,m));own.push(g,m)
 }
 return {root,own,life:heavy?.38:.29,age:0,kind:'blade'}
}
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
 f.kind='fire';f.flight=flight;f.tail=tail;f.shell=shell;f.offset={y:event.from.y||0,x:event.from.x-event.x,z:event.from.z-event.z};return f
}
function effectBolt(event,color=0x9deeff){
 const g=new T.Group(),lines=[]
 for(let j=1;j<event.chain.length;j++){
  const a=event.chain[j-1],b=event.chain[j],points=[]
  for(let k=0;k<=8;k++){const t=k/8,jitter=k===0||k===8?0:Math.sin(k*14.7+j*3)*.27;points.push(new T.Vector3(a.x+(b.x-a.x)*t+jitter,.95+(a.y||0)*(1-t)+Math.sin(t*Math.PI)*.7+jitter,a.z+(b.z-a.z)*t-jitter))}
  const curve=new T.CatmullRomCurve3(points)
  for(let i=0;i<2;i++){
   const geom=new T.TubeGeometry(curve,25,i?.087:.024,5,false),m=basic(i?color:0xf5ffff)
   m.userData.gain=i?.17:1;g.add(new T.Mesh(geom,m));lines.push(geom,m)
  }
  const flash=new T.Sprite(new T.SpriteMaterial({map:halo,transparent:true,color,depthWrite:false,blending:T.AdditiveBlending}));flash.scale.setScalar(3.2);flash.position.set(b.x,1.2,b.z);g.add(flash);lines.push(flash.material)
  const core=new T.Mesh(sphereGeo,basic(color,.7));core.scale.setScalar(.21);core.position.set(b.x,1.05,b.z);g.add(core);lines.push(core.material)
 }
 scene.add(g);return {root:g,own:lines,life:.36,age:0,kind:'bolt'}
}
function disposeFX(f){scene.remove(f.root);for(const o of f.own)o.dispose()}
function updateFX(dt){
 for(const e of state.events)if(e.id>seen){
  seen=e.id;combatCue(e);let f=null
  if(['hit','death','enemy-impact'].includes(e.type))burst(e)
  if(e.type==='land'||e.type==='lift'){f=effectRing(e,0x89ecff,.6);burst({...e,type:'enemy-impact'})}
  if(e.type==='power'&&e.skill===3)f=effectBolt({chain:[{x:e.x+.4,z:e.z,y:11},{x:e.x,z:e.z}]},0xc1adff)
  if(e.type==='power'&&e.skill===2)f=effectRing(e,0x99eaff,.67)
  if(e.type==='fire'){f=effectFire(e);castTimer=.42;castKind='fire'}
  if(e.type==='lightning'){f=effectBolt(e,e.charged?0x68ffcb:0x9deeff);castTimer=.42;castKind='lightning'}
  if(['ward','guard','counter'].includes(e.type))f=effectRing(e,e.type==='guard'?0xffa982:0x66ffce,.67)
  if(e.type==='enemy-impact'){f=effectRing(e,new T.Color(RIFT_TYPES[e.element]?.color||'#ff663e'),.64)}
  if(e.type==='death'){f=effectRing({...e,radius:1.55},0xdeb779,.55)}
  if(e.type==='perfect')f=effectRing(e,0x8efff4,.56)
  if(e.type==='dodge'){f=effectRing({...e,radius:.75},0x9cbaff,.4)}
  if(e.type==='slash')f=bladeArc(e)
  if(e.type==='perfect'||e.type==='counter')lensKick=2.1
  if(e.type==='player-hit')lensKick=-1.25
  if(e.type==='wall-break'){f=effectRing(e,0xbfa28a,.72);burst(e)}
  if(e.type==='reward'){f=effectRing({x:state.player.x,z:state.player.z,radius:2.2},0x84ffd0,.85)}
  if(e.type==='player-hit')damageFlashUntil=performance.now()+185
  if(f){fx.push(f);if(fx.length>24)disposeFX(fx.shift())}
 }
 for(let i=fx.length-1;i>=0;i--){
  const f=fx[i];f.age+=dt;const p=f.age/f.life
  if(p>=1){disposeFX(f);fx.splice(i,1);continue}
  if(f.kind==='blade'){
   const a=Math.floor(48*clamp((p-.26)/.74,0,1)),b=Math.ceil(48*Math.min(1,.23+p*1.87))
   for(const o of f.root.children){
    o.geometry.setDrawRange(a*6,(b-a)*6)
    o.material.opacity=(1-p*p)*o.material.userData.gain
   }
  }else if(f.kind==='ring'||f.kind==='fire'){
   let burst=p
   if(f.kind==='fire'){
    const q=Math.min(1,p/.31);burst=Math.max(0,(p-.23)/.77);f.flight.visible=q<1
    f.flight.position.set(f.offset.x*(1-q),1.1+f.offset.y*(1-q)-Math.sin(q*Math.PI/2)*.67+Math.sin(q*Math.PI)*.45,f.offset.z*(1-q))
    f.flight.rotation.y=Math.atan2(-f.offset.x,-f.offset.z);f.tail.position.z=-.24;f.shell.rotation.y=p*22
   }
   f.ring.scale.setScalar(f.radius*(.08+.92*burst));f.ring.material.opacity=burst>0?(1-burst)*.8:0;const pos=f.particles.attributes.position
   for(let j=0;j<f.v.length;j++){const a=f.v[j];pos.setXYZ(j,a[0]*f.radius*burst,a[1]*Math.sin(burst*Math.PI)*.8,a[2]*f.radius*burst)}pos.needsUpdate=true}
  else f.root.traverse(o=>{if(o.material)o.material.opacity=(1-p)*.92*(o.material.userData.gain||1)})
 }
}
let bladeSocket=null,wallActors=new Map
async function loadBladeProps(){
 const [blade,ruin]=await Promise.allSettled([loader.loadAsync('/web-assets/rift-premiere-sword.glb'),loader.loadAsync('/web-assets/rift-premiere-wall.glb')])
 if(dead)return
 const socket=hero?.getObjectByName('rightHand')||hero
 if(socket){
  bladeSocket=new T.Group();bladeSocket.name='Rift sword grip';bladeSocket.position.set(0,-.058,.036);bladeSocket.rotation.x=Math.PI*.53
  if(socket===hero){bladeSocket.position.set(-.42,1.05,.1)}
  socket.add(bladeSocket)
  if(blade.status==='fulfilled'){bladeSocket.add(blade.value.scene);blade.value.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});document.body.dataset.sword='blender-glb'}
  else{mesh(boxGeo,standard(0xa2cedb,{metalness:.7,roughness:.25}),0,.47,0,.08,.95,.04,bladeSocket);mesh(boxGeo,metal,0,.06,0,.32,.08,.08,bladeSocket);document.body.dataset.sword='original-fallback'}
 }
 for(const w of RIFT_WALLS){
  const root=ruin.status==='fulfilled'?ruin.value.scene.clone(true):new T.Group()
  if(ruin.status!=='fulfilled')for(let j=0;j<8;j++)mesh(boxGeo,rock,(j%3-1)*.52,.22+Math.floor(j/3)*.44,0,.49,.4,.4,root)
  root.position.set(w.x,0,w.z);root.rotation.y=w.yaw;scene.add(root)
  const parts=[];root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(ruin.status==='fulfilled'&&o.material?.isMeshStandardMaterial){o.material=o.material.clone();o.material.map=darkStone.map;o.material.color.setRGB(.53,.47,.42);o.material.roughness=.91;o.material.needsUpdate=true}parts.push({o,base:o.position.clone(),rotation:o.quaternion.clone(),index:parts.length})}})
  wallActors.set(w.id,{root,parts})
 }
 document.body.dataset.wallAsset=ruin.status==='fulfilled'?'blender-glb':'original-fallback'
}
function paintBladeWalls(){
 for(const w of state.walls){const a=wallActors.get(w.id);if(!a)continue
  const t=w.brokenAt===null?-1:Math.max(0,state.time-w.brokenAt)
  a.root.visible=state.phase!=='ready'&&!intro&&(w.hp>0||t<2.2)
  for(const p of a.parts){
   p.o.position.copy(p.base);p.o.quaternion.copy(p.rotation)
   if(t>=0){const theta=p.index*2.399,dist=Math.min(t,.85)*(.68+p.index*.075),dy=Math.max(-p.base.y+.065,Math.sin(Math.min(1,t)*Math.PI)*(.45+p.index*.027)-(t*t*1.6));p.o.position.x+=Math.sin(theta)*dist;p.o.position.z+=Math.cos(theta)*dist;p.o.position.y+=dy;p.o.rotateX(Math.min(1.9,t*2.9)*(p.index%2?1:-1));p.o.rotateZ(Math.min(1.2,t*1.8)*Math.sin(theta))}
  }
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
 const sprintClip=asset.animations.find(x=>x.name==='sprint')
 if(sprintClip){sprint=mixer.clipAction(sprintClip);sprint.setEffectiveWeight(0).play()}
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
 if(!riftSoftware)renderer.setPixelRatio(Math.min(devicePixelRatio||1,4));
 const w=innerWidth,h=innerHeight;camera.aspect=w/h;camera.fov=w<h?55:47;camera.updateProjectionMatrix();renderer.setSize(w,h)
}
function updateHUD(){
 refreshSound()
 const p=state.player,level=state.level,remaining=state.enemies.filter(e=>e.alive).length
 $('waveTitle').textContent='LEVEL '+String(level).padStart(2,'0')
 $('waveSub').textContent=RIFT_LEVELS[level-1].title
 $('remaining').textContent=state.phase==='ready'?'8 levels · 24 monsters':remaining+' remaining'
 $('hp').textContent=Math.round(p.hp)+' / '+p.maxHp+' HP';$('hpBar').style.width=(p.hp/p.maxHp*100)+'%'
 $('power').textContent='POWER '+Math.round(p.power*100)+'% · '+state.kills+(contest?' DEFEATED':' KILLS');$('stamina').textContent='STAMINA '+Math.round(p.stamina)+'%';$('sprint').classList.toggle('live',p.sprinting);$('sprint').querySelector('i').style.height=(100-p.stamina)+'%';$('sprint').querySelector('small').textContent=Math.round(p.stamina)+'%';$('slash').querySelector('i').style.height=(Math.min(1,p.slash/.68)*100)+'%';$('slash').querySelector('small').textContent=p.slash>0?'COMBO '+p.slashCombo:'F';document.body.dataset.slashCombo=String(p.slashCombo);document.body.dataset.wallCount=String(state.walls.filter(w=>w.hp>0).length)
 if(contest)$('scoreHud').textContent=RIFT_CONTRACTS[state.contract].name+' · SCORE '+riftScore(state).toLocaleString('en-US');
 const ticks=$('waveTicks');if(!ticks.children.length)for(let i=0;i<RIFT_LEVELS.length;i++)ticks.append(document.createElement('i'));for(let i=0;i<RIFT_LEVELS.length;i++)ticks.children[i].className=i<state.cleared?'done':i===level-1?'now':''
 notice.textContent=state.notice;notice.classList.toggle('show',state.noticeTime>0&&['active','reward'].includes(state.phase))
 for(const [key,base] of [['fire',1.25],['lightning',3.3],['dodge',2.2],['shield',5]]){
  const b=$(key),v=p[key];b.querySelector('i').style.height=(v/base*100)+'%';b.querySelector('small').textContent=v>.02?v.toFixed(1)+'s':key==='fire'?'1 / Q':key==='lightning'?'2 / E':key==='shield'?'3 / R':'SPACE';b.setAttribute('aria-label',key+(v>.02?' recharging':' ready'))
 }
 $('shield').classList.toggle('live',p.ward>0)
 $('lightning').classList.toggle('live',p.surge>0)
 if(p.surge>0)$('lightning').querySelector('small').textContent='BOOST '+p.surge.toFixed(1)
 const danger=state.enemies.filter(e=>e.alive&&reachesPlayer(e,p)&&e.target&&Math.hypot(p.x-e.target.x,p.z-e.target.z)<=radiusFor(e,level)+.2).sort((a,b)=>a.wind-b.wind)[0]
 if(danger&&danger.wind<=.66&&p.dodge<=0)$('dodge').querySelector('small').textContent=danger.wind<=.22?'NOW':danger.wind.toFixed(1)+'s'
 document.body.dataset.perfect=String(p.perfect)
 const target=state.enemies.filter(e=>e.alive).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0]
 $('enemy').hidden=!target
 if(target){$('enemyName').textContent=RIFT_TYPES[target.type].name;$('enemyHealth').textContent='  '+Math.ceil(target.hp)+' / '+target.maxHp;$('enemyBar').style.width=target.hp/target.maxHp*100+'%'}
 document.body.dataset.phase=state.phase;document.body.dataset.level=String(level);document.body.dataset.hp=String(p.hp);document.body.dataset.kills=String(state.kills)
 reportFlight(p)
 if(state.duel&&['victory','defeat'].includes(state.phase)&&overlay.hidden){
  clearInput();show(state.phase==='victory'?'VEYR DEFEATED':'DUEL LOST','Try the duel again or start the full eight-level run.','FULL RUN',finishScore(),'BOSS DUEL')
 }
 if(state.phase==='defeat'&&overlay.hidden){clearInput();const summary=finishScore();show('RIFT DEFEAT','You cleared '+state.cleared+' of 8 levels and defeated '+state.kills+' monsters. Dodge the marked attack circles and use both elemental powers.','TRY AGAIN',summary||'Progress in this solo mode is session-only.')}
 if(state.phase==='victory'&&overlay.hidden){clearInput();const summary=finishScore();show('RIFT SEALED','You defeated all '+state.kills+' monsters across 8 levels. Spell power reached '+Math.round(p.power*100)+'%.','PLAY AGAIN',summary||'No ranked or online profile changes. Great work!','MISSION COMPLETE')}
}
const hunters=['ash','ember','frost','storm','venom','reaver','prism','sovereign']
const advice=['Tap Fly to rise above ground strikes. Tap Land to return.','Let the circle lock, then move out of the blast.','Dodge the ice strike to avoid being slowed.','Chain lightning through nearby enemies.','Thornwing slows you for two seconds. Shield the green ring.','Sidestep the charge after the target locks.','Perfect dodge, then cast lightning to shatter its guard.','Six attacks. Fly over the jaws. Dodge or shield to escape a grab.']
let intro=null,played=0,cut=true,preview
function clearScene(){
 flightPose=bank=flightClock=0;intro=null;played=0;cut=true;sparks.length=0;castTimer=0;damageFlashUntil=0
 if(sparkPool){sparkPool.count=0;flashLight.intensity=0}
 $('intro').hidden=true;document.body.classList.remove('cinematic')
}
function skip(){
 if(!intro)return
 intro=null;cut=true;clearInput()
 $('intro').hidden=true;document.body.classList.remove('cinematic')
}
$('skip').onclick=skip
function simulate(now,dt){
 if(state.phase==='ready')return
 if(intro){
  if(!paused&&!document.hidden)intro.elapsed+=Math.max(0,now-intro.last)
  intro.last=now
  if(intro.elapsed>2600)skip()
  return
 }
 if(paused)return
 if(played===state.level){syncInput();tickRift(state,input,dt)}
 if(played!==state.level&&state.phase==='active'){
  played=state.level
  const e=state.enemies.find(e=>e.type===hunters[played-1])
  intro={last:now,elapsed:0,e}
  clearInput();cut=true;state.noticeTime=0
  const d=RIFT_TYPES[e.type]
  $('introStep').textContent='RIFT   '+String(played).padStart(2,'0')+'   /   08     ·     '+RIFT_LEVELS[played-1].title
  $('introName').textContent=d.name;$('introTip').textContent=advice[played-1]
  $('intro').style.setProperty('--tint',d.color);$('intro').hidden=false
  document.body.classList.add('cinematic')
  combatCue({type:'arrival',x:state.player.x,element:e.type})
  updateHUD()
 }
}
let dragon,rig,wingRig,guide,downShadow,flightPose=0,bank=0,flightClock=0
let near=true
try{near=localStorage.getItem('rift.camera')!=='wide'}catch{}
function cameraLabel(){
 $('lens').textContent=near?'Close':'Wide'
 $('lens').setAttribute('aria-pressed',String(near))
}
$('lens').onclick=()=>{near=!near;cameraLabel();try{localStorage.setItem('rift.camera',near?'close':'wide')}catch{}}
cameraLabel()
function createRig(parent,source,height,depth,enemy=false){
 const obj=source.clone(true);parent.add(obj);obj.position.set(0,height,depth)
 const sides=[-1,1].map(sign=>{
  const side=sign>0?'R':'L'
  return {sign,joint:obj.getObjectByName('Hinge'+side),fan:obj.getObjectByName('Fan'+side)}
 })
 if(enemy){
  const replacements=new Map()
  obj.getObjectByName('Reactor').visible=false
  obj.traverse(o=>{if(!o.isMesh)return
   const old=o.material
   if(!replacements.has(old)){
    const m=mat(old.clone())
    m.color.set(old.name==='Flux'?0xff6432:old.name==='Gilt'?0x913822:old.name==='Patina'?0x641e15:0x1b3447)
    if(old.name==='Flux')m.emissive.set(0xff4e0a)
    m.metalness=.18;m.roughness=.62;replacements.set(old,m)
   }
   o.material=replacements.get(old)
  })
 }
 return {obj,sides}
}
function unfurl(rig,t,k,intensity,roll,enemy=false){
 if(!rig)return
 const sweep=Math.sin(t)
 for(const {sign,joint,fan} of rig.sides){
  const d=enemy?.31:.245,span=d+(1-d)*k
  joint.scale.setScalar(span)
  joint.rotation.set(-.12*intensity,sign*((1-k)*1.1+k*.09),sign*(-1.12*(1-k)-.19*k+intensity*.37*sweep)+roll*.22,'YZX')
  fan.rotation.set(.08*intensity,sign*(.42*(1-k)+.13*intensity*Math.sin(t-.66)),sign*(-.17*(1-k)+intensity*.205*Math.sin(t-.63)),'YZX')
 }
}
function scaleRelief(){
 const cv=document.createElement('canvas');cv.width=cv.height=512
 const c=cv.getContext('2d');c.fillStyle='#292929';c.fillRect(0,0,512,512)
 let seed=1994;const rand=()=>((seed=1664525*seed+1013904223>>>0)/4294967296)
 for(let j=-1;j<=32;j++)for(let i=-1;i<=24;i++){
  const x=(i+.5*(j%2))*512/24,y=j*16,w=11+rand(),h=13+rand()*4
  const g=c.createLinearGradient(x,y-8,x+4,y+h)
  g.addColorStop(0,'#303030');g.addColorStop(.47,'#888');g.addColorStop(.9,'#ccc');g.addColorStop(1,'#171717')
  c.fillStyle=g;c.beginPath();c.moveTo(x-w,y);c.quadraticCurveTo(x,y-18,x+w,y)
  c.lineTo(x+w*.67,y+h*.65);c.lineTo(x,y+h);c.lineTo(x-w*.74,y+h*.66);c.fill()
 }
 const img=c.getImageData(0,0,512,512)
 for(let i=0;i<img.data.length;i+=4){const n=rand()*40-20;for(let a=0;a<3;a++)img.data[i+a]+=n}
 c.putImageData(img,0,0)
 const tex=new T.CanvasTexture(cv);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;textures.push(tex);return tex
}
const orbMat=(color,opacity)=>mat(new T.SpriteMaterial({color,opacity,map:halo,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending}))
function flare(parent,material,x,y,z,size){
 const o=new T.Sprite(material);o.position.set(x,y,z);o.scale.setScalar(size);parent.add(o);return o
}
async function flightModels(){
 const files=await Promise.allSettled([loader.loadAsync('/web-assets/rift-pinions.glb'),loader.loadAsync('/web-assets/rift-drake.glb')])
 for(const f of files)if(f.status==='fulfilled')f.value.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}})
 if(files[0].status==='fulfilled'){
  wingRig=files[0].value.scene
  rig=createRig(hero,wingRig,1.4,-.18)
  rig.obj.scale.setScalar(.81)
  flare(rig.obj,orbMat(0x5ae8ff,.88),0,-.047,-.196,.48)
  document.body.dataset.wings='blender'
 }
 if(files[1].status==='fulfilled'){
  dragon=files[1].value.scene
  const blueKey=new T.DirectionalLight(0x468dff,3.8)
  blueKey.position.set(-7,6,4)
  scene.add(blueKey)
  dragon.userData.key=blueKey
  const tex=scaleRelief()
  dragon.traverse(o=>{if(o.isMesh){
   const m=o.material
   if(/Scales|Spine|Charcoal|Mane/.test(m.name)){
    m.color.set(({BlueMane:0x193c67,IceMane:0x33618c,NightScales:0x174271,BrowScales:0x276096,Spine:0x132c50,Charcoal:0x0d1323})[m.name]||0x164072)
    m.bumpMap=tex;m.bumpScale=m.name.includes('Mane')?.018:.058
    m.roughnessMap=tex;m.roughness=.91
   }
  }})
  const skull=dragon.getObjectByName('DrakeHead'),iris=orbMat(0xff3d06,.98)
  for(const side of [-1,1])flare(skull,iris,side*.391,.056,.431,.391)
  flare(skull,orbMat(0xff3406,.64),0,-.331,.652,.79)
  document.body.dataset.drake='blender'
 }
 guide=mesh(ringGeo,mat(basic(0x74eaff,.67)),0,.044,0,1,1,1,scene,false);guide.rotation.x=-Math.PI/2
 downShadow=mesh(geo(new T.PlaneGeometry(1,1)),mat(new T.MeshBasicMaterial({map:halo,transparent:true,color:0x000000,depthWrite:false,opacity:.96})),0,.035,0,1,1,1,scene,false)
 downShadow.rotation.x=-Math.PI/2
}
function airbornePose(p,dt){
 const flying=p.altitude>0,delta=paused?0:dt
 if(dragon&&state.phase!=='ready'&&state.level!==8)dragon.userData.key.intensity=0
 flightClock+=delta*(p.flying?6.7:2.3)
 const d=clamp(p.altitude/2.4,0,1)
 flightPose+=((p.flying?1:d)-flightPose)*(1-Math.exp(-delta*11))
 bank+=(-clamp(p.vx*.038,-.33,.33)*d-bank)*(1-Math.exp(-delta*6))
 const k=flightPose
 if(!hero)return
 hero.position.y=p.altitude
 hero.rotation.order='YXZ';hero.rotation.x=k*(.09+.42*clamp(Math.hypot(p.vx,p.vz)/8,0,1))
 hero.rotation.z+=bank
 if(k>.004){
  for(const [name,x,y,z] of [['rightLeg',.38,.1,-.15],['leftLeg',.09,-.1,.14],['rightShin',.47,0,0],['leftShin',.82,0,0],['head',-.22,0,0]]){
   const joint=hero.getObjectByName(name)
   if(joint)joint.quaternion.slerp(castQ.setFromEuler(castEuler.set(x,y,z)),k*.89)
  }
  if(!castTimer&&!p.ward&&!p.slash){
   castBones[0]?.quaternion.slerp(castQ.setFromEuler(castEuler.set(-.39,.3,-.91)),k)
   castBones[2]?.quaternion.slerp(castQ.setFromEuler(castEuler.set(-.54,-.16,1.05)),k)
  }
 }
 unfurl(rig,flightClock,k,k*(.6+Math.abs(p.vy)*.04),bank)
 guide.visible=downShadow.visible=flying&&!intro
 guide.position.set(p.x,.054,p.z);guide.scale.setScalar(.74+.08*Math.sin(flightClock))
 downShadow.position.set(p.x,.026,p.z);downShadow.scale.set(2.3+k*2.2,2.3,1)
}
let bossWing,drakeStream,fireSector
function installDrake(body){
 body.clear();body.add(dragon)
 const neck=dragon.getObjectByName('DrakeHead'),jaw=dragon.getObjectByName('DrakeJaw'),tail=dragon.getObjectByName('DrakeTail')
 if(!bossWing&&wingRig)bossWing=createRig(dragon,wingRig,1.55,-.12,true)
 if(!drakeStream){
  const cloud=new T.Group(),hot=orbMat(0xff6c17,.79),red=orbMat(0xff2909,.79)
  for(let j=0;j<37;j++)flare(cloud,j%3?hot:red,0,0,0,1)
  scene.add(cloud);cloud.visible=false;drakeStream=cloud
  const arc=Math.acos(.94)
  fireSector=new T.Group()
  for(const r of [.32,10.91]){
   const fan=new T.Mesh(geo(new T.RingGeometry(r,11,32,1,Math.PI/2-arc,2*arc)),mat(basic(0xff5e21)))
   fan.rotation.x=Math.PI/2;fireSector.add(fan)
  }
  scene.add(fireSector);fireSector.visible=false
 }
 return {neck,jaw,tail,feet:['ForeL','HindR','ForeR','HindL'].map(n=>dragon.getObjectByName(n))}
}
const mouth=new T.Vector3(),aimPoint=new T.Vector3()
function dragonMotion(a,e,t,wind){
 const {neck,jaw,tail,feet}=a.beast
 dragon.userData.key.intensity=state.phase==='ready'?4.7:2.9
 const menu=state.phase==='ready',pose=menu||intro,air=(e.lift||0)/3.5
 const blast=e.skill===2&&e.target,breathing=e.skill===4&&(e.target||e.attackFlash>0)
 const clampJaw=e.skill===5&&state.player.caught>0
 a.root.position.y=e.lift||0
 a.body.rotation.x=(e.alive?0:e.death*1.34)+.025*Math.sin(3*t)-e.hit*.61
 a.body.position.y=.024*Math.sin(2.6*t)-wind*.11
 a.body.rotation.z=.014*Math.sin(t*2.7)
 neck.rotation.set((pose?.042:.22)+.061*Math.sin(2.66*t)-wind*.17-(state.player.altitude>1.7&&!pose?.42:0)+(clampJaw?.55:0),.081*Math.sin(t*1.79),.028*Math.cos(t*2.4))
 jaw.rotation.x=clampJaw?.09:pose?.37+.126*Math.sin(t*2.6):.12+.27*wind+(breathing?.29:.04)+(e.attackFlash||0)*.58
 tail.rotation.y=.41*Math.sin(t*1.88)
 feet.forEach((o,i)=>o.rotation.x=(i>1?1:-1)*.4*e.move*Math.sin(t*6)+air*.56)
 unfurl(bossWing,t*(air>.03?8:3.2),pose?.38:Math.max(.36,Math.min(1,air+.44),blast?1:0),blast?.95:air+.16,0,true)
 a.bar.position.y+=a.root.position.y+.44
 fireSector.visible=!!(a.root.visible&&!pose&&e.alive&&e.target&&e.skill===4)
 if(fireSector.visible){
  fireSector.position.set(e.x,.056,e.z);fireSector.rotation.y=e.heading
  fireSector.children[0].material.opacity=.12+.31*wind+.045*Math.sin(14*t)
  fireSector.children[1].material.opacity=.77
 }
 const stream=drakeStream
 stream.visible=!!(a.root.visible&&!pose&&e.alive&&((breathing&&(wind>.38||e.attackFlash>0))||(e.target&&e.skill===0&&wind>.39)))
 if(stream.visible){
  const dest=e.target||e.breath
  neck.localToWorld(mouth.set(0,-.32,1.02))
  aimPoint.set(dest.x,.65+(dest.y||0),dest.z)
  stream.children.forEach((o,i)=>{
   const f=breathing?((t*1.8+i/37)%1)*Math.min(1,e.target?(wind-.38)*2.7:1):clamp((wind-.39)*1.64-i*.005,0,1)
   const r=breathing?f*.78:.165
   o.position.lerpVectors(mouth,aimPoint,f)
   o.position.x+=r*Math.sin(i*9+t*9);o.position.z+=r*Math.cos(i*5+t*11)
   o.position.y+=r*Math.sin(i*7+t*6)+(breathing?0:Math.sin(f*Math.PI)*1.21)
   o.scale.setScalar(breathing?.78+1.72*f:1.04-i*.017)
  })
 }
}
// Clear the central sight line during combat on short displays.
const battleHud=document.createElement('style')
battleHud.textContent=`
@media(min-aspect-ratio: 5/4){
 body[data-phase="active"] .notice{top:max(65px,13%);left:max(12px,env(safe-area-inset-left));transform:none;max-width:26vw;text-align:left;padding:5px 8px;background:#0a101bcc;border-left:2px solid #f5b765}
 body[data-phase="active"] .wave{padding:4px 10px;background:#0d1421a6}
 body[data-phase="active"] .wave :is(#waveSub,#remaining){display:none}
 body[data-phase="active"] .wave strong{font-size:13px}
}`
document.head.append(battleHud)
function reportFlight(p){
 const b=$('fly'),air=p.altitude>0
 const label=p.flying?'LAND':air?'LANDING':'FLY'
 b.querySelector('b').textContent=label;b.setAttribute('aria-label',label)
 b.classList.toggle('live',air);b.setAttribute('aria-pressed',String(air))
 b.querySelector('small').textContent=air?p.altitude.toFixed(1)+' m':p.stamina<25?'25 STA':p.landLock>0?'WAIT':'V'
 b.querySelector('i').style.height=(100-p.stamina)+'%'
 document.body.dataset.altitude=p.altitude.toFixed(2)
 const boss=state.enemies.find(e=>e.alive&&e.type==='sovereign')
 document.body.dataset.attack=boss?.target?powers[boss.skill]:''
 if(boss?.target&&!intro&&state.phase==='active'){
  notice.textContent=powers[boss.skill]+'  ·  '+boss.wind.toFixed(1)+'s';notice.classList.add('show')
 }
 if(state.duel){$('waveTitle').textContent='BOSS DUEL';$('remaining').textContent='Practice';$('scoreHud').textContent='VEYR  /  PHASE '+(boss?.stance||3)}
}


function direct(t,dt,p){
 const portrait=camera.aspect<1,menu=state.phase==='ready',e=menu?preview:intro?.e
 lensKick*=Math.exp(-11*dt)
 const fov=(portrait?55:47)+(e?0:lensKick)
 if(Math.abs(camera.fov-fov)>.008){camera.fov=fov;camera.updateProjectionMatrix()}
 if(hero)hero.visible=!e
 if(e){
  const d=RIFT_TYPES[e.type],r=d.scale,progress=menu?.5+.43*Math.sin(t*.45):intro.elapsed/2600
  const closeup=e.type==='sovereign'&&dragon
  const angle=closeup?-.88+.17*progress:menu?.10+.31*Math.sin(t*.28):-.46+.54*progress
  const distance=r*(menu?3.77:4.56-.95*progress)*(portrait?1.37:1)
  const y=r*(menu?1.39:.92+progress*.45)
  targetCam.set(e.x+distance*Math.sin(angle),y,e.z+distance*Math.cos(angle))
  targetLook.set(e.x,r*(portrait?(menu?.19:.96):1.38),e.z)
  if(closeup){
   const range=r*(portrait?4.96:3.1-.29*progress)
   targetCam.set(e.x+range*Math.sin(angle),r*2.07,e.z+.72*r+range*Math.cos(angle))
   targetLook.set(e.x,r*(portrait?(menu?.64:1.41):1.7),e.z+.79*r)
  }
  edgeLight.color.set(d.color);edgeLight.position.set(e.x-1.86*r,2.35*r,e.z-.78*r);edgeLight.intensity=(closeup?68:32)*r*r
  camera.position.copy(targetCam);look.copy(targetLook);camera.lookAt(look)
  camera.setViewOffset(innerWidth,innerHeight,portrait?0:-innerWidth*(menu?.214:.137),0,innerWidth,innerHeight)
  cut=true
 }else{
  if(camera.view?.enabled)camera.clearViewOffset()
  let closest=Infinity,focus
  for(const a of state.enemies)if(a.alive){
   const dist=Math.hypot(a.x-p.x,a.z-p.z)
   if(dist<closest){closest=dist;focus=a}
  }
  // Keep north fixed for joystick control. Rise over a pursuing enemy
  // instead of swinging the controls 180 degrees during a crossover.
  const dx=focus?clamp(focus.x-p.x,-10,10):0,dz=focus?clamp(focus.z-p.z,-10,10):0
  const boss=focus?.type==='sovereign'?1:0
  const pull=focus?clamp((closest-3)/8,0,1):0
  const rear=T.MathUtils.smoothstep(dz,-1.5,5.5)
  const cross=boss*T.MathUtils.smoothstep(dz,-.5,2.65)*(1-T.MathUtils.smoothstep(Math.abs(dx),1,4))
  const side=(portrait?.46:1)*(flightPose*1.96+boss*1.85*(1-pull))+6.6*cross
  const wide=near?0:1
  const spread=portrait?Math.max(0,Math.abs(dx)/Math.max(.36,camera.aspect)-6)*.84:Math.max(0,Math.abs(dx)/camera.aspect-4)
  let h=(portrait?5.8:3.55)+pull*2.15+wide*3.4+rear*(2.4+boss*2)+spread*.4+boss*1.27+cross*5.8
  const distance=(portrait?8.5:5.16)+pull*1.78+flightPose*1.25+wide*3.15+spread+rear*1.85+boss*1.48+pull*.95-cross*3.8
  const cx=p.x+dx*.36+side,cz=p.z+dz*.36+distance
  // Look over nearby pillars when they come between the camera and hero.
  for(const o of RIFT_PILLARS){
   const u=clamp(((o.x-p.x)*(cx-p.x)+(o.z-p.z)*(cz-p.z))/Math.max(1,(cx-p.x)**2+(cz-p.z)**2),0,1)
   const d=Math.hypot(o.x-p.x-u*(cx-p.x),o.z-p.z-u*(cz-p.z))
   const lift=(1-T.MathUtils.smoothstep(d,.72,1.56))*clamp((2.66-1.26)/Math.max(.18,u)+1.26-h,0,4)
   h+=lift
  }
  targetCam.set(cx,h+p.altitude*1.45,cz)
  targetLook.set(p.x+dx*.46+side*.24,1.04+boss*.71+p.altitude*.68+(focus?.lift||0)*.22,p.z+dz*.39-.18-flightPose*.52)
  camera.position.lerp(targetCam,cut?1:1-Math.exp(-dt*8));look.lerp(targetLook,cut?1:1-Math.exp(-dt*7));camera.lookAt(look);cut=false
  edgeLight.position.set(p.x-1,p.altitude+3,p.z-2);edgeLight.color.set(p.surge>0?0x80fff2:0xffa168);edgeLight.intensity=p.surge>0?14:8
 }
}
// Per-orientation positions are normalised to the visible area.
const controls=['joy','slash','fire','lightning','shield','dodge','sprint','fly']
const hudKey=()=>'rift.hud.blade.1.'+(innerWidth>=innerHeight?'wide':'tall')
let editing=false,layout={},chosen='fire',grab
function defaultHUD(){
 const wide=innerWidth>=innerHeight,unit=wide?Math.max(48,Math.min(innerWidth*.108,innerHeight*.17,82)):Math.max(44,Math.min(86,innerWidth*.20,innerHeight*.18)*.92)
 return Object.fromEntries(controls.map((k,i)=>[k,{
  x:k==='fly'?(wide?1-(3.5*unit+26)/innerWidth:.83):i===0?(wide?.127:.18):1-((2.5-(i-1)%3)*unit+10+5*(2-(i-1)%3))/innerWidth,
  y:k==='fly'?(wide?.76:.51):i===0?(wide?.65:.79):wide?.68+Math.floor((i-1)/3)*.17:.65+Math.floor((i-1)/3)*.12,
  size:i===0?100:92,alpha:95
 }]))
}
function place(){
 const wide=innerWidth>=innerHeight
 for(const k of controls){
  const o=$(k),v=layout[k];if(!v){o.removeAttribute('style');continue}
  const base=k==='joy'?Math.min(114,innerHeight*.27,innerWidth*.26):Math.min(86,innerWidth*(wide?.108:.20),innerHeight*.18)
  const w=Math.max(44,base*v.size/100),h=k==='joy'?w:Math.max(44,w*.85)
  const x=clamp(v.x*innerWidth,w/2+7,innerWidth-w/2-7),y=clamp(v.y*innerHeight,h/2+6,innerHeight-h/2-6)
  o.style.cssText='position:fixed;display:block;min-width:0;box-sizing:border-box;padding:2px;left:'+(x-w/2)+'px;top:'+(y-h/2)+'px;width:'+w+'px;height:'+h+'px;opacity:'+v.alpha/100+';--label:'+clamp(w*.123,7,11)+'px'
 }
 document.body.classList.toggle('customized',!!layout.joy)
}
function restoreHUD(){
 layout={}
 try{const data=JSON.parse(localStorage.getItem(hudKey()));if(data&&!data.fly)data.fly=defaultHUD().fly;if(controls.every(k=>['size','alpha','x','y'].every(f=>Number.isFinite(data?.[k]?.[f]))))layout=data}catch{}
 place()
}
function selectHUD(k){
 chosen=k
 controls.forEach(id=>$(id).classList.toggle('chosen',id===k))
 $('focusHUD').textContent=k==='joy'?'MOVE':k.toUpperCase()
 for(const key of ['size','alpha'])$(key).value=layout[k][key]
}
for(const f of ['size','alpha'])$(f).oninput=()=>{layout[chosen][f]=+$(f).value;place()}
function editHud(open){
 editing=open;grab=null;clearInput();document.body.classList.toggle('editing',open);$('editor').hidden=!open
 if(open){if(!layout.joy)layout=defaultHUD();place();selectHUD(chosen)}
}
$('editHud').onclick=()=>editHud(true)
$('resetHUD').onclick=()=>{layout={};try{localStorage.removeItem(hudKey())}catch{}place();editHud(false)}
$('saveHUD').onclick=()=>{
 const rects=controls.map(id=>$(id).getBoundingClientRect())
 if(rects.some((r,i)=>rects.slice(i+1).some(q=>q.left<r.right-2&&q.right>r.left+2&&q.top<r.bottom-2&&q.bottom>r.top+2))){$('focusHUD').textContent='Separate buttons';return}
 try{localStorage.setItem(hudKey(),JSON.stringify(layout))}catch{}
 editHud(false)
}
document.addEventListener('pointerdown',event=>{
 if(!editing)return
 const id=event.target.closest('.ability,#joy')?.id;if(!id)return
 event.preventDefault();event.stopPropagation()
 const el=$(id),b=el.getBoundingClientRect()
 selectHUD(id);grab={id,p:event.pointerId,x:event.clientX-b.x-b.width/2,y:event.clientY-b.y-b.height/2}
 el.setPointerCapture(event.pointerId)
},true)
document.addEventListener('pointermove',e=>{
 if(!editing||grab?.p!==e.pointerId)return
 const v=layout[grab.id];v.x=clamp((e.clientX-grab.x)/innerWidth,0,1);v.y=clamp((e.clientY-grab.y)/innerHeight,.22,1);place()
})
for(const ev of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(ev,e=>{if(e.pointerId===grab?.p)grab=null})
addEventListener('resize',()=>{clearInput();if(editing)editHud(false);restoreHUD()})
restoreHUD()

const targetCam=new T.Vector3(),targetLook=new T.Vector3(),look=new T.Vector3()
let fpsCount=0,fpsTime=0
let sprint,locomotion
function animateTravel(p,dt){
 const f=locomotion??={x:p.x,z:p.z,speed:0,cycle:0,lean:0,yaw:hero.rotation.y}
 const moving=state.phase==='active'&&!p.altitude&&p.moving>.04&&!(p.caught>0)
 const distance=Math.hypot(p.x-f.x,p.z-f.z)
 f.x=p.x;f.z=p.z
 const speed=moving&&dt>0?Math.min(distance/dt,9.5):0
 f.speed=T.MathUtils.damp(f.speed,speed,speed>f.speed?15:19,dt)
 const weight=T.MathUtils.smoothstep(f.speed,.05,2.4)*(1-flightPose)
 const run=sprint?T.MathUtils.smoothstep(f.speed,3.6,8.6):0
 // The two authored clips reach heel strike at 25% and 75% of each cycle.
 const rate=Math.min(2.17,.78+f.speed*.15)*Math.min(1,f.speed/.86)
 const phase=f.cycle
 f.cycle=(phase+dt*rate)%1
 if(moving&&weight>.15&&Math.floor(phase*2+.5)!==Math.floor((phase+dt*rate)*2+.5))combatCue({type:'step',x:p.x})
 idle.setEffectiveWeight(1-weight)
 for(const action of [walk,sprint])if(action){
  action.setEffectiveWeight(weight*(action===walk?1-run:run))
  action.timeScale=0
  action.time=f.cycle*action.getClip().duration
 }
 mixer.update(dt)
 const turn=hero.rotation.y-f.yaw;f.yaw=hero.rotation.y
 const lean=clamp(Math.atan2(Math.sin(turn),Math.cos(turn))/Math.max(.001,dt),-4,4)*.045
 f.lean=T.MathUtils.damp(f.lean,lean,10,dt)
 if(!p.slash&&!p.ward&&!castTimer&&!p.altitude){
  const swing=Math.sin(f.cycle*2*Math.PI)*weight
  hero.rotation.z-=f.lean*weight
  if(castBones[4]){castBones[4].rotation.y-=swing*.095;castBones[4].rotation.x+=weight*run*.1}
  if(castBones[2])castBones[2].rotation.x+=swing*(.18+.23*run)
  if(castBones[0])castBones[0].rotation.x-=swing*(.11+.13*run)
 }
}
function render(now){
 if(dead)return
 const dt=last?Math.min(.045,(now-last)/1000):1/60;last=now
 if(ready&&!document.hidden){simulate(now,dt);if(!paused&&!intro){updateFX(dt);splash(dt)}}
 const p=state.player,t=now*.001
 if(hero){hero.rotation.z=0;hero.position.set(p.x,0,p.z);const yaw=p.slash>0?p.slashYaw:castTimer>0&&Number.isFinite(p.castYaw)?p.castYaw:p.yaw,delta=Math.atan2(Math.sin(yaw-hero.rotation.y),Math.cos(yaw-hero.rotation.y));hero.rotation.y+=delta*(1-Math.exp(-dt*14));hero.scale.setScalar(state.phase==='defeat'?.9:1)}
 if(mixer)animateTravel(p,paused||intro?0:dt)
 castTimer=Math.max(0,castTimer-dt)
 if(hero&&p.slash>0){
  const duration=[.46,.49,.68][p.slashCombo-1]||.49,progress=1-clamp(p.slash/duration,0,1),pose=Math.sin(Math.PI*progress)**.7
  const swing=p.slashCombo===2?-1:1,across=swing*(-1.12+2.54*T.MathUtils.smoothstep(progress,.17,.62))
  const angles=[[-.72-1.0*pose,across*pose,-.55*pose],[-.48-.92*pose,0,.18*swing],[-.54,0,.24],[-.8,0,0],[.05,-.42*across*pose,.10*swing*pose]]
  hero.rotation.z=-swing*pose*.079
  for(let i=0;i<castBones.length;i++)if(castBones[i])castBones[i].quaternion.slerp(castQ.setFromEuler(castEuler.set(...angles[i])),pose*.94)
 }else if(hero&&p.ward>0){
  const angles=[[-.66,0,-.30],[-.72,0,.18],[-1.35,0,.38],[-1.20,0,.1],[.08,0,.02]]
  for(let i=0;i<castBones.length;i++)if(castBones[i])castBones[i].quaternion.slerp(castQ.setFromEuler(castEuler.set(...angles[i])),.85*Math.min(1,(2.25-p.ward)*10,p.ward*8))
 }else if(hero&&castTimer>0){
  const envelope=Math.sin(Math.PI*castTimer/.42)**.65
  hero.rotation.z=Math.sin(castTimer*9)*.065
  const angles=castKind==='lightning'?[[-1.93,-.12,-.25],[-.52,0,.1],[-1.12,.20,.38],[-.74,0,-.14],[-.11,-.09,.02]]:[[-1.50,-.12,-.19],[-.26,0,.03],[-.64,.20,.26],[-.93,0,-.12],[.10,.08,.025]]
  for(let i=0;i<castBones.length;i++)if(castBones[i])castBones[i].quaternion.slerp(castQ.setFromEuler(castEuler.set(...angles[i])),envelope*.9)
 }else if(hero)hero.rotation.z=0
 airbornePose(p,dt)
 direct(t,dt,p)
 paintRift(state.phase==='ready'?8:state.level,t,p,state.enemies);updateMonsters(t);paintBladeWalls();lavaUniform.time.value=t
 for(let i=0;i<torches.length;i++){const flame=torches[i];flame.scale.y=.36+.09*Math.sin(t*9+i*2.3);flame.rotation.y=t*.9+i}
 embers.rotation.y=t*.012
 if(frame++%3===0||state.phase!==document.body.dataset.phase){updateHUD();$('damageFlash').classList.toggle('show',now<damageFlashUntil)}
 fpsCount++;if(now-fpsTime>1500){const fps=fpsCount*1000/Math.max(1,now-fpsTime);document.body.dataset.fps=String(Math.round(fps))
  if(riftSoftware&&fps<24&&frame>25&&renderer.getPixelRatio()>.55){const old=renderer.getPixelRatio();renderer.setPixelRatio(Math.max(.55,old*.82));if(old<=.70)renderer.shadowMap.enabled=false;resize()}else if(riftSoftware&&fps>50&&frame>60&&renderer.getPixelRatio()<Math.min(devicePixelRatio,touch?1.23:1.55)){renderer.setPixelRatio(Math.min(Math.min(devicePixelRatio,touch?1.23:1.55),renderer.getPixelRatio()+.05));resize()}
  fpsCount=0;fpsTime=now}
 renderer.render(scene,camera)
 loop=requestAnimationFrame(render)
}
function bootCompat(){
 compat=true;renderer?.dispose();stage.replaceChildren()
 const cv=document.createElement('canvas');cv.setAttribute('aria-label','Playable compatibility arena');stage.append(cv)
 const cx=cv.getContext('2d');if(!cx)throw new Error('Canvas unavailable')
 let tw=0,th=0;let traces=[]
 function size(){const d=Math.min(devicePixelRatio||1,4);tw=innerWidth;th=innerHeight;cv.width=Math.round(tw*d);cv.height=Math.round(th*d);cx.setTransform(d,0,0,d,0,0)}
 size();addEventListener('resize',size)
 const circle=(x,y,r,fill,stroke=null,width=1)=>{cx.beginPath();cx.arc(x,y,Math.max(0,r),0,2*Math.PI);if(fill){cx.fillStyle=fill;cx.fill()}if(stroke){cx.lineWidth=width;cx.strokeStyle=stroke;cx.stroke()}}
 let prev=0
 function draw(now){
  if(dead)return
  const dt=prev?Math.min(.05,(now-prev)/1000):1/60;prev=now
  if(ready&&!document.hidden)simulate(now,dt)
  const scale=Math.max(3.5,Math.min(tw,th)*.38/(RIFT_ARENA+1)),x0=tw/2,y0=th*.49
  const X=x=>x0+x*scale,Y=z=>y0+z*scale,rad=RIFT_ARENA*scale
  let g=cx.createRadialGradient(x0,y0,rad*.15,x0,y0,rad*1.6);g.addColorStop(0,'#182733');g.addColorStop(.61,'#191721');g.addColorStop(1,'#080b11');cx.fillStyle=g;cx.fillRect(0,0,tw,th)
  circle(x0,y0,rad+8,'#171921','#fda66166',3);circle(x0,y0,rad,'#252a33','#7c6365',2)
  cx.save();cx.beginPath();cx.arc(x0,y0,rad,0,Math.PI*2);cx.clip()
  for(let q=-19;q<=19;q+=2.5){cx.strokeStyle='#91bdd114';cx.lineWidth=1;cx.beginPath();cx.moveTo(X(q),Y(-19));cx.lineTo(X(q),Y(19));cx.moveTo(X(-19),Y(q));cx.lineTo(X(19),Y(q));cx.stroke()}
  circle(x0,y0,rad*.34,null,'#ea9e4e35',2)
  for(const o of RIFT_PILLARS){circle(X(o.x)+3,Y(o.z)+4,o.radius*scale+3,'#0008');circle(X(o.x),Y(o.z),o.radius*scale,'#4b4a53','#ada0a0',1.4)}
  for(const w of state.walls){const x=X(w.x),y=Y(w.z);if(w.hp>0){cx.save();cx.translate(x,y);cx.rotate(w.yaw);cx.fillStyle='#84786e';cx.fillRect(-scale*.8,-scale*.3,scale*1.6,scale*.6);cx.strokeStyle='#c9aa8d';cx.strokeRect(-scale*.8,-scale*.3,scale*1.6,scale*.6);cx.restore()}else if(state.time-w.brokenAt<1.4){const t=state.time-w.brokenAt;for(let i=0;i<8;i++){const a=i*2.4;circle(x+Math.sin(a)*scale*t,y+Math.cos(a)*scale*t,2,'#c3a18a')}}}

  for(const e of state.enemies){if(!e.alive)continue;const d=RIFT_TYPES[e.type];if(e.target){const r=radiusFor(e,state.level)*scale;circle(X(e.target.x),Y(e.target.z),r,'#db4b4b36',d.color,2);circle(X(e.target.x),Y(e.target.z),r*(1-e.wind/d.wind),null,'#ffe4bc',2)}}
  if(state.phase!=='ready')for(const e of state.events)if(e.id>seen){seen=e.id;combatCue(e);if(e.type==='hit'&&$('blood').checked)traces.push({...e,life:.5});if(e.type==='lightning'||e.type==='fire'||e.type==='counter'||e.type==='perfect'||e.type==='slash'||e.type==='wall-break')traces.push({...e,life:.5})}
  for(const f of traces){
   const a=Math.min(1,f.life*3)
   if(f.type==='lightning'){cx.save();cx.globalAlpha=a;cx.strokeStyle=f.charged?'#e8eaff':'#7cf0ff';cx.lineWidth=f.charged?4:2.5;cx.shadowColor='#8cf3ff';cx.shadowBlur=12;cx.beginPath();for(const [i,o] of f.chain.entries()){const x=X(o.x),y=Y(o.z);if(i===0)cx.moveTo(x,y);else cx.lineTo(x,y)}cx.stroke();cx.restore()}
   else if(f.type==='hit'){for(let j=0;j<14;j++)circle(X(f.x)+Math.cos(j*4)*scale*(1-f.life)*2,Y(f.z)+Math.sin(j*4)*scale*(1-f.life)*2,4*f.life,'#eb2d43')}else if(Number.isFinite(f.x)&&Number.isFinite(f.z)){cx.globalAlpha=a;circle(X(f.x),Y(f.z),(f.radius||2.5)*scale*(1.15-f.life),null,f.type==='fire'?'#ffb372':'#91fff0',3);cx.globalAlpha=1}
   f.life-=dt
  }traces=traces.filter(f=>f.life>0)
  for(const e of state.enemies){if(!e.alive)continue;const d=RIFT_TYPES[e.type],x=X(e.x),y=Y(e.z),r=Math.max(8,d.scale*scale*.52);circle(x+2,y+3,r+2,'#0008');circle(x,y,r,d.color,e.guard>0?'#e6fafb':'#151623',e.guard>0?3:2);circle(x,y-r*.28,r*.40,'#21242d');cx.fillStyle='#080b0f';cx.fillRect(x-r,y-r-8,r*2,3);cx.fillStyle=d.color;cx.fillRect(x-r,y-r-8,r*2*e.hp/e.maxHp,3)}
  const p=state.player,x=X(p.x),y=Y(p.z)-p.altitude*scale*.78,r=Math.max(8,scale*.58)
  if(p.altitude){
   circle(x,Y(p.z),r,'#060b12aa','#75e1ee')
   for(const side of [-1,1]){
    cx.fillStyle='#8debf2';cx.beginPath();cx.moveTo(x,y);cx.lineTo(x+side*r*2.45,y-r);cx.lineTo(x+side*r*1.4,y+r*.48);cx.fill()
   }
  }
  if(p.ward>0)circle(x,y,r+7,'#65e8df22','#65e8df',3);if(p.surge>0)circle(x,y,r+11,null,'#fdf2b3',2);circle(x+2,y+4,r+2,'#0008');circle(x,y,r,p.invuln>0?'#c0f9eb':'#80c5cc','#effaff',2)
  cx.fillStyle='#e9fbff';cx.beginPath();cx.moveTo(x+Math.sin(p.yaw)*r*1.8,y+Math.cos(p.yaw)*r*1.8);cx.lineTo(x+Math.sin(p.yaw+2.25)*r*.82,y+Math.cos(p.yaw+2.25)*r*.82);cx.lineTo(x+Math.sin(p.yaw-2.25)*r*.82,y+Math.cos(p.yaw-2.25)*r*.82);cx.closePath();cx.fill();if(p.slash>0){cx.strokeStyle='#ffe3b2';cx.lineWidth=3;cx.beginPath();cx.arc(x,y,r*2.6,p.slashYaw-1.3,p.slashYaw+1.3);cx.stroke()}
  cx.restore()
  if(frame++%4===0)updateHUD();loop=requestAnimationFrame(draw)
 }
 ready=true;$('duel').disabled=launch.disabled=false;launch.textContent='ENTER THE RIFT';$('overlaySub').textContent='Compatibility mode · same eight levels, abilities and scoring';document.body.dataset.backend='canvas2d'
 const a=$('compatLink');if(a){a.href=location.pathname+'?render=3d';a.textContent='Try full 3D'}
 loop=requestAnimationFrame(draw)
}
async function boot(){
 try{
  if(contest&&new URLSearchParams(location.search).get('render')==='2d'){bootCompat();return}
  renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
  const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info'),gpu=String(gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)||'');riftSoftware=/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);if(contest&&riftSoftware&&new URLSearchParams(location.search).get('render')!=='3d'){bootCompat();return}
  renderer.setPixelRatio(riftSoftware?Math.min(devicePixelRatio,.72):Math.min(devicePixelRatio||1,4));document.body.dataset.resolution=riftSoftware?'software-compatibility':'native-hd';renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05
  stage.append(renderer.domElement);scene=new T.Scene();scene.background=new T.Color(0x151924);scene.fog=new T.FogExp2(0x151924,.025);camera=new T.PerspectiveCamera(47,1,.1,100);camera.position.set(0,10.8,18);look.set(0,.75,2.7)
  environment();riftPaving();mineral();setupFlare();riftVista()
  preview={...startRift().enemies[0],id:-1,type:'sovereign',x:0,z:0}
  resize();addEventListener('resize',resize);loadCliffs()
  try{await loadHero()}catch(err){fallbackHero();console.warn('Rift operator fallback:',err?.message)}
  await Promise.all([loadBladeProps(),flightModels()])
  ready=true;$('duel').disabled=launch.disabled=false;launch.textContent='ENTER THE RIFT';$('overlaySub').textContent='No sign-in required · solo session · touch or keyboard';document.body.dataset.backend='webgl2'
  last=performance.now();fpsTime=last;loop=requestAnimationFrame(render)
 }catch(err){if(contest){console.warn('3D unavailable; using playable compatibility view');try{bootCompat();return}catch{}}show('3D UNAVAILABLE','Your browser could not start WebGL2. Try a recent Chrome or Edge browser with hardware acceleration enabled.','3D REQUIRED','Return to the Apex Fire lobby.');launch.disabled=true;document.body.dataset.error='true';console.error(err)}
}
boot()
addEventListener('pagehide',e=>{if(e.persisted){clearInput();if(!paused&&['active','reward'].includes(state.phase))togglePause();return}dead=true;riftSound?.stop();combatAudio?.close().catch(()=>{});clearInput();cancelAnimationFrame(loop);mixer?.stopAllAction();resetWorld();for(const x of [...geometries,...materials,...textures])x.dispose();scene?.traverse(o=>{if(o.isMesh){o.geometry?.dispose();if(Array.isArray(o.material))for(const m of o.material)m.dispose();else o.material?.dispose()}});renderer?.dispose()})
