from pathlib import Path
def upgrade(s):
    def edit(a,b,n=1):
        nonlocal s
        assert s.count(a)==n,(a,s.count(a))
        s=s.replace(a,b)
    def section(a,b,replacement):
        nonlocal s
        i=s.index(a)
        j=s.index(b,i)
        s=s[:i]+replacement+s[j:]
    edit('APEX FIRE / V6','APEX FIRE / V7')
    edit('Alpine / V6','Monsoon / V7')
    edit('V6 Alpine','V7 Monsoon',2)
    edit('`F8`&&!e.repeat){e.preventDefault(),this.saveFrame()', '`F7`&&!e.repeat){e.preventDefault(),this.saveFrame()')
    edit('Save scene as PNG · F8','Save scene as PNG · F7')
    edit('wn=tW(e.mode,e.phase,e.bannerText)','wn=v7Notice(tW(e.mode,e.phase,e.bannerText))')
    edit('`R`,e.round,` · `,n.phaseText','`R`,e.round,n.phaseText?` · `:``,n.phaseText')
    edit('`LIVE ROUND`','``')
    edit('`RADAR`','``')
    edit('e.kills,` · `,e.damageDealt,` DMG`','e.kills')
    edit('"data-hud-protected":`autofire`','"data-hud-protected":`autofire`,"aria-label":"Auto fire","aria-pressed":!!e.autoFire')
    section('Q.jsx(`span`,{className:`sm:hidden`,children:e.autoFire?',']}),Q.jsx(`button`,{type:`button`,onClick:()=>O(e=>!e)', 'v7Icon("auto")')
    edit('sn(t,n.opacity)','sn(t,e==="fire"?.91:n.opacity)')
    edit('sn(pe[k],n.opacity)','sn(pe[k],k==="fire"?.91:n.opacity)',2)
    edit('this.touchFire=e&&!this.paused&&!this.overlay','''const was=this.touchFire;this.touchFire=!!e&&!this.paused&&!this.overlay;
      if(this.touchFire&&!was&&this.phase==="active"&&!this.player.vehicleId){this.fireWeapon(this.player);this.emitHud(true)}''')
    edit('Q.jsx(iL,{"aria-hidden":`true`}),Q.jsx(`small`,{children:`FIRE`})','v7Icon("fire"),Q.jsx(`small`,{children:`FIRE`})')
    for control,label in [('jump','Jump'),('crouch','Crouch'),('scope','Aim'),('reload','Reload')]:
        edit('"data-hud-control":`'+control+'`,"data-hud-selected":','"data-hud-control":`'+control+'`,"aria-label":"'+label+'","data-hud-selected":')
    edit('hidden sm:flex flex-col gap-1 w-44`,children:e.teammates.map','v7-squad hidden sm:flex flex-col gap-1 w-44`,children:e.teammates.map')
    edit('t.name,` · `,Math.round(Math.hypot(e.playerPos.x-t.x', 't.name.split("|")[0].trim(),` · `,Math.round(Math.hypot(e.playerPos.x-t.x')
    edit('`BOT · `+(this.config.allies?.[t-1]?.name??g[t-1])','`BOT · `+(this.config.allies?.[t-1]?.name??["Riya","Rex","Karan"][t-1])')
    for control in ["CROUCH","JUMP","RELOAD"]:
        pos=s.index('Q.jsx(`small`,{children:`'+control+'`})')
        start=s.rindex("Q.jsx(",0,pos)
        assert pos-start<80
        s=s[:start]+'v7Icon("'+control.lower()+'"),'+s[pos:]
    # Use the same floor materials in local and networked play.
    edit('walk.rotation.x=-Math.PI/2;walk.position.y=.019;', 'walk.rotation.x=-Math.PI/2;walk.position.y=.019;v7Surface(root,walk,.019,false);')
    edit('color:0x7590a6,metalness:.38,roughness:.23})}', 'color:0x90a8b9,metalness:.19,roughness:.32});v7Surface(group,ground,0,true)}')
    edit('this.setupMatch(),this.attachEvents()', 'v7Weather(this),this.setupMatch(),this.attachEvents()')
    edit('d8(s,Tj);let p=new Map;', '''d8(s,Tj);
      const env7={scene:s,world:u,camera:c,renderer:a,isSoftwareGl:o,config:r};
      monsoon(env7);v7Weather(env7);let p=new Map;''')
    edit('detailed:!1,contactShadowTex:l.contactShadow','detailed:r.graphicsPreset!=="low",contactShadowTex:l.contactShadow')
    edit('a.render(s,c),te=requestAnimationFrame(ne)','frameV6(env7),a.render(s,c),te=requestAnimationFrame(ne)')
    edit('_.aim?-2:-3.5','_.aim?-1.76:-2.74')
    edit('e.button===0&&(_.fire=!0)','e.button===0&&(_.fire=_.tap=!0)')
    edit('..._,seq:++ee','..._,fire:!!(_.fire||_.tap),seq:++ee')
    edit('_.heal=_.jump=_.reload=!1','_.tap=_.heal=_.jump=_.reload=!1')
    edit('Object.assign(_,{fire:!1,aim:!1','Object.assign(_,{tap:!1,fire:!1,aim:!1')
    edit('P&&(P.fire=!0)}},onPointerUp:ae','''e.currentTarget._v7=[e.clientX,e.clientY];if(P)P.tap=P.fire=true}},
      onPointerMove:e=>{if(ee.current.owns(e.pointerId)&&P){const xy=e.currentTarget._v7;if(!xy)return;
       const shift=ft(e.clientX-xy[0],e.clientY-xy[1],t);
       P.yaw-=shift.dx*.0027*t.sensitivity;P.pitch=V.clamp(P.pitch-shift.dy*.0027*t.sensitivity,-.83,.83);
       xy[0]=e.clientX;xy[1]=e.clientY}},onPointerUp:ae''')
    edit('onPointerCancel:ae,onLostPointerCapture:ae,children:`Fire`','onPointerCancel:e=>{if(P)P.tap=false;ae(e)},onLostPointerCapture:ae,style:v7Layout(t,"fire"),children:v7Icon("fire")')
    start=s.index('online-touch-actions absolute')
    end=s.index('onPointerDown:',start)
    before=after=s[start:end]
    for label in ['Jump','Crouch','Aim','Reload']:
        key=label.lower() if label!='Aim' else 'scope'
        after=after.replace('children:`'+label+'`','"aria-label":"'+label+'",style:v7Layout(t,"'+key+'"),children:v7Icon("'+key+'")')
    edit(before,after.replace('children:[Q.jsx(`button`','children:[Q.jsx("div",{className:"v7-stick",style:v7Layout(t,"joystick"),"aria-hidden":"true"}),Q.jsx(`button`'))
    edit('`Starting in `+Math.ceil(g.countdown)','Math.ceil(g.countdown)')
    edit('re.team+` team`','``')
    edit('`Eliminated · Wait for next round`','`Eliminated`')
    edit('`Mill Yard · First team to win two rounds. Ranked quick duel pairs two online players; private rooms are casual and do not change rating.`','`Monsoon Docks · First to 2 · 2–8 players`')
    edit('`Ranked quick duel`','`Quick duel`')
    edit('g.players.length<2||!k','g.quick||g.players.length<2||!!(g.players.length%2)||!k')
    edit('`Room `+g.code','g.quick?"Quick duel":`Room `+g.code')
    edit('`Waiting for players. Share the code with players on this server. On mobile, drag left to move and right to look.`','g.quick?"Finding opponent…":"Share the code. Start with equal teams."')
    edit('`Leaderboard`','`Duel wins`')
    edit('e.wins,` wins · `,e.rankedMatches??0,` ranked`','e.wins,` wins · `,e.matches,` played`')
    edit('xM(e.rating??1e3,e.rankedMatches??0),Q.jsx(`small`,{className:`block`,children:e.rating??1e3})','e.kills,` KOs`')
    edit('`Google sign-in is unavailable until the server has a configured OAuth client.`','null')
    edit('Account verified. Your online rating belongs to this account.', 'Signed in.')
    edit('Your online arena rating follows this account. Local cosmetics, currency and bot progress stay on this device.', 'Duel wins are saved here. Practice progress stays on this device.')
    edit('Use a separate username and password to keep your online arena identity. Guest online play does not require an account.', 'Play as a guest below or sign in to keep your wins.')
    edit('ONLINE PROFILE · SERVER AUTHENTICATION','PLAYER PROFILE')
    section('Account sign-in is unavailable on this build.', '`})', 'Use the V7 server for account play.')
    section('Handles: 3–20 letters, digits or underscores.', '`})','Handle 3–20 letters, numbers or _. Password 10–128 characters. No password recovery.')
    edit('relative w-[min(94vw,530px)] p-6 max-h-[94dvh]', 'v7-rooms relative w-[min(94vw,530px)] p-6 max-h-[94dvh]')
    edit('`Online arena`','`Arena`')
    edit('`No completed games yet.`','`No duels yet`')
    edit('`Online & account`','window.__apexOffline?`Online setup`:`Play online`')
    edit('This static release has no live arena server. Local bot matches are available.','Open Start-Online.cmd from the V7 kit for online play.')
    edit('Online rooms are not available on this connection. Your local bot matches still work. ','Offline practice available. ')
    return Path('touch.js').read_text()+'\n'+Path('weather.js').read_text()+'\n'+s
