function mM(e, t, n, r, i,send) {
  const mapId=t.br?'suryagarh':Tj
  let shoulder=1,viewer=n,placing=false,lastPulse=-1e4,moving=false
  let { renderer: a, isSoftwareGl: o } = tk(
      e,
      r.graphicsPreset,
      r.resolutionScale,
    ),
    s = new ol(),
    c = new m0(r.fieldOfView ?? 64, e.clientWidth / e.clientHeight, 0.1, 400),
    l = ak(a),
    u = t.br?world8(r.graphicsPreset,o):_O(Tj, l)
  s.add(u.group)
  let d = T7(s, mapId),
    f = u8(s, mapId, r.graphicsPreset, o)
  d8(s, mapId)
  const env7 = {
    scene: s,
    world: u,
    camera: c,
    renderer: a,
    isSoftwareGl: o,
    config: r,
  }
  const guide=t.br?vehicles8(s):null
  if(!t.br)monsoon(env7)
  const fx=effects8(s,u);fx.sync(t)
  v7Weather(env7)
  let p = new Map()
  for (let e of t.players) {
    let t = tj(
      b[0],
      x.find(t=>t.id==="field_operator")??x[0],
      Ej[e.slot],
      1,
      {
        detailed:e.id===n||r.graphicsPreset!=="low"&&p.size<7,realistic:e.id===n||p.size<3&&!o,
        contactShadowTex: l.contactShadow,
      },
    )
    ;(t.root.position.set(e.x, e.y, e.z), p.set(e.id, t), s.add(t.root))
  }
  let m = (e) => e.players.find((e) => e.id === n),
    h = t,
    g = { ...m(h) },
    _ = eM(g.yaw),
    v = new Set(),
    y = [],
    S = !0,
    C = new st(),
    w = new st(),
    T = new Map(),
    E = new AbortController(),
    D = { signal: E.signal }
  _.slot=g.slot
  function O() {
    _.run=false
    if(S)send('blur')
    ;(v.clear(),
      T.clear(),
      C.reset(),
      w.reset(),
      Object.assign(_, {
        tap: !1,
        fire: !1,
        aim: !1,
        forward: 0,
        side: 0,
        sprint: !1,
        jump: !1,
        heal: !1,
        reload: !1,
      }))
  }
  const stopGyro=gyro8((x,y)=>{if(S)k(x,y)})
  function k(e, t) {
    const gain=gain8(_.aim,String(infinityPrefs.scope))
    e*=gain;t*=gain
    Number.isFinite(e) &&
      Number.isFinite(t) &&
      ((_.yaw -= e * 0.0027 * r.sensitivity),
      (_.pitch = V.clamp(_.pitch - t * 0.0027 * r.sensitivity, -0.83, 0.83)))
  }
  ;(window.addEventListener(`blur`, O, D),
    document.addEventListener(
      `visibilitychange`,
      () => {
        document.hidden && O()
      },
      D,
    ),
    window.addEventListener(
      `keydown`,
      (e) => {
        let t = r.bindings?.[e.code] ?? e.code
        ;(v.add(t),
          (t === `Digit1` || t === `Digit2`) &&
            (_.slot = Number(t.slice(-1)) - 1),
          t === `KeyR` && (_.reload = !0),
          t === `Space` && !e.repeat && (_.jump = !0),
          t === `Digit4` && (_.heal = !0),
          t === `KeyC` && !e.repeat && (_.crouch = !_.crouch))
      },
      D,
    ),
    window.addEventListener(
      `keyup`,
      (e) => v.delete(r.bindings?.[e.code] ?? e.code),
      D,
    ))
  let A = a.domElement
  ;(A.addEventListener(`contextmenu`, (e) => e.preventDefault(), D),
    A.addEventListener(
      `pointerdown`,
      (e) => {
        if (S) {
          if (e.pointerType !== `mouse`) {
            let t = A.getBoundingClientRect(),
              q=padStyle8("joystick",r),n = (pad8.hand?e.clientX>t.left+t.width*.55:e.clientX<t.left+t.width*.45)||Math.hypot(e.clientX-q.left-q.width/2,e.clientY-q.top-q.height/2)<q.width/2
            if (!(n ? C : w).begin(e.pointerId)) return
            const fixed=n&&r.joystickMode!=="dynamic"&&Math.hypot(e.clientX-q.left-q.width/2,e.clientY-q.top-q.height/2)<q.width/2
            T.set(e.pointerId, { x: fixed?q.left+q.width/2:e.clientX, y:fixed?q.top+q.height/2:e.clientY, move:n })
            try {
              A.setPointerCapture(e.pointerId)
            } catch {}
          } else
            (document.pointerLockElement ||
              A.requestPointerLock?.()?.catch(() => {}),
              e.button === 0 && (_.fire = _.tap = !0),
              e.button === 2 && (_.aim = !0))
        }
      },
      D,
    ))
  function j(e) {
    let t = T.get(e.pointerId)
    ;(t?.move && C.end(e.pointerId)
      ? ((_.forward = 0), (_.side = 0))
      : t && !t.move && w.end(e.pointerId),
      T.delete(e.pointerId),
      e.pointerType === `mouse` &&
        (e.button === 0 && (_.fire = !1), e.button === 2 && (_.aim = !1)))
  }
  ;(window.addEventListener(`pointerup`, j, D),
    window.addEventListener(`pointercancel`, j, D),
    A.addEventListener(`lostpointercapture`, j, D),
    window.addEventListener(
      `pointermove`,
      (e) => {
        if (!S) return
        let t = T.get(e.pointerId)
        if (t) {
          if (t.move) {
            let n = dt(
              t.x - e.clientX,
              t.y - e.clientY,
              Math.max(32, Math.min(55, A.clientWidth * 0.07)),
              r,
            )
            ;((_.forward = n.y), (_.side = n.x))
          } else {
            let n = ft((e.clientX - t.x) * 2, (e.clientY - t.y) * 2, r)
            ;(k(n.dx, n.dy), (t.x = e.clientX), (t.y = e.clientY))
          }
        } else
          e.pointerType === `mouse` &&
            (document.pointerLockElement === A || _.fire || _.aim) &&
            k(e.movementX, e.movementY)
      },
      D,
    ),
    window.addEventListener(
      `resize`,
      () => {
        ;((c.aspect = e.clientWidth / e.clientHeight),
          c.updateProjectionMatrix(),
          a.setSize(e.clientWidth, e.clientHeight))
      },
      D,
    ))
  let ee = g.seq,
    M = window.setInterval(() => {
      if (!S) return
      let e = {
        ..._,
        fire: !!(_.fire || _.tap),
        seq: ++ee,
        sprint: v.has(`ShiftLeft`) || _.run || _.forward > 0.93,
        forward: V.clamp(
          _.forward + Number(v.has(`KeyW`)) - Number(v.has(`KeyS`)),
          -1,
          1,
        ),
        side: V.clamp(
          _.side + Number(v.has(`KeyA`)) - Number(v.has(`KeyD`)),
          -1,
          1,
        ),
      }
      moving=Math.abs(e.forward)+Math.abs(e.side)>.2
      if(h.countdown||g.air||g.down||g.car)e.fire=false
      ;(i(e),
        g.hp > 0 &&
          !h.countdown && !g.air&&!g.down&&!g.car&&
          (y.push(e), y.length > 10 && y.shift(), tM(g, e, u.obstacles)),
        (_.tap = _.heal = _.jump = _.reload = !1))
    }, wj * 1e3),
    N = performance.now(),
    te = 0
  function ne(e) {
    if(o&&e-N<100){te=requestAnimationFrame(ne);return}
    let t = Math.min(0.1, (e - N) / 1e3)
    u.coastTick?.(e*.001)
    ;((N = e), (d.value = e * 0.001))
    for (let r of h.players) {
      let i = r.id === n,
        a = i ? g : r,
        o = p.get(a.id)
      o.root.visible = a.hp > 0&&a.air!=="plane"&&!a.car
      let s = new U(a.x, a.y, a.z).sub(o.root.position),
        c = Math.min(1.3, s.length() * 2.7)
      ;(o.root.position.addScaledVector(s, 1 - Math.exp(-t * 19)),
        (o.root.rotation.y = i ? _.yaw : a.yaw),
        aj(o, {
          time: e / 1e3,
          moveSpeed: c,
          isAiming: a.aim,
          isJumping: a.y > 0.01,
          isKnocked:!!a.down,
          pitch: i ? _.pitch : a.pitch,
          isCrouching: a.crouch,
          reload: a.reload / Ej[a.slot].reloadTime,
          heal: a.healing / 2.8,
          fireKick: Math.max(
            0,
            1 - (e - (o.root.userData.lastShot ?? -1e3)) / 145,
          ),
        }))
    }
    const eye=viewer!==n?h.players.find(x=>x.id===viewer)||g:g
    const yaw=eye.car?eye.yaw:eye===g?_.yaw:eye.yaw,pitch=eye.air?-.39:eye.car?-.12:eye===g?_.pitch:eye.pitch
    const origin=p.get(eye.id).root.position.clone()
    origin.y+=eye.crouch?1.12:1.5
    const gaze=new U(Math.sin(yaw),Math.tan(pitch),Math.cos(yaw))
    const back=origin.clone().addScaledVector(gaze,eye.air==='plane'?-29:eye.air?-9:eye.car?-6.5:_.aim?-1.65:-infinityPrefs.distance)
    if(!eye.air&&!eye.car){
     back.x-=Math.cos(yaw)*.57*shoulder;back.z+=Math.sin(yaw)*.57*shoulder
    }
    back.y+=eye.car?1.55:.42
    c.position.lerpVectors(origin,back,eye.air?1:xj(origin,back,u.obstacles,.17))
    c.position.y=Math.max(.24,c.position.y)
    c.fov=V.damp(c.fov,_.aim&&!eye.air&&!eye.car?(infinityPrefs.scope===4?17:infinityPrefs.scope===2?28:39):(r.fieldOfView??64)+(moving&&_.sprint?3:0),14,t)
    c.updateProjectionMatrix()
    const far=origin.clone().addScaledVector(gaze,70)
    const aimAt=origin.clone().lerp(far,Math.max(.035,xj(origin,far,u.obstacles)))
    c.lookAt(eye.air?origin:aimAt)
    c.rotateX(Math.max(0,1-(e-lastPulse)/135)*(_.aim?.0025:.0052))
    if(guide)guide(h,eye,e)
    fx.update(h,g,placing,t,e,moving)
    frameV6(env7);a.render(s,c);te=requestAnimationFrame(ne)
  }
  return (
    (te = requestAnimationFrame(ne)),
    {
      control: _,
      view(id,val){viewer=id;placing=val},flip(){shoulder*=-1},
      receive(e) {
        fx.sync(e)
        const self=m(e)
        if(self?.rifle&&!g.rifle)_.slot=self.slot
        if(self?.car)_.yaw=self.yaw
        if(g.hp&&!self.hp)O()
        for (let t of e.players) {
          let e = h.players.find((e) => e.id === t.id),
            r = p.get(t.id)
          ;(e?.slot !== t.slot && nj(r, Ej[t.slot], 1),
            e &&
              t.shots > e.shots &&
              ((r.root.userData.lastShot = performance.now()),fx.hit(t),t.id===n&&(lastPulse=performance.now()),
              pM.playGunshot(
                Ej[t.slot].category,
                Math.hypot(t.x - g.x, t.z - g.z),
              )),
            t.id === n && e && t.damage > e.damage && pM.playHitmarker(!1))
        }
        if (
          ((g = { ...m(e) }),
          h.round !== e.round &&
            ((y = []), (_.yaw = g.yaw), (_.pitch = 0), (_.slot = g.slot), O()),
          (h = e),
          (y = y.filter((e) => e.seq > g.seq)),
          g.hp&&!g.air&&!g.car&&!g.down&&!e.countdown)
        )
          for (let e of y) tM(g, e, u.obstacles)
      },
      setConnectionActive(e) {
        S !== e && ((S = e), O(), (y = []), (g = { ...m(h) }))
      },
      dispose() {
        ;(clearInterval(M),fx.close(),stopGyro(),
          cancelAnimationFrame(te),
          E.abort(),
          document.pointerLockElement === A && document.exitPointerLock())
        for (let e of p.values()) t7(e)
        ;(ck(s), f.dispose(), l.dispose(), ek(a))
      },
    }
  )
}
