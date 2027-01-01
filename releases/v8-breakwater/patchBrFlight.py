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
    edit('stepPlayer(e,t){','stepPlayer(e,t){if(brWingStep(this,e,t)){if(!e.knocked&&(this.keys.has(`MouseLeft`)||this.touchFire||this.second8||this.autoFire&&this.hasAutoFireTarget(e)))this.fireWeapon(e);return}')
    edit('if(n.parachute?.visible){','if(n.isPlayer&&this.br)brWingPose(this,n,t);if(n.parachute?.visible){')
    edit('let c=i.vehicleId?5.95:i.isAiming?1.73:2.66,l=i.vehicleId?2.29:i.isCrouching?1.35:1.78,u=i.vehicleId?0:this.shoulder*(i.isAiming?.88:1.34)', 'let flightView=i.isAiming?0:(i.brWing?.blend||0),c=i.vehicleId?5.95:i.isAiming?1.73:2.66+flightView*2.48,l=i.vehicleId?2.29:i.isCrouching?1.35:1.78+flightView*.94,u=i.vehicleId?0:this.shoulder*(i.isAiming?.88:1.34+flightView*.94)')
    edit('this.config.onHudUpdate(c)}getStatsSummary()', 'if(this.br)c.wing=brWingHud(this,t);this.config.onHudUpdate(c)}getStatsSummary()')
    edit('children:[er&&Q.jsx(sW,{mode:En})','children:[!a&&!b&&!g&&!D&&e.wing&&brWingButton(e,t,p,y("KeyT")),er&&Q.jsx(sW,{mode:En})')
    for anchor in ['deployGlooWall(e){','pickupLoot(e,t){']:
        edit(anchor,anchor+'if(brFlying(e))return;')
    for anchor in ['handleInteract(){','dropBackpackItem(e){','triggerCrouch(){']:
        edit(anchor,anchor+'if(brFlying(this.player))return;')
    for anchor in ['findNearbyVehicle(e){','findNearbyLootSpot(e){','findNearbyKnockedTeammate(e){']:
        edit(anchor,anchor+'if(brFlying(e))return null;')
    edit('this.player.isCrouching=!this.player.isCrouching:t===`KeyX`','this.triggerCrouch():t===`KeyX`')
    return P(__file__).with_name("brFlight.js").read_text()+'\n'+s

if __name__=='__main__':
    import sys
    P(sys.argv[2]).write_text(upgradeBrFlight(P(sys.argv[1]).read_text()))

