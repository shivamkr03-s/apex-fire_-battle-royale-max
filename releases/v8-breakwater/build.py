from pathlib import Path as P
import base64,re,mimetypes,hashlib,os
from restore_assets import restore
restore()
d=P('web-assets')
j=next(d.glob('*.js')); c=next(d.glob('*.css'))
s=j.read_text()
def edit(a,b):
 global s
 assert s.count(a)==1,a
 s=s.replace(a,b)
edit('this.aimRay(e,n.range,a,o);','this.aimRay(e,n.range,a,o);if(e.isPlayer&&n.category!=="melee")(this.brass??=new MeridianBrass(this.scene)).emit(e,n.category);')
edit('for(let t=this.tracers.length-1;', 'this.brass?.step(e);for(let t=this.tracers.length-1;')
edit('dispose(){this.recording?.state','dispose(){this.brass?.close();this.recording?.state')
edit('let i=new J(SF,EF(n));','let i=(this.freeLines??=[]).pop()??new J(SF,EF(n));i.material=EF(n);')
edit('this.tracers.splice(t,1)','this.freeLines.push(this.tracers[t].mesh),this.tracers.splice(t,1)')
edit('if(this.sparks.length>48)return;let r=eI(t);','n=Math.min(n,48-this.sparks.length);if(n<=0)return;let r=eI(t);')
edit('let t=new J(CF,r);t.position.copy(e)','let t=(this.freeEmbers??=[]).pop()??new J(CF,r);t.material=r;t.position.copy(e)')
edit('this.sparks.splice(t,1)','this.freeEmbers.push(n.mesh),this.sparks.splice(t,1)')
edit('this.scene.add(this.dust),this.scene.add(this.heroGroup)','this.scene.add(this.dust),this.scene.add(this.heroGroup),this.polar=polarDeck(this)')
edit('this.animateAura(r);','this.animateAura(r);this.polar?.(n);')
s=P('aurora.js').read_text()+'\n'+s
edit('setTitle(e){this.title=e}frameBackdrop','setTitle(e){this.title=e;if(!e)this.framing=0}frameBackdrop')
edit('10/this.camera.aspect):4.14','10/this.camera.aspect):4.46')
edit('a?8690090:0xf6b974','a?0x789ace:0x87bfe2')
edit('a?0xffe6d0:0xffc58a','a?0xffe6d0:0xffebdc')
edit('a?0xa4cfff:0xffe4cb','a?0x88dcff:0x96ddff')
edit('color:0xa1adb0,map:this.tex.tarmac','color:0x35668a,map:this.tex.tarmac')
edit('roughness:.9,metalness:.12','roughness:.34,metalness:.38')
s=P('combat.js').read_text()+'\n'+s
edit('function iF(e,t=`standard`,n=!0)','function originalPanel(e,t=`standard`,n=!0)')
edit('this.world.obstacles.push(d),this.space.insert(d)','d.startCharge=d.hp,this.world.obstacles.push(d),this.space.insert(d)')
edit('l.hp-=t.damage/i,','l.hp-=t.damage/i,chargeLevel(l),')
edit('n.add(p);let m=new J(new Y(d*.85','n.add(p);forgeRail(n,e,d,f);let m=new J(new Y(d*.85')
edit('e.root.add(r),e.hips.traverse','sentinelGear(e,n),fieldFinish(r),e.root.add(r),e.hips.traverse')
edit('this.camera.lookAt(p)}emitHud','this.camera.lookAt(p);combatLens(this,i,e)}emitHud')
edit('this.skyTime=T7(this.scene,t.mapId)','fieldDressing(this),this.skyTime=T7(this.scene,t.mapId)')
s=P('nightfall.js').read_text()+'\n'+s
edit('badge:`S36`,defaultMap:`coastal_village`','badge:`S36`,defaultMap:`meridian_court`')
edit('Meridian Fight Court','Meridian College')
edit('Meridian Exhibition District','North Quadrangle')
edit('Original urban arena · weathered paver forecourt, paneled exhibition halls and a city skyline.', 'Brick arcades, blue cargo cover and a central courtyard.')
edit('MERIDIAN COURT','MERIDIAN COLLEGE')
edit('EXHIBITION DISTRICT  •  04','NORTH CAMPUS  •  05')
edit('a.steel.vertexColors=!1;let o=new x9','a.white=a.blue=brickwork();a.steel.vertexColors=!1;let o=new x9')
edit('t.userData.originalMeridianCourt=!0','campusCourt(t,n,a.white),t.userData.originalMeridianCourt=!0')
edit('this.shoulder*(i.isAiming?.8:1.02)','this.shoulder*(i.isAiming?.88:1.34)')
edit('i.isAiming?2.15:3.5','i.isAiming?1.73:2.66')
edit('Visual Preview / V4','Alpine / V6')
edit('APEX FIRE / V4','APEX FIRE / V6')
assert s.count('V4 Visual Preview')==2
s=s.replace('V4 Visual Preview','V6 Alpine')
s=P('college.js').read_text()+'\n'+s
edit('[-6,-2,2,6].map(t=>new U(t,0,e*29))','[-8,-1.5,1.5,8].map(t=>new U(t,0,e*29))')
edit('l=this.space.near(r,i,2.1);if(Math.hypot(r,i)>','l=this.space.near(r,i,2.1);const obstructed=()=>Math.hypot(r,i)>')
edit('Math.abs(e.position.y-c)<2.3)){e.isPlayer&&this.showBanner',"""Math.abs(e.position.y-c)<2.3);
if(e.isPlayer&&this.world.group.userData.college&&obstructed()){
 for(const [dist,offset] of [[2.1,0],[1.55,0],[2.45,.65],[2.45,-.65],[1.85,1],[1.85,-1]]){
 r=e.position.x+t*dist+n*offset;i=e.position.z+n*dist-t*offset;
 c=this.world.groundHeightAt(r,i);l=this.space.near(r,i,2.1);
 if(!obstructed())break
 }}
if(obstructed()){e.isPlayer&&this.showBanner""")
edit('let g=e=>{c(!1),p.current?.setAutoRotate(!1)',"""const [wear,setWear]=_.useState(1);
_.useEffect(()=>{const mesh=p.current?.model?.root;if(mesh)chargeLevel({id:'gloo_preview',hp:320*wear,startCharge:320,mesh})},[wear,a,t,n]);
let g=e=>{c(!1),p.current?.setAutoRotate(!1)""")
edit('Q.jsx(`span`,{children:`Same 3D model in local matches`})',"""Q.jsx('button',{className:'wear-toggle',disabled:!d,onClick:()=>setWear(wear<=.25?1:wear-.25),children:'Integrity '+Math.round(wear*100)+'%  ↻'})""")
edit('this.space.insert(d),this.presentationFx?.deploy(u.position',"""this.space.insert(d),e.isPlayer&&(this.renderer.domElement.dataset.wall=u.userData.fluxSkinId,this.renderer.domElement.dataset.placed=String(this.glooUsedCount)),this.presentationFx?.deploy(u.position""")
edit('for(let e of b9){','for(let e of b9){if(e.style===`service`&&e.id.startsWith(`meridian-service-`))continue;')
edit('this.recordRenderDiagnostics(performance.now())','frameV6(this),this.recordRenderDiagnostics(performance.now())')
edit('let f=this.loopEpoch,p=()', 'frameV6(this);let f=this.loopEpoch,p=()')
edit('let u=new J(new Y(.14,.016,.05),s);return','let u=new J(new Y(.14,.016,.05),s);blueSteel(n,.247);return')
edit('i.vehicleId?6.8','i.vehicleId?5.95')
edit('i.vehicleId?2.6','i.vehicleId?2.29')
edit('Mill & Factory Yard','Monsoon Docks')
edit('Ochre warehouses, shipping containers, overhead gantry, and tight CQB lanes.','Rain, overhead cranes and close-range freight lanes.')
edit('mill_yard:{horizon:0xc3c2b7,zenith:4549769,hemi:0xc0d5e7,ground:9603702,sun:0xffe1c3,density:.009,intensity:2.65','mill_yard:{horizon:0x8195aa,zenith:0x243d5a,hemi:0x92b5d1,ground:0x475961,sun:0xb4cee5,density:.016,intensity:1.8')
edit('t.group.rotation.y=t.yaw,t.driverId===this.player.id','t.group.rotation.y=t.yaw,t.driverId===this.player.id&&driveTrail(this,t,e),t.driverId===this.player.id')
edit('suryagarh:{horizon:0xd7c8b5,zenith:3693434,hemi:0xc7deed,ground:0x9c875c,sun:0xffe1bf,density:.00105','suryagarh:{horizon:0xc8dae1,zenith:0x1e6099,hemi:0xc7deed,ground:0x9c875c,sun:0xffe1bf,density:.00068')
s='\n'.join(P(name).read_text() for name in ['coast.js','frame.js','alpine.js','district.js'])+'\n'+s
from server.export_rules import rules
rules(j.read_text())
from patch7 import upgrade
s=upgrade(s)
from patch8 import upgrade8
s=upgrade8(s)
from motion85 import upgrade_motion85
s=upgrade_motion85(s)
from patchloot83 import upgradeLoot83
s=upgradeLoot83(s)
# Surface-aware original movement foley; preserve the existing audio mix and input cadence.
s=P('immersiveAudio.mjs').read_text().replace('export function ','function ')+'\n'+s
edit('pM.playFootstep(),e.lastFoot=this.stepTime+(a?.26:.38)','footFoley(pM,this.config.mapId,e.position.y,a),e.lastFoot=this.stepTime+(a?.26:.38)')
# Original fictional-game audio cues and clear account form copy; no music changes.
s=P('actionAudio85.mjs').read_text().replace('export function ','function ')+'\n'+s
edit('let s=this.nextCueVariant++%3;this.nextCueVariant%=3','let s=this.nextCueVariant++%5;this.nextCueVariant%=5')
edit('let t=rM(e,i.sampleRate,s);','let t=arcadeActionCue85(e,i.sampleRate,s);')
edit('Play as a guest below or sign in to keep your wins.','Create a game username and a separate game password. Do not use your Gmail address or Gmail password.')
edit('children:[`Player handle`,Q.jsx(`input`,{name:`username`','children:[`Player username (not email)`,Q.jsx(`input`,{title:`3–20 letters, numbers or underscores. Example: Player123. Do not enter an email address.`,placeholder:`Example: Player123`,onInvalid:e=>e.target.setCustomValidity(`Use a username (3–20 letters, numbers or underscores), not an email address.`),name:`username`')
edit('value:s,onChange:e=>c(e.target.value),required:!0,disabled:n','value:s,onChange:e=>{e.target.setCustomValidity(``);c(e.target.value)},required:!0,disabled:n')
edit('children:[`Password`,Q.jsx(`input`,{type:`password`','children:[`Game password`,Q.jsx(`input`,{placeholder:`At least 10 characters`,type:`password`')
edit('Handle 3–20 letters, numbers or _. Password 10–128 characters. No password recovery.','Username: 3–20 letters, numbers or _. Separate game password: 10–128 characters. Google sign-in is shown when enabled. Password recovery is not available yet.')
edit('children:null}),Q.jsx(`small`,{children:`Username:','children:`Google sign-in is not enabled yet.`}),Q.jsx(`small`,{children:`Username:')
edit('Password recovery is not available yet.`})]}),!!t','Password recovery is not available yet.`}),Q.jsx(`a`,{href:`/privacy.html`,target:`_blank`,rel:`noopener noreferrer`,children:`Account privacy`})]}),!!t')
# Keep the validated V8 logic and use only original cosmetic/lighting additions.
s=P('forgedVisuals.js').read_text()+'\n'+s
edit('a.position.copy(i8),e.add(i,a,a.target),{hemi:i,sun:a}','a.position.copy(i8),e.add(i,a,a.target),breakwaterRim(e,t),{hemi:i,sun:a}')
# Bounded decorative physics: no gameplay collision or authority change.
s=P('decorPhysics.js').read_text()+'\n'+s
edit('this.setupMatch(),this.attachEvents()','this.setupMatch(),this.decorPhysics=new ApexDecorPhysics(this),this.attachEvents()')
edit('stepSimulation(e,t){','stepSimulation(e,t){this.decorPhysics?.step(e);')
edit('dispose(){this.motion8?.();','dispose(){this.decorPhysics?.close();this.motion8?.();')
# Opt-in actual match-scene WebGPU presentation. The stable WebGL renderer
# continues to own all input and startup/fallback.
s=P('match-gpu-adapter.mjs').read_text().replace('export function ','function ')+'\n'+s
edit('this.decorPhysics=new ApexDecorPhysics(this),this.attachEvents()','this.decorPhysics=new ApexDecorPhysics(this),this.matchGpu=createMatchGpuPresentation(this),this.attachEvents()')
edit('this.renderer.domElement.dataset.operatorVisual=r),this.renderer.render(this.scene,this.camera),frameV6(this)','this.renderer.domElement.dataset.operatorVisual=r),renderMatchPresentation(this),frameV6(this)')
edit('this.disposed||(this.renderer.render(this.scene,this.camera),this.preparing=!1','this.disposed||(renderMatchPresentation(this),this.preparing=!1')
edit('this.paused&&!this.preparing&&this.renderer.render(this.scene,this.camera)','this.paused&&!this.preparing&&renderMatchPresentation(this)')
edit('e&&!this.visibilitySuspended&&this.renderer.render(this.scene,this.camera)','e&&!this.visibilitySuspended&&renderMatchPresentation(this)')
edit('this.renderer.render(this.scene,this.camera),this.renderer.domElement.toBlob','renderMatchPresentation(this),matchPresentationCanvas(this).toBlob')
edit('this.renderer.domElement.captureStream(30)','matchPresentationCanvas(this).captureStream(30)')
edit('let{render:n,memory:r}=this.renderer.info','let{render:n,memory:r}=matchPresentationInfo(this)')
edit('dispose(){this.decorPhysics?.close();','dispose(){this.matchGpu?.close();this.decorPhysics?.close();')
edit('  v7Weather(env7)\n  let p', '  v7Weather(env7)\n  env7.matchGpu=createMatchGpuPresentation(env7)\n  let p')
edit('frameV6(env7);a.render(s,c);te=requestAnimationFrame(ne)','renderMatchPresentation(env7);frameV6(env7);te=requestAnimationFrame(ne)')
edit('ck(s), f.dispose(), l.dispose(), ek(a)','env7.matchGpu?.close(),ck(s), f.dispose(), l.dispose(), ek(a)')

