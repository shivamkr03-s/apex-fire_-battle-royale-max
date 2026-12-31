"""V8.7 default Ultra details, safely adaptive automatic resolution."""

_HELPER='''
function graphicsDefault87(settings){return {...settings,graphicsPreset:'ultra',resolutionScale:0}}
// Native HD on accelerated WebGL; software-only emergency compatibility.
function initialPixelRatio87(renderer,preset,manual,software,pixelRatio,touch){
 const dpr=Number.isFinite(pixelRatio)&&pixelRatio>0?Math.max(1,pixelRatio):1;
 // Hardware rendering is fixed at native device pixels. The old mobile,
 // flight, low preset and automatic scale limits no longer lower resolution.
 const ratio=software&&!manual?Math.min(.72,.55):Math.min(4,dpr*(manual===1.25?1.25:1));
 renderer.apexNativeHD=!software||manual>0;
 renderer.apexAutoRatioMax87=renderer.apexNativeHD?ratio:.72;
 renderer.apexAutoRatioMinHD=renderer.apexNativeHD?ratio:.45;
 return ratio;
}
// Software fallback intentionally targets a conservative 10 FPS rather than
// treating the online loop's 100ms throttle as overload. Auto mode may still
// shrink the buffer when actual visible software frames take much longer.
function resolutionTarget96(limit,software){
 const target=Number.isFinite(limit)&&limit>0?limit:60;
 return software?Math.min(10,target):target;
}
// Presentation only: no simulation/network/weapon state is modified. Long gaps
// (hidden tab, resumed phone, startup) are not interpreted as GPU pressure.
function onlineResolution87(renderer,config,software){
 let previous=NaN,elapsed=0,frames=0,quality=fP(),slowGap=0;
 const max=renderer.apexAutoRatioMax87??renderer.getPixelRatio();
 return (now,active=true)=>{
  const delta=now-previous;previous=active?now:NaN;
  if(renderer.apexNativeHD||config.resolutionScale>0||!active||!Number.isFinite(delta)||delta<=0||delta>10000){elapsed=0;frames=0;quality=fP();slowGap=0;return;}
  // One long interruption can be tab suspension. Repeated visible slow
  // frames are genuine overload, and must not reset adaptive resolution.
  if(delta>500){if(++slowGap===1){elapsed=0;frames=0;quality=fP();return;}}
  else slowGap=0;
  elapsed+=delta;frames++;
  if(elapsed<1000)return;
  const change=pP(quality,renderer.getPixelRatio(),max,elapsed/frames,resolutionTarget96(config.frameLimit,software),true,renderer.apexAutoRatioMinHD);
  quality=change.state;elapsed=0;frames=0;
  if(change.changed)renderer.setPixelRatio(change.ratio);
 }
}
'''

