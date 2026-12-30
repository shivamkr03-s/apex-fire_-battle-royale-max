from pathlib import Path as P

def upgradeDrag87(s):
    def edit(a,b):
        nonlocal s
        assert s.count(a)==1,(a,s.count(a))
        s=s.replace(a,b)
    # Local HUD: tracker owns exactly one pointer. Suppress a simultaneous
    # generic look-zone delta while re-basing its position, avoiding a jump
    # on release. Existing controls, UI editor and touch options remain.
    edit('L=_.useRef(new gt),Se=_.useRef(new st)', 'L=_.useRef(new ManualDrag87),Se=_.useRef(new st)')
    edit('let i=ft(r.dx,r.dy,n);t.current?.setTouchLook(i.dx*gain8(e8aim(t),En,true),i.dy*gain8(e8aim(t),En,true))',
         'let i=dragLook87(r,n,e8aim(t),En);t.current?.setTouchLook(i.dx,i.dy)')
    edit('Ce.current={x:e.clientX,y:e.clientY};let a=ft(r,i,n)',
         'Ce.current={x:e.clientX,y:e.clientY};if(L.current.active)return;let a=ft(r,i,n)')
    edit('xe.current.begin(e.pointerId)&&(ct(e.currentTarget,e.pointerId),L.current.begin(e.pointerId,e.clientX,e.clientY),buzz8(),t.current?.setTouchFire(!0))',
         'xe.current.begin(e.pointerId)&&(L.current.begin(e.pointerId,e.clientX,e.clientY,e.currentTarget)?(ct(e.currentTarget,e.pointerId),buzz8(),t.current?.setTouchFire(!0)):xe.current.end(e.pointerId))')
    edit('onPointerCancel:e=>{D?bt(e,!1):Tt(e)},\"aria-label\":`Fire`,className:',
         'onPointerCancel:e=>{D?bt(e,!1):Tt(e)},\"aria-label\":`Fire`,title:`Hold and drag to look`,className:')
    # Network HUD: use identical exclusive tracker. React elements no longer
    # store custom xy arrays, so a disconnected/remounted button cannot leak
    # an old pointer into a new gesture.
    edit('ee = _.useRef(new st()),','ee = _.useRef(new ManualDrag87()),')
    edit('const H=_.createElement,B=(label,fn,cls=',
         '''_.useEffect(()=>{
  const stop=()=>{ee.current.reset();const p=d.current?.control;if(p)p.fire=p.tap=false}
  const hide=()=>{if(document.hidden)stop()}
  window.addEventListener('blur',stop);document.addEventListener('visibilitychange',hide)
  return ()=>{window.removeEventListener('blur',stop);document.removeEventListener('visibilitychange',hide);stop()}
 },[ne,g?.round,!!me?.hp,!!me?.down,!!me?.air,!!me?.car,!!g?.buy])
 const H=_.createElement,B=(label,fn,cls=''')
    edit("onPointerDown:e=>{if(!P||!ee.current.begin(e.pointerId))return;try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}e.currentTarget.xy=[e.clientX,e.clientY];P.fire=P.tap=true;buzz8()},",
         "onPointerDown:e=>{if(!P||!ee.current.begin(e.pointerId,e.clientX,e.clientY,e.currentTarget,P))return;try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}P.fire=P.tap=true;buzz8()},")
    edit("onPointerMove:e=>{const q=e.currentTarget.xy;if(!q||!P||!ee.current.owns(e.pointerId))return\n      const move=ft(e.clientX-q[0],e.clientY-q[1],t),rate=.0027*t.sensitivity*gain8(P.aim,'',true)\n      P.yaw-=move.dx*rate;P.pitch=V.clamp(P.pitch-move.dy*rate,-.83,.83);q[0]=e.clientX;q[1]=e.clientY},",
         "onPointerMove:e=>{if(!P||!fireDragControls87.has(P))return;const delta=ee.current.move(e.pointerId,e.clientX,e.clientY);if(!delta)return\n      const move=dragLook87(delta,t,P.aim,String(infinityPrefs.scope)),rate=.0027*t.sensitivity\n      P.yaw-=move.dx*rate;P.pitch=V.clamp(P.pitch-move.dy*rate,-.83,.83)},")
    edit("onPointerUp:e=>end(e),onPointerCancel:e=>end(e,true),onLostPointerCapture:e=>end(e)},v7Icon('fire'))",
         "onPointerUp:e=>end(e),onPointerCancel:e=>end(e,true),onLostPointerCapture:e=>end(e,true)},v7Icon('fire'))")
    edit("className:'fire8','aria-label':left?'Left fire':'Fire',disabled:!k",
         "className:'fire8','aria-label':left?'Left fire':'Fire',title:'Hold and drag to look',disabled:!k")
    # Network scene: generic look origin still advances while a dedicated
    # fire drag owns the camera. Movement stick and optional gyro unchanged.
    edit("function O() {\n    _.run=false","function O() {\n    fireDragControls87.delete(_)\n    _.run=false")
    edit("; (k(n.dx, n.dy), (t.x = e.clientX), (t.y = e.clientY))".replace('; (',';('),
         ";(!fireDragControls87.has(_)&&k(n.dx,n.dy), (t.x = e.clientX), (t.y = e.clientY))")
    return P('touchDrag87.js').read_text()+'\n'+s