# Public online host: the static release links to the verified same-origin service;
# its hosted copy opens the normal in-game online flow. Offline modes stay local.
edit('Q.jsxs(`button`,{onClick:()=>s(`online`),children:[Q.jsx(tR,{size:17}),window.__apexOffline?`Online setup`:`Play online`','Q.jsxs(`button`,{onClick:()=>window.__apexOffline?location.assign("https://apex-fire-online-production.up.railway.app/"):s(`online`),children:[Q.jsx(tR,{size:17}),`Play online`')
edit('Q.jsx(`small`,{children:`For private rooms and real opponents, start the server from the full project.`})','Q.jsx(`a`,{href:"https://apex-fire-online-production.up.railway.app/",children:`PLAY ONLINE • PRIVATE ROOMS`})')
from patchTitle87 import upgradeTitle87
s=upgradeTitle87(s)
from patchEmote87 import upgradeEmote87
s=upgradeEmote87(s)
from patchCS87 import upgradeCS87
s=upgradeCS87(s)
from patchUltra87 import upgradeUltra87
s=upgradeUltra87(s)
from patchBR87 import upgradeBR87
s=upgradeBR87(s)
from patchDrag87 import upgradeDrag87
s=upgradeDrag87(s)
from patchBike87 import upgradeBike87
s=upgradeBike87(s)
from patchHorse87 import upgradeHorse87
s=upgradeHorse87(s)
from patchRift88 import upgradeRift88
s=upgradeRift88(s)
from patchInfinity import upgradeInfinity,shellInfinity
s=upgradeInfinity(s)
from patchFleet91 import upgradeFleet91
s=upgradeFleet91(s)
from patchTerrain93 import upgradeTerrain93
s=upgradeTerrain93(s)
from patchFence95 import upgradeFence95
s=upgradeFence95(s)
from patchAccount95 import upgradeAccount95
s=upgradeAccount95(s)
from patchSonata import sonata
s=sonata(s)
from patchBrFlight import upgradeBrFlight
s=upgradeBrFlight(s)
s=s.replace('V8 Breakwater','V8.8 Monster Rift')

