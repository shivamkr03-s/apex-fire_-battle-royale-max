from pathlib import Path as P
def upgrade8(s):
 def edit(a,b):
  nonlocal s
  assert s.count(a)==1,(a,s.count(a))
  s=s.replace(a,b)
 def block(a,b,file):
  nonlocal s
  i=s.index(a);j=s.index(b,i)
  s=s[:i]+P(file).read_text()+'\n'+s[j:]
 block('function mM(','var hM=','scene8.js')
 block('function oN(','function sN(','room8.js')
 edit('APEX FIRE / V7','APEX FIRE')
 edit('Monsoon / V7','Breakwater')
 s=s.replace('V7 Monsoon','V8 Breakwater')
 edit('`Deploy `,Q.jsx(CI','`Play `,Q.jsx(CI')
 edit('Q.jsx(gU,{settings:e,onChange:t})','Q.jsx("button",{type:"button",className:"studioOpen8",onClick:studio8,children:"Controls · Custom HUD"}),Q.jsx(gU,{settings:e,onChange:t})')
 edit('return{opacity:sn(t,e==="fire"?.91:n.opacity)','if(p&&!D&&pad8.custom&&layout8[e])return padStyle8(e);return{opacity:sn(t,e==="fire"?.91:n.opacity)')
 edit('t.current?.setTouchLook(i.dx,i.dy)','t.current?.setTouchLook(i.dx*gain8(e8aim(t),En,true),i.dy*gain8(e8aim(t),En,true))')
 edit('t.current?.setTouchLook(a.dx,a.dy)','t.current?.setTouchLook(a.dx*gain8(e8aim(t),En,false),a.dy*gain8(e8aim(t),En,false))')
 edit('!r||Ce.current','!r')
 edit('t.current?.setTouchFire(!0))},onPointerMove:Et','buzz8(),t.current?.setTouchFire(!0))},onPointerMove:Et')
 edit('onPointerDown:e=>vt(`scope`,e),onPointerMove:yt,onPointerUp:e=>bt(e),onPointerCancel:e=>bt(e,!1),onLostPointerCapture:e=>bt(e,!1),onClick:()=>!D&&t.current?.toggleAim()',"""onPointerDown:e=>D?vt(`scope`,e):hold8(t.current,e,true),onPointerMove:yt,onPointerUp:e=>D?bt(e):hold8(t.current,e,false),onPointerCancel:e=>D?bt(e,!1):hold8(t.current,e,false),onLostPointerCapture:e=>D?bt(e,!1):hold8(t.current,e,false),onClick:()=>!D&&!pad8.hold&&t.current?.toggleAim()""")
 edit('v7Icon("fire"),Q.jsx(`small`,{children:`FIRE`})]})})]})','v7Icon("fire"),Q.jsx(`small`,{children:`FIRE`})]})}),!D&&left8(t,e.isAiming)]})')
 edit('this.touchFire||','this.touchFire||this.second8||')
 edit('this.touchFire=!1,this.touchRun=!1','this.touchFire=!1,this.second8=false,this.left8Pointer=null,this.aim8=null,this.touchRun=!1')
 edit('v7Weather(this),this.setupMatch()','v7Weather(this),this.motion8=gyro8((x,y)=>this.setTouchLook(x,y)),this.setupMatch()')
 edit('dispose(){this.brass?.close();','dispose(){this.motion8?.();this.brass?.close();')
 edit('n,39,e.y)','n,n.limit??39,e.y)')
 # Presentation-only skeletal gait (pk is called from the existing oj/aj rig).
 i=s.index('function pk(e,t,n,r=1,i=0){')
 j=s.index('function mk(e,t,n,r,i){',i)
 s=s[:i]+'function pk(e,t,n,r=1,i=0){return fieldGait82(e,t,n,r,i)}'+s[j:]
 # Direct labeled actions; preserve the existing inventory and engine logic.
 edit('"aria-label":`Deploy Flux Wall`,title:`Deploy Flux Wall [`+y(`KeyQ`)+`]`','"aria-label":`Deploy Flux Wall (Gloo Wall)`,title:`Gloo / Flux Wall [`+y(`KeyQ`)+`]`')
 edit('Q.jsx(sR,{className:`w-3.5 h-3.5 text-cyan-400`}),Q.jsx(`span`,{children:e.glooWalls})','Q.jsx(sR,{className:`w-3.5 h-3.5 text-cyan-400`}),Q.jsx(`span`,{className:"actionLabel83",children:`GLOO WALL`}),Q.jsx(`span`,{className:"actionCount83",children:e.glooWalls})')
 edit('Q.jsx(fL,{className:`w-3.5 h-3.5 text-emerald-400`}),Q.jsx(`span`,{children:e.medkits})','Q.jsx(fL,{className:`w-3.5 h-3.5 text-emerald-400`}),Q.jsx(`span`,{className:"actionLabel83",children:`MEDIKIT`}),Q.jsx(`span`,{className:"actionCount83",children:e.medkits})')
 edit('Q.jsx(`span`,{className:`hidden sm:inline`,children:`BAG`})','Q.jsx(`span`,{className:"actionLabel83",children:`BAG`})')
 edit('Q.jsx(hR,{className:`w-3.5 h-3.5 text-slate-300`}),Q.jsx(`span`,{children:e.bandages})','Q.jsx(hR,{className:`w-3.5 h-3.5 text-slate-300`}),Q.jsx(`span`,{className:"actionLabel83",children:`BANDAGE`}),Q.jsx(`span`,{className:"actionCount83",children:e.bandages})')
 edit('Q.jsx(ER,{className:`w-3.5 h-3.5`}),Q.jsx(`span`,{children:e.skillCooldown>0?','Q.jsx(ER,{className:`w-3.5 h-3.5`}),Q.jsx(`span`,{className:"actionLabel83",children:`SKILL`}),Q.jsx(`span`,{className:"actionCount83",children:e.skillCooldown>0?')
 edit('children:e.skillCooldown>0?`${e.skillCooldown}s`:y(`KeyE`)})]})]}),Q.jsxs(`div`,{...hn(`vitals`)','children:e.skillCooldown>0?`${e.skillCooldown}s`:y(`KeyE`)})]}),!p&&!D&&!a&&!g&&!b&&e.phase===`active`&&!e.inVehicle&&e.hp>0&&Q.jsxs(`button`,{type:`button`,className:"hud-desktop-jump83",onClick:()=>t.current?.triggerJump(),title:`Jump [`+y(`Space`)+`]`,"aria-label":"Jump",children:[v7Icon("jump"),Q.jsx(`span`,{children:"JUMP"})]})]}),Q.jsxs(`div`,{...hn(`vitals`)')
 edit('Q.jsx(`button`,{type:`button`,onClick:()=>O(e=>!e),"data-hud-protected":`editor`','!D&&Q.jsx(`button`,{type:`button`,onClick:()=>r({...n,controlScheme:p?"pc":"touch"}),"data-hud-protected":"inputMode","aria-label":p?"Switch to keyboard HUD":"Switch to touch HUD",title:p?"Keyboard controls":"Touch controls",className:"hud-input-mode83",children:p?"PC HUD":"TOUCH HUD"}),Q.jsx(`button`,{type:`button`,onClick:()=>O(e=>!e),"data-hud-protected":`editor`')

 # The same mirror option now swaps the local look zone, not only button centres.
 edit('"data-hud-grid":D&&M?', '"data-hud8-mirror":!D&&pad8.custom&&pad8.hand?"true":void 0,"data-hud-grid":D&&M?')
 edit('"data-hud8-mirror":!D&&pad8.custom&&pad8.hand?"true":void 0,"data-hud-grid"','"data-hud8-modern":p&&!D&&pad8.custom?"true":void 0,"data-hud8-mirror":p&&!D&&pad8.custom&&pad8.hand?"true":void 0,"data-hud-grid"')

 return '\n'.join(['function e8aim(t){return t.current?.player?.isAiming}',P('server/field.mjs').read_text().replace('export ','')]+[P(f).read_text() for f in ['pad8.js','land8.js','gait82.js']]+[s])