def upgradeUltra87(s):
    def edit(a,b):
        nonlocal s
        assert s.count(a)==1,(a,s.count(a))
        s=s.replace(a,b)
    edit('graphicsPreset:(Number.isFinite(e.cores)&&e.cores>0?e.cores:8)<=4?`low`:e.touch?`medium`:`high`,controlScheme:', 'graphicsPreset:`ultra`,resolutionScale:0,controlScheme:')
    edit('i.setPixelRatio(n>0?Math.min(3,l*n):r?1:Math.min(window.devicePixelRatio||1,c))','i.setPixelRatio(initialPixelRatio87(i,t,n,r,l,typeof navigator!==`undefined`&&navigator.maxTouchPoints>0))')
    edit('this.maxRatio=n.getPixelRatio(),this.scene.add(this.world.group)','this.maxRatio=n.apexAutoRatioMax87??n.getPixelRatio(),this.scene.add(this.world.group)')
    edit('function pP(e,t,n,r,i=60,a=!0){','function pP(e,t,n,r,i=60,a=!0,minimum){')
    edit('c=Math.min(.65,n),l=e=>Math.max(c,Math.min(n,e))','c=Math.min(Number.isFinite(minimum)?minimum:n<=.72?.45:.65,n),l=e=>Math.max(c,Math.min(n,e))')
    # Previously Ultra specifically disabled adaptive rendering. Default Ultra is
    # now adaptive whenever Auto resolution is selected; manual scale stays fixed.
    edit('!this.config.resolutionScale&&this.config.graphicsPreset!==`ultra`&&!this.paused&&!this.overlay','!this.config.resolutionScale&&!this.paused&&!this.overlay&&!document.hidden')
    edit('t,this.config.frameLimit||60,!this.config.resolutionScale&&!this.paused&&!this.overlay&&!document.hidden','t,resolutionTarget96(this.config.frameLimit,this.isSoftwareGl&&!this.matchGpu?.active),!this.config.resolutionScale&&!this.paused&&!this.overlay&&!document.hidden')
    edit('!this.config.resolutionScale&&!this.paused&&!this.overlay&&!document.hidden);this.qualityState=n.state','!this.renderer.apexNativeHD&&!this.config.resolutionScale&&!this.paused&&!this.overlay&&!document.hidden,this.renderer.apexAutoRatioMinHD);this.qualityState=n.state')
    edit('automaticResolution:!this.config.resolutionScale&&s!==`ultra`','automaticResolution:!this.renderer.apexNativeHD&&!this.config.resolutionScale')
    edit('this.config.resolutionScale||this.config.graphicsPreset===`ultra`?this.maxRatio:Math.min(this.maxRatio,.85)','this.renderer.apexNativeHD?this.maxRatio:Math.min(this.maxRatio,.85)')
    # The online renderer did not have the local match's frame sampling. Reuse
    # the same quality controller and respect stored manual scale/target FPS.
    edit('const guide=t.br?vehicles8(s):null','const autoResolution87=onlineResolution87(a,r,o)\n  const guide=t.br?vehicles8(s):null')
    edit('if(o&&e-N<100){te=requestAnimationFrame(ne);return}\n    let t = Math.min(0.1, (e - N) / 1e3)','if(o&&e-N<100){te=requestAnimationFrame(ne);return}\n    autoResolution87(e,!document.hidden);\n    let t = Math.min(0.1, (e - N) / 1e3)')
    # Existing settings normalization already honors saved explicit quality;
    # an opt-in one-tap reset switches returning players without overwriting HUD,
    # controls, sensitivity, sound, account, or manually selected FPS cap.
    edit('ultra:`Max detail`}[n]','ultra:`Default · Max detail`}[n]')
    edit('ultra:`Default · Max detail`}[n]})]},n))})]})','ultra:`Default · Max detail`}[n]})]},n))}),Q.jsx(`p`,{className:`text-xs text-slate-400 mt-2`,children:`Smooth favors speed. Balanced is tuned for phones. Cinematic uses the highest detail. Native HD is fixed across every hardware graphics preset. Smooth reduces scene detail, not resolution. Compatibility fallback is automatic only when hardware rendering is unavailable.`}),Q.jsx(`button`,{type:`button`,className:`mt-2 cursor-pointer text-cyan-300 text-xs`,onClick:()=>t(graphicsDefault87(e)),children:`Cinematic · Auto resolution`})]})')
    edit("Q.jsx(`strong`,{children:n}),Q.jsx(`small`,{children:{low:`Performance`,medium:`Balanced`,high:`Detail`,ultra:`Default · Max detail`}[n]", "Q.jsx(`strong`,{style:{fontSize:`clamp(10px,1.4vw,14px)`},children:{low:`Smooth`,medium:`Balanced`,high:`High`,ultra:`Cinematic`}[n]}),Q.jsx(`small`,{children:{low:`Speed`,medium:`Mobile`,high:`Detail`,ultra:`Max detail`}[n]")
    edit('this.config.mapId!==`suryagarh`&&this.config.mapId!==`ember_coast`&&(n.coarseTerrain=!1);','this.config.mapId!==`suryagarh`&&this.config.mapId!==`ember_coast`&&(n.coarseTerrain=!1);if(this.config.graphicsPreset===`ultra`&&!this.isSoftwareGl&&e.dropState!==`in_plane`&&t<120)n.coarseTerrain=!1;')
    edit('resolutionScale:_n(n.resolutionScale,[0,.5,.67,.75,.85,1,1.25],t.resolutionScale??0)','resolutionScale:_n(n.resolutionScale,[0,1,1.25],0)')
    edit('children:[0,.5,.67,.75,.85,1,1.25].map(e=>Q.jsx(`option`,{value:e,children:e?e*100+`%`:`Preset`},e))','children:[0,1,1.25].map(e=>Q.jsx(`option`,{value:e,children:e===1.25?`125% Supersampling`:e===1?`100% Fixed HD`:`Native HD (compatibility fallback)`},e))')
    edit('try{return yn(JSON.parse(window.localStorage.getItem(`apex_fire_settings_v1`)||`null`),e)}catch{return e}}','try{const v=yn(JSON.parse(window.localStorage.getItem(`apex_fire_settings_v1`)||`null`),e);if(!window.localStorage.getItem(`apex_native_hd_v1`)){v.graphicsPreset=`ultra`;v.resolutionScale=0;try{window.localStorage.setItem(`apex_fire_settings_v1`,JSON.stringify(v));window.localStorage.setItem(`apex_native_hd_v1`,`1`)}catch{}}return v}catch{return e}}')
    return _HELPER+'\n'+s