h=P('live.html').read_text().replace('V4 Visual Preview','V8.8 Monster Rift').replace('6bc0e101872219cb',hashlib.sha256(s.encode()).hexdigest()[:16]).replace('V6 • Alpine','V8.8 • Monster Rift')
if re.fullmatch(r'[0-9a-f]{40}',os.getenv('RAILWAY_GIT_COMMIT_SHA','')):
 h=h.replace('da4f1faa8ecb01afcbc249d172a481f852945985',os.environ['RAILWAY_GIT_COMMIT_SHA'])
h=re.sub('<script type="module" crossorigin src="[^"]+"></script>',lambda m:'<script type="module">'+s+'</script>',h)
h=re.sub('<link rel="stylesheet" crossorigin href="[^"]+">',lambda m:'<style>'+c.read_text()+P('polar.css').read_text()+P('v7.css').read_text()+P('v8.css').read_text()+P('title87.css').read_text()+P('emote87.css').read_text()+P('csShop87.css').read_text()+P('touchDrag87.css').read_text()+'</style>',h)
h=shellInfinity(h)
P('ApexV8Web.html').write_text(h)
def asset(m):
 f=P(m[0][1:]);mime=mimetypes.guess_type(f.name)[0] or 'application/octet-stream'
 return 'data:'+mime+';base64,'+base64.b64encode(f.read_bytes()).decode()
from offline9 import bundle9
P('ApexV8.html').write_text(bundle9(h,asset))
P("server/public").mkdir(exist_ok=True)
out=P('ApexV8.html').read_text()
assert out.count('window.__apexOffline=true')==1
P("server/public/index.html").write_text(out.replace('window.__apexOffline=true','window.__apexOffline=false'))
print('Offline and server builds ready')
