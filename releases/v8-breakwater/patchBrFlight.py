"""Apply after Sonata in the V9 release pipeline. Standalone static rebuild
also works with the unmodified production JS as input."""
from pathlib import Path as P

def upgradeBrFlight(s):
    def edit(old,new):
        nonlocal s
        if s.count(old)!=1: raise ValueError((old,s.count(old)))
        s=s.replace(old,new)
    edit("skill:[40,77,'Skill']","skill:[40,77,'Skill'],flight:[34,48,'BR Flight']")
    edit("'bag','bandage','skill'].includes(k)","'bag','bandage','skill','flight'].includes(k)")
    edit("'bandage','skill','left']","'bandage','skill','left','flight']")
    edit('KeyV:`Bandage`','KeyV:`Bandage`,KeyT:`BR Flight`')
    edit('this.keys.add(t),t===`Digit1`','this.keys.add(t),t===`KeyT`?brToggleWing(this):t===`Digit1`')
    edit('this.showBanner(`LANDED · LOOT WEAPONS & GEAR!`,2.2)','this.showBanner(`LANDED · FLIGHT READY`,1.7),brLoadWings(this,this.player,brWingState(this.player))')
    # Permit looking down from cruising height on mouse and touch.
    for delta in ('e.movementY*t','t*n'):
        pitch='this.player.pitch=Math.max(-.72,Math.min(.68,this.player.pitch-'+delta+'))'
        edit(pitch,pitch.replace('-.72','brFlying(this.player)?-1.32:-.72'))
    edit('stepPlayer(e,t){','stepPlayer(e,t){if(brWingStep(this,e,t)){if(!e.vehicleId&&!e.knocked&&(this.keys.has(`MouseLeft`)||this.touchFire||this.second8||this.autoFire&&this.hasAutoFireTarget(e)))this.fireWeapon(e);return}')
    edit('if(n.parachute?.visible){','if(n.isPlayer&&this.br)brWingPose(this,n,t);if(n.parachute?.visible){')
    edit('let c=i.vehicleId?5.95:i.isAiming?1.73:2.66,l=i.vehicleId?2.29:i.isCrouching?1.35:1.78,u=i.vehicleId?0:this.shoulder*(i.isAiming?.88:1.34)', 'let flightView=i.isAiming?0:(i.brWing?.blend||0),c=i.vehicleId?5.95+flightView*3.35:i.isAiming?1.73:2.66+flightView*2.75,l=i.vehicleId?2.29+flightView*1.55:i.isCrouching?1.35:1.78+flightView*.94,u=i.vehicleId?0:this.shoulder*(i.isAiming?.88:1.34+flightView*.94)')
    edit('this.config.onHudUpdate(c)}getStatsSummary()', 'if(this.br)c.wing=brWingHud(this,t);this.config.onHudUpdate(c)}getStatsSummary()')
    edit('children:[er&&Q.jsx(sW,{mode:En})','children:[!a&&!b&&!g&&!D&&e.wing&&brWingButton(e,t,p,y("KeyT")),er&&Q.jsx(sW,{mode:En})')
    for anchor in ['deployGlooWall(e){','pickupLoot(e,t){']:
        edit(anchor,anchor+'if(brFlying(e))return;')
    edit('if(t.driverId||(t.speed*=Math.exp(-5*e)),Math.abs(t.speed)>.1){','if(t.wingFall){brFallRide(this,t,e);continue}if(!t.wingAir&&(t.driverId||(t.speed*=Math.exp(-5*e)),Math.abs(t.speed)>.1)){')
    edit('dismount(e,t=!1){','dismount(e,t=!1){if(e.brWing?.ride){if(!t)return false;brDetachRide(this,e);return true}')
    edit('handleInteract(){','handleInteract(){if(brFlying(this.player)){const s=this.player.brWing;if(s.ride){s.mode="land";s.exit=true}return}')
    edit('Math.abs(mount.speed||0)*.017','Math.min(11,Math.abs(mount.speed||0))*.017')
    edit('trailStride(mount.speed)','trailStride(mount.wingAir?0:mount.speed)')
    edit('const d=game.drift, speed=Math.abs(vehicle.speed)','const d=game.drift, speed=vehicle.wingAir?0:Math.abs(vehicle.speed)')
    edit('if(t.health>0&&!t.driverId&&t.position.distanceTo(e.position)<4.2)','if(!t.wingFall&&t.health>0&&!t.driverId&&t.position.distanceTo(e.position)<4.2)')
    for anchor in ['dropBackpackItem(e){','triggerCrouch(){']:
        edit(anchor,anchor+'if(brFlying(this.player))return;')
    for anchor in ['findNearbyVehicle(e){','findNearbyLootSpot(e){','findNearbyKnockedTeammate(e){']:
        edit(anchor,anchor+'if(brFlying(e))return null;')
    edit('this.player.isCrouching=!this.player.isCrouching:t===`KeyX`','this.triggerCrouch():t===`KeyX`')
    # Keep the plane and optical scope views independent.
    a=s.index('let flightView=i.isAiming?0:')
    b=s.index('combatLens(this,i,e)',a)+len('combatLens(this,i,e)')
    s=s[:a]+'fieldView(this,i,e)'+s[b:]
    edit('s=i.isAiming?a.adsFov:i.vehicleId?68:this.config.fieldOfView??64;', 's=i.isAiming?a.adsFov:(i.vehicleId?68:this.config.fieldOfView??64)+(i.brWing?.blend||0)*6;')
    edit('this.trauma*this.trauma*.22*(this.config.shake??1)','this.trauma*this.trauma*.11*(this.config.shake??1)')
    edit('let{sun:o}=d8(this.scene,t.mapId);','let{sun:o,hemi:skyFill}=d8(this.scene,t.mapId);skyFill.intensity*=1.23;fieldLight(this);')
    edit('this.aimRay(e,n.range,a,o);','this.aimRay(e,n.range,a,o);fieldShot(this,e,n.category,a,o);')
    edit('this.brass?.step(e);','this.brass?.step(e);fieldFX(this,e);')
    edit('this.brImpact87?.close();','closeFieldFX(this);this.brImpact87?.close();')
    edit('this.spawnSparks(o,s?`#ef4444`:`#fde047`,3)', 'this.spawnSparks(o,s?`#b34d3e`:`#ffd29a`,3),!s&&a<t.range&&fieldPuff(this,o,!!l)')
    edit('if(e&&this.br){n=brCombatDamage87(n,true);','if(e&&(this.br||this.isClashMode())){if(this.br)n=brCombatDamage87(n,true);if(t!==this.player)t.flinchAt=this.stepTime;')
    edit('if(n.isPlayer&&this.br)brWingPose', 'if(n.flinchAt!=null&&!n.knocked&&!n.vehicleId&&i&&t-n.flinchAt<.23){const recoil=Math.sin((t-n.flinchAt)*13.65);n.rig.torso.rotation.x-=recoil*.14;n.rig.head.rotation.z+=recoil*.08;n.rig.visualPose?.()}if(n.isPlayer&&this.br)brWingPose')

    edit('infinitySound.sync(this);','infinitySound.sync(this);fieldPreload(this);')
    edit('l=this.cueBuffers.get(c);if(!l){','voice=fieldVoices[e],sample=voice&&this.fieldBank?.[voice[0]],l=sample||this.cueBuffers.get(c);if(!this.fieldBank)fieldPreload(this);if(!l){')
    edit('u.buffer=l;let d=i.createBiquadFilter();','u.buffer=l;if(sample)u.playbackRate.value=voice[1]*[1,.982,1.017,.995,1.009][s];let d=i.createBiquadFilter();')
    edit('u.start(i.currentTime)}playHitmarker','u.start(i.currentTime+Math.min(.23,a/343))}playHitmarker')
    edit('playReload(){let e=this.effectContext();if(!e)return;', 'playReload(){let e=this.effectContext();if(!e||fieldReload(this,e))return;')
    edit('i>.1&&e.isGrounded&&(e.lastFoot??0)<this.stepTime&&this.phase===`active`&&(footFoley(pM,this.config.mapId,e.position.y,a),e.lastFoot=this.stepTime+(a?.26:.38)),','')
    edit('moveSpeed:n.vehicleId?0:e,terrain85:', 'moveSpeed:n.vehicleId?0:n.isPlayer?fieldPace(this,n,e):e,terrain85:')
    edit('fireKick:n.fireKick})}if(n.flinchAt', 'fireKick:n.fireKick});if(n.isPlayer)fieldHeel(this,n)}if(n.flinchAt')
    # Keep the IK stride linked to travel while making room for a longer
    # airborne phase at sprint speed and softening the double support transition.
    edit('const duty=.635-.255*jogging-.10*sprint+.035*kneel','const duty=.61-.28*jogging-.09*sprint+.008*kneel')
    edit('(.76+.13*metres+.35*jogging+.25*sprint)','(.74+.115*metres+.32*jogging+.12*sprint)')
    edit('const targetCounter=-hipYaw*(.63-.30*D)','const targetCounter=-hipYaw*(.82-.32*D)')
    edit('previous.torsoYaw=previous.counter;', '''const turn=Number.isFinite(previous.facing)?rig.root.rotation.y-previous.facing:0
 previous.facing=rig.root.rotation.y
 const bank=weight*fieldClamp9(Math.atan2(Math.sin(turn),Math.cos(turn))/Math.max(.001,step),-3,3)*.038
 previous.bank=(previous.bank||0)+(bank-(previous.bank||0))*(1-Math.exp(-9*step))
 previous.torsoYaw=previous.counter;''')
    edit('previous.torsoRoll=-hipRoll*.68','previous.torsoRoll=-previous.bank*(1-.78*D)-s*.062*weight-hipRoll*.68')
    edit('let j=Math.max(m,h,g.draw);','''let j=Math.max(m,h,g.draw);
    if(!o&&!j){const w=human9.weight*(1-D),run=human9.sprint*w;
    A.position.x+=human9.armSwing*.023*w;A.position.y-=run*.056;
    A.rotation.z-=run*.17;A.rotation.y+=human9.armSwing*w*.087}''')

    edit('n.rig.root.rotation.y=n.yaw);let r=n.position.distanceTo', 'n.rig.root.rotation.y=n.yaw);travelStance(n,t,e);let r=n.position.distanceTo')
    edit('return {x:path*strafe','return {duty:q.duty,x:path*strafe')
    edit('let y=.119*Math.cos(foot.toe)+foot.clearance',''';[x,z]=plantFoot(rig,side,x,z,foot,speed,phase,human)
  let y=.119*Math.cos(foot.toe)+foot.clearance''')
    edit('const base=.895-.215*crouch', 'const base=.895-.215*crouch-(rig.sink||0)')
    edit('let _=Math.min(1.45,Math.max(0,g.speed)),v=g.crouch;', '''let _=Math.min(1.45,Math.max(0,g.speed)),v=g.crouch;
    const landing=V.clamp((n-(e.touchdown??-1))/.34,0,1)
    e.sink=.124*Math.sin(landing*Math.PI)*(1-landing*.6)
    ''')
    edit('const hipYaw=(Math.sin(phase+.2)*(.075+.033*gait.jogging)+s*.037)*weight','const hipYaw=(Math.sin(phase+.2)*(.084+.052*gait.jogging)+s*.037)*weight+(rig.runYaw||0)')
    edit('previous.torsoPitch=lean*.53','previous.torsoPitch=(rig.sink||0)*.86+lean*.61')
    edit('if(w<.015)return','''if(w<.015){
  if(human)human.plantedL=human.plantedR=null
  rig.hips.position.y-=rig.sink||0
  return
 }''')
    edit('A.position.x+=human9.armSwing*.023*w;A.position.y-=run*.056;', 'A.position.x+=human9.armSwing*.039*w;A.position.y-=run*.084;A.position.z+=Math.cos(e.stride)*.026*run;')
    edit('e?(this.phase=`plane`,this.roundTimer=', 'resetClashBots(this);e?(this.phase=`plane`,this.roundTimer=')
    edit('const plateBefore=t.armor||0;', 'const hpBefore=t.hp,plateBefore=t.armor||0;')
    edit('value:n,fracture:plateBefore', 'value:this.isClashMode()?Math.min(hpBefore,hpBefore-t.hp):n,plate:this.isClashMode()?plateBefore-t.armor:0,fracture:plateBefore')
    edit('value:e.value,fracture:e.fracture','value:e.value,plate:e.plate,fracture:e.fracture')
    edit('children:[e.value,e.isHeadshot?`!`:``,e.fracture', 'children:[e.value,e.isHeadshot?`!`:``,e.plate>0&&!e.fracture&&Q.jsx("small",{style:{color:"#8cdcfc",fontSize:11,marginLeft:3},children:"◆"+e.plate}),e.fracture')
    edit('this.keys.clear(),this.touchFire','this.keys.clear(),this.player?.brWing&&(this.player.brWing.up=this.player.brWing.down=null),this.touchFire')
    for k in ['jump','crouch']:
        label=k.capitalize()
        anchor='Q.jsx(`button`,{type:`button`,"aria-label":`'+label+'`,"data-hud-control":`'+k+'`'
        edit(anchor,'!D&&e.wing?.mode==="lift"?heightPad(t,'+str(k=='jump').lower()+',tn("'+k+'")):'+anchor)
    edit('this.setupMatch(),this.infinitySupply','this.setupMatch(),installVista(this),this.infinitySupply')
    edit('this.dropPlane.group.rotation.y=t.yaw;', 'this.dropPlane.group.rotation.y=t.yaw;airPass(this);')
    edit('this.showBanner(`LANDED · FLIGHT READY`,1.7)','touchdownPlume(this)')
    edit('this.dropPlane=pO(this.config.graphicsPreset!==`low`)', 'this.dropPlane=pO(!!this.renderer)')
    edit('l=Math.max(23,12.5/(o*a*.8)),u=8.5*Math.max(1,l/29),d=-1.7,f=3,p=8','l=Math.max(20,12.5/(o*a*.8)),u=10*Math.max(1,l/29),d=-1.15,f=2,p=9.3')
    edit('l=Math.max(7.2,1.65/', 'l=Math.max(5.3,1.65/')
    edit('l=Math.max(8.5,3.6/', 'l=Math.max(7.2,3.6/')
    edit('this.camera.lookAt(a.target);return}this.dropCamera', 'this.camera.lookAt(a.target);if(t)this.camera.rotateZ(.023*Math.sin(this.stepTime*.61));return}this.dropCamera')

    edit('e.wing&&brWingButton(e,t,p,y("KeyT"))','e.wing&&brWingButton(e,t,p,y("KeyT")),p&&m&&!a&&!b&&!g&&!D&&e.wing?.mode==="lift"&&Q.jsxs(Q.Fragment,{children:[heightPad(t,true,{position:"absolute",left:"26%",top:"29%",width:44,height:44}),heightPad(t,false,{position:"absolute",left:"26%",top:"47%",width:44,height:44})]})')
    edit('this.camera.lookAt(a.target);if(t)this.camera.rotateZ','this.camera.lookAt(a.target);if(i.dropState===`parachuting`){this.approach??={arm:new U(),focus:new U()};this.approach.arm.copy(a.position).sub(i.position);this.approach.focus.copy(a.target).sub(i.position);this.approach.age=0}if(t)this.camera.rotateZ')

    return P(__file__).with_name("brFlight.js").read_text()+'\n'+s

if __name__=='__main__':
    import sys
    P(sys.argv[2]).write_text(upgradeBrFlight(P(sys.argv[1]).read_text()))

