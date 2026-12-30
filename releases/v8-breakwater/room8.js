function oN({ name: e, settings: t, close: n, hero: r, outfit: i }) {
  let a = CM(),
    o = iN(
      typeof window > `u` ? null : TM(window.location, a, window.__apexOffline),
    ),
    s = o.state.account?.id,
    c = _.useRef(null),
    l = _.useRef(``),
    u = _.useRef(null),
    d = _.useRef(null),
    [f, p] = _.useState(``),
    [m, h] = _.useState(``),
    [g, v] = _.useState(),
    [y, b] = _.useState(`Connecting…`),
    [x, S] = _.useState(),
    [C, w] = _.useState([]),
    [T, E] = _.useState(),
    [D, O] = _.useState(`connecting`),
    k = D === `connected` && !o.busy && o.state.phase !== `checking`,
    [A, j] = _.useState(!1),
    ee = _.useRef(new st()),
    M = D === `unavailable`,
    N = (e, t = {}) => c.current?.send(e, t) ?? !1
  _.useEffect(() => {
    if (
      (O(`connecting`),
      b(`Connecting…`),
      S(void 0),
      v(void 0),
      p(``),
      w([]),
      E(void 0),
      o.state.phase === `checking`)
    ) {
      b(`Checking account server…`)
      return
    }
    if (!a) {
      ;(O(`unavailable`),
        b(`Open Start-Online.cmd from the V8 kit for online play.`))
      return
    }
    j(!0)
    let t = yM(wM(a, window.location.host), [
        () => window.sessionStorage,
        () => window.localStorage,
      ]),
      n = new bM({
        endpoint: a,
        identity: { name: e, hero: r, outfit: i },
        token: t,
        account: !!s,
        onStatus: (e) => {
          ;(O(e),
            e !== `connected` &&
              (d.current?.setConnectionActive(!1),
              ee.current.reset(),
              S(void 0),
              document.pointerLockElement &&
                u.current?.contains(document.pointerLockElement) &&
                document.exitPointerLock()),
            b(
              {
                connecting: `Connecting…`,
                syncing: `Restoring room state…`,
                connected: `Connected`,
                reconnecting: `Connection lost. Reconnecting…`,
                unavailable: `Online arena unavailable. A live arena server is required.`,
              }[e],
            ))
        },
        onMessage: (e) => {
          e.type === `welcome`
            ? (p(e.id),
              w(Array.isArray(e.leaders) ? e.leaders : []),
              E(e.rank),
              e.rejoined || v(void 0))
            : e.type === `pong`
              ? Number.isFinite(e.time) &&
                sample8(Math.max(0, Math.round(performance.now() - e.time)))
              : e.type === `error`
                ? (b(e.message),toast(e.message))
                : e.type === `left`
                  ? (v(void 0),
                    w(Array.isArray(e.leaders) ? e.leaders : []),
                    E(e.rank),
                    b(`Connected`))
                  : e.type === `rating`
                    ? (w(Array.isArray(e.leaders) ? e.leaders : []), E(e.rank))
                    : e.type === `state` &&
                      (e.phase === `playing` &&
                        l.current === e.code &&
                        d.current?.receive(e),
                      v(e))
        },
      })
    return (
      (c.current = n),
      n.start(),
      () => {
        ;(n.stop(), (c.current = null))
      }
    )
  }, [a, o.state.phase, s])
  let te = () => {
      ;(v(void 0), S(void 0), b(`Connecting…`), c.current?.start())
    },
    ne = g?.phase === `playing` && !M
  ;(_.useEffect(() => {
    if (ne && u.current && g && g.players.some((e) => e.id === f))
      return (
        pM.startMatchAmbience(),
        (d.current = mM(u.current, g, f, t, (e) => N(`input`, { input: e }),N)),
        (l.current = g.code),
        d.current.setConnectionActive(k),
        () => {
          ;(d.current?.dispose(),
            (d.current = null),
            (l.current = ``),
            pM.startLobbyAmbience())
        }
      )
  }, [ne, f, g?.code]),
    _.useEffect(() => {
      ;(d.current?.setConnectionActive(k), (k && ne) || ee.current.reset())
    }, [k, ne]))
 const [mode,choose]=_.useState('duel'),[info,tell]=_.useState(''),timer=_.useRef(null),last=_.useRef(),[jit,J]=_.useState(0),[preview,pre]=_.useState(false),[spect,watch]=_.useState(0)
 function sample8(ms){if(last.current!=null){const delta=Math.abs(ms-last.current);J(j=>Math.round(j*.7+delta*.3))}last.current=ms;S(ms)}
 function toast(s){tell(s);clearTimeout(timer.current);timer.current=setTimeout(()=>tell(''),1850)}
 const me=g?.players.find(p=>p.id===f),touch=t.controlScheme==='touch'||t.controlScheme==='auto'&&navigator.maxTouchPoints>0
 const H=_.createElement,B=(label,fn,cls='',off=false,attrs={})=>H('button',{type:'button',className:cls,disabled:off,onClick:fn,...attrs},label)
 const ping=H('small',{className:'ping8'},k?'● '+(x??'–')+' ms   ±'+jit:y)
 const leave=()=>k?N('leave'):n()
 const cmd=op=>{
  if(!k)return
  if(op==='wall'&&pad8.preview&&!preview){pre(true);return}
  if(op==='wall')pre(false)
  N(op)
 }
 _.useEffect(()=>{pre(false);watch(0)},[ne,g?.round])
 _.useEffect(()=>{
   if(!ne)return
   function key(e){
    if(e.repeat||!k)return
    const code=t.bindings?.[e.code]??e.code
    if(code==='KeyQ'||code==='KeyG')cmd('wall')
    if(code==='KeyX')d.current?.flip()
    if(code==='KeyZ')infinitySet('scope',[1,2,4])
    if(code==='KeyV')infinitySet('distance',[2.6,3.15,4])
    if(code==='KeyF')cmd('use')
    if(code==='Escape')pre(false)
    if(code==='Space'&&me?.air)cmd('drop')
   }
   window.addEventListener('keydown',key)
   return ()=>window.removeEventListener('keydown',key)
 },[ne,k,preview,me?.air])
 const menu=()=>{
  let body
  if(g){
   const host=g.host===f,done=g.phase==='finished',rule=modes8[g.mode],num=g.players.length,enough=g.mode==='duel'?num>=2&&num%2===0:g.br?num>=rule[1]*2&&num%rule[1]===0:num===8,ready=g.players.every(p=>p.ready&&p.connected)
   const copy=async()=>{try{await navigator.clipboard.writeText(g.code);toast('Copied')}catch{getSelection()?.selectAllChildren(document.querySelector('.code8'));toast('Select and copy the code')}}
   body=H('div',{className:'wait8'},
    H('div',{className:'row8'},H('h2',{className:'code8'},done?(g.winner==='Draw'?'Draw':g.winner+' wins')+(g.br?'':' · '+g.score.Amber+' – '+g.score.Cyan):g.quick?'Finding opponent…':'Room '+g.code),!done&&!g.quick&&B('Copy code',copy)),
    H('span',{},rule[0]+' · '+num+'/'+(g.quick?2:rule[2])+(g.br?' · Kestrel Key':' · First to '+g.target)),
    H('div',{className:'roster8'},g.players.map(p=>H('div',{className:'row8',key:p.id},H('b',{style:{color:p.team==='Amber'?'#ffca77':'#95e8ff'}},p.team),p.name+(p.id===f?' · You':''),done?p.kills+' KO · '+p.damage+' DMG':!p.connected?'Offline':p.ready?'✓ Ready':'Waiting'))),
    !done&&!host&&!g.quick&&B(me?.ready?'Unready':'Ready',()=>N('ready',{value:!me?.ready}),'gold8',!k),
    !done&&host&&!g.quick&&B('Start round',()=>N('start'),'gold8',!k||!enough||!ready),
    done&&host&&!g.quick&&B('Rematch',()=>N('rematch'),'gold8',!k),
    B(done?'Back to arena':'Leave room',leave),!done&&!g.quick&&H('small',{},!enough?g.br?'Fill at least two teams of '+rule[1]:g.mode==='cs'?'8 players required':'Invite an even number of players':!ready?'Waiting for ready checks':'Both sides ready'))
  }else if(!a||M)body=H('div',{className:'wait8'},H('p',{},a?'Server unavailable':'Launch Start-Online.cmd from the V8 kit to play with friends.'),a&&B('Retry',te),B('Practice',n,'gold8'),B('Custom HUD',studio8))
  else body=H('main',{className:'lobby8'},
   H('section',{},H('div',{className:'modes8'},Object.entries(modes8).map(([key,arr])=>B(arr[0],()=>choose(key),mode===key?'selected8':'',false,{key,'aria-pressed':mode===key}))),
    B('Create private room',()=>N('create',{mode}),'gold8',!k),
    H('form',{className:'join8',onSubmit:e=>{e.preventDefault();if(k&&m.length===6)N('join',{code:m})}},H('input',{placeholder:'Room code','aria-label':'Room code',value:m,maxLength:6,onChange:e=>h(e.target.value.toUpperCase().replace(/[^A-F0-9]/g,''))}),H('button',{disabled:!k||m.length!==6},'Join')),
    B('Quick duel',()=>N('quick'),'quick8',!k),B('Custom HUD',studio8),H('small',{},s?'Signed in':'Guest · Play with a friend')),
   H('div',{},H(aN,{...o}),H(infinityProfile,{account:s}),C.length>0&&H('details',{},H('summary',{},'Duel wins'),C.map(p=>H('div',{key:p.name},p.name+' · '+p.wins)))))
  return H('article',{className:'room8'},H('header',{className:'row8'},H('h2',{},'Arena'),ping,B('Lobby',()=>{if(g&&k)N('leave');n()})),body)
 }
 const play=()=>{
  const P=d.current?.control,peers=g.players.filter(p=>p.hp&&!p.down&&(p.team===me.team||g.mode==='solo')),eye=me.hp?me:peers[spect%peers.length]
  d.current?.view(eye?.id||me.id,preview)
  const fire=(left=false)=>{
   function end(e,cancel=false){if(ee.current.end(e.pointerId)&&P){P.fire=false;if(cancel)P.tap=false}}
   return H('button',{style:padStyle8(left?'left':'fire',t),className:'fire8','aria-label':left?'Left fire':'Fire',disabled:!k,
    onPointerDown:e=>{if(!P||!ee.current.begin(e.pointerId))return;try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}e.currentTarget.xy=[e.clientX,e.clientY];P.fire=P.tap=true;buzz8()},
    onPointerMove:e=>{const q=e.currentTarget.xy;if(!q||!P||!ee.current.owns(e.pointerId))return
      const move=ft(e.clientX-q[0],e.clientY-q[1],t),rate=.0027*t.sensitivity*gain8(P.aim,'',true)
      P.yaw-=move.dx*rate;P.pitch=V.clamp(P.pitch-move.dy*rate,-.83,.83);q[0]=e.clientX;q[1]=e.clientY},
    onPointerUp:e=>end(e),onPointerCancel:e=>end(e,true),onLostPointerCapture:e=>end(e)},v7Icon('fire'))
  }
  const pad=name=>{
   const hold=name==='scope'&&pad8.hold
   const up=e=>{if(hold&&P&&e.currentTarget.pid===e.pointerId){P.aim=false;e.currentTarget.pid=null}}
   function press(e){
    if(!P)return
    if(hold){e.currentTarget.pid=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);P.aim=true}
    else if(name==='scope')P.aim=!P.aim
    else if(name==='run')P.run=!P.run
    else if(name==='crouch')P.crouch=!P.crouch
    else if(name==='barrier')cmd('wall')
    else if(name==='medkit')P.heal=true
    else P[name]=true
   }
   const utility=name==='barrier'||name==='medkit',count=name==='barrier'?me.walls:me.meds
   const label=name==='barrier'?'GLOO WALL':name==='medkit'?'MEDIKIT':name==='jump'?'JUMP':name==='run'?'RUN':null
   return H('button',{key:name,className:name==='barrier'?'wall83':name==='medkit'?'med83':'', 'aria-label':layout8[name][2],disabled:!k||utility&&!count,style:padStyle8(name,t),onPointerDown:press,onPointerUp:up,onPointerCancel:up,onLostPointerCapture:up,'aria-pressed':!!(name==='scope'&&P?.aim||name==='run'&&P?.run||name==='crouch'&&me.crouch)},utility?H(_.Fragment,{},H('span',{className:'onlineLabel83'},label),H('span',{className:'onlineCount83'},count)):H(_.Fragment,{},name==='run'?'»':v7Icon(name),label&&H('span',{className:'onlineLabel83'},label)))
  }
  const outside=g.br&&!me.air&&Math.hypot(me.x-g.zx,me.z-g.zz)>g.zone,clock=Math.ceil(g.remaining)
  const hint=me.car?'Exit':me.revive?'Reviving':g.players.some(q=>q.team===me.team&&q.down&&q.hp&&dist8(q,me)<3)?'Revive':g.supply&&!g.supply.open&&!g.supply.height&&dist8(me,g.supply)<3.5?'Claim supply':g.loot?.some(a=>dist8(me,a)<3.5)?'Loot':g.vehicles?.some(a=>!a.driver&&dist8(me,a)<4)?'Drive':null
  const radius=g.br?88:39,spot=q=>({left:50-q.x*48/radius+'%',top:50-q.z*48/radius+'%'})
  const hit=g.events.filter(v=>g.frame-v.at<19&&v.from===me.id).at(-1)
  const nm=id=>g.players.find(p=>p.id===id)?.name||''
  return H('div',{className:'battle8'},
    g.br?H(infinityRadar,{g,me}):H('div',{className:'radar8'},g.br&&H('div',{style:{width:96*g.zone/88+'%',height:96*g.zone/88+'%'}}),g.br&&g.vehicles.map(v=>H('i',{style:spot(v),key:v.id})),g.players.filter(p=>p.hp&&p.team===me.team).map(q=>H('span',{style:{...spot(q),background:q.id===f?'#ffbd5a':'#61dec6'},key:q.id}))),
    H('div',{className:'mates8'},g.players.filter(q=>q.team===me.team&&q.id!==f).map(p=>H('div',{key:p.id},p.name,H('meter',{max:200,value:p.hp})))),
    H('div',{className:'score8'},H('b',{},g.br?g.players.filter(p=>p.hp).length+' alive':g.score.Amber),!g.br&&H('small',{},'R'+g.round),g.buy?'Buy '+Math.ceil(g.buy)+'s':g.countdown?Math.ceil(g.countdown):Math.floor(clock/60)+':'+String(clock%60).padStart(2,'0'),H('b',{},g.br?'◉ '+Math.ceil(g.zone)+'m':g.score.Cyan)),
    P?.aim&&infinityPrefs.scope>1&&!me.car&&!!me.hp&&H('div',{className:'infScope'}),
    !!me.hp&&!g.buy&&!me.car&&!me.air&&H('div',{className:'infLens'},B(infinityPrefs.scope+'×',()=>infinitySet('scope',[1,2,4]),'',false,{'aria-label':'Change magnification'}),B(infinityPrefs.distance===4?'Far':infinityPrefs.distance===2.6?'Near':'Mid',()=>infinitySet('distance',[2.6,3.15,4]),'',false,{'aria-label':'Camera distance'})),
    H('div',{className:'end8'},ping,B('Leave',leave)),
    !!me.hp&&!me.air&&H('div',{className:'ammo8'},B((me.slot?'M500':'M4A1')+'  '+me.ammo[me.slot]+'/'+me.reserve[me.slot],()=>{if(me.rifle&&P)P.slot=1-me.slot;else toast('Find or buy a rifle')},'',!k,{'aria-label':'Swap'}),B('⇄',()=>d.current?.flip(),'',false,{'aria-label':'Switch shoulder'})),
    H('div',{className:'feed8','aria-label':'Recent eliminations'},g.events.filter(v=>v.ko&&g.frame-v.at<90).slice(-2).map(v=>H('div',{key:v.id,className:'hud83-feed-line',title:nm(v.from)+' → '+nm(v.to)},H('span',{},nm(v.from)),H('span',{className:'hud83-feed-arrow','aria-hidden':true},'›'),H('span',{},nm(v.to))))),
    !me.air&&!g.buy&&H('div',{className:'cross8'},hit?'×':'+',hit&&H('small',{},(hit.fracture?'Armor break · ':'')+(hit.head?'Head ':'')+hit.n)),
    H('div',{className:'online-health life8'},'HP '+me.hp+(me.vest?' · Armor '+me.vest:''),H('meter',{max:200,value:me.hp}),me.reload>0&&H('progress',{max:Ej[me.slot].reloadTime,value:Ej[me.slot].reloadTime-me.reload})),
    (!k||outside||me.down>0||me.healing>0||me.revive>0)&&H('div',{className:'warn8'},!k?'Reconnecting…':me.down?'Down · '+Math.ceil(me.down):outside?'Outside zone':me.revive?'Revive '+Math.ceil(me.revive):'Heal '+Math.ceil(me.healing)),
    !me.hp&&H('div',{className:'spec8'},eye?B('Watching '+eye.name+' ›',()=>watch(z=>z+1)):'Eliminated'),
    g.buy>0&&H('div',{className:'buy8'},H('b',{},'₹ '+me.cash),Object.entries(shop8).map(([item,[label,cost]])=>B(label+' · '+cost,()=>N('buy',{item}),'',!!(cost>me.cash||item==='vest'&&me.vest||item==='rifle'&&me.rifle),{key:item}))),
    !!me.air&&me.air!=='chute'&&B(me.air==='plane'?'Jump':'Open',()=>cmd('drop'),'drop8 gold8',g.countdown>0),
    !!me.hp&&!me.down&&!g.buy&&touch&&H('div',{className:'online-touch-actions'},H('div',{className:'v7-stick',style:padStyle8('joystick',t)}),!me.air&&!me.car&&H(_.Fragment,{},['scope','jump','crouch','run','reload','barrier','medkit'].map(pad),fire(),(pad8.left==='always'||pad8.left==='scoped'&&P?.aim)&&fire(true))),
    !!me.hp&&!me.air&&!me.down&&!g.buy&&H('div',{className:'tools8'},!touch&&!me.car&&B('Gloo Wall '+me.walls,()=>cmd('wall'),preview?'gold8':'',!me.walls,{'aria-label':'Ice wall (Gloo Wall)'}),!touch&&!me.car&&B('Medikit '+me.meds,()=>{if(P)P.heal=true},'',!me.meds,{'aria-label':'Heal (Medikit)'}),!touch&&!me.car&&B('Jump',()=>{if(P)P.jump=true},'',!k,{'aria-label':'Jump'}),preview&&B('Cancel',()=>pre(false)),hint&&B(me.car?'Exit vehicle':hint,()=>cmd('use'),me.car?'hud83-exit':'gold8',false,me.car?{'aria-label':'Exit vehicle'}:{})))
 }
 return H('section',{className:'arena arena8 fixed inset-0 z-50 grid place-items-center'},H('div',{ref:u,className:'absolute inset-0'}),ne&&me?play():menu(),info&&H('div',{className:'warn8'},info))
}
