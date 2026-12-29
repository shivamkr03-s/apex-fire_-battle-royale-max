"""Apply fictional BR balance and cosmetic hit feedback after base build patches."""
from pathlib import Path as P

def upgradeBR87(s):
    def edit(a,b):
        nonlocal s
        assert s.count(a)==1,(a,s.count(a))
        s=s.replace(a,b)
    # Apply symmetrically to all combatants for BR; zone / bleedout and other
    # game modes retain their original rules. Do not touch hit tests or equipment.
    edit('applyDamage(e,t,n,r,i,a){if(t.alive){',
         'applyDamage(e,t,n,r,i,a){if(t.alive){if(e&&this.br){n=brCombatDamage87(n,true);if(this.renderer&&a&&this.player?.position&&Math.hypot(a.x-this.player.position.x,a.z-this.player.position.z)<=60)(this.brImpact87??=new BrImpact87(this.scene)).hit(a)}')
    # Give each NPC brief rest periods after repeated game actions; this is
    # an arcade encounter pacing adjustment, not a weapon parameter change.
    edit('i&&e.isAiming&&e.fireCooldown<=0&&this.sight(e,i)){',
         'i&&e.isAiming&&e.fireCooldown<=0&&(!this.br||brBotReady87(e,this.stepTime))&&this.sight(e,i)){')
    edit('this.fireWeapon(e),e.yaw=a}}resolveWorldCollision',
         'this.fireWeapon(e),this.br&&e.fireCooldown>0&&brBotAction87(e,this.stepTime),e.yaw=a}}resolveWorldCollision')
    edit('clearCombatants(){this.presentationFx?.clear();',
         'clearCombatants(){this.brImpact87?.clear();this.presentationFx?.clear();')
    edit('stepSimulation(e,t){this.decorPhysics?.step(e);',
         'stepSimulation(e,t){this.brImpact87?.step(e);this.decorPhysics?.step(e);')
    edit('dispose(){this.matchGpu?.close();this.decorPhysics?.close();',
         'dispose(){this.brImpact87?.close();this.matchGpu?.close();this.decorPhysics?.close();')
    # Real online rendering receives the server's existing hit event list.
    edit('const fx=effects8(s,u);fx.sync(t)',
         'const fx=effects8(s,u);fx.sync(t);const hit87=t.br?new BrImpact87(s):null;let lastHit87=lastBrImpact87(t)')
    edit('fx.update(h,g,placing,t,e,moving)',
         'fx.update(h,g,placing,t,e,moving);hit87?.step(t)')
    edit('fx.sync(e)\n        const self=m(e)',
         'fx.sync(e)\n        const self=m(e)\n        lastHit87=onlineBrImpacts87(hit87,e,lastHit87,self)')
    edit('clearInterval(M),fx.close(),stopGyro(),',
         'clearInterval(M),hit87?.close(),fx.close(),stopGyro(),')
    return P('server/br-balance87.mjs').read_text().replace('export function ','function ')+'\n'+P('brCombat87.js').read_text()+'\n'+s
