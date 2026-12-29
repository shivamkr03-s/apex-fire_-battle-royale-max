"""Existing actor/vehicle visuals, unlimited drive endurance, original fleet trim."""
from pathlib import Path as P

def upgradeBike87(s):
 def edit(a,b):
  nonlocal s
  assert s.count(a)==1,(a,s.count(a))
  s=s.replace(a,b)
 # Old local mounted path deliberately excludes all avatars. Retain this
 # for enclosed vehicles, but after real final bike transform render exactly
 # the player's existing skeleton in a seated position.
 edit('n.rig.root.position.copy(n.position),n.rig.root.rotation.y=n.yaw;let r=',
      '(!n.vehicleId&&releaseBikeRider87(n),n.rig.root.position.copy(n.position),n.rig.root.rotation.y=n.yaw);let r=')
 edit('this.player.position.copy(t.position),this.player.yaw=t.yaw)}if(this.br||this.config.mode===`training`)',
      'this.player.position.copy(t.position),this.player.yaw=t.yaw,syncBikeRider87(this.player,t))}if(this.br||this.config.mode===`training`)')
 # Successful manual and forced exits restore the original actor transform.
 edit('n.driverId=null,e.vehicleId=null,e.position.copy(i??n.position),e.velocity.set(0,0,0),e.isGrounded=!0,i||this.resolveWorldCollision(e),!0)',
      'n.driverId=null,e.vehicleId=null,e.position.copy(i??n.position),e.velocity.set(0,0,0),e.isGrounded=!0,i||this.resolveWorldCollision(e),releaseBikeRider87(e),!0)')
 edit('if(!n)return e.vehicleId=null,!0;',
      'if(!n)return e.vehicleId=null,releaseBikeRider87(e),!0;')
 # Fuel is absent from authoritative online vehicles; in local modes it
 # formerly hit zero after two minutes at full speed. Remove depletion and
 # cutoff while retaining the old acceleration/braking and durability.
 edit('t.fuel=Math.max(0,(t.fuel??100)-Math.abs(n)*e*.022),','')
 edit('n.speed=(n.fuel??100)>0?Math.max(-10,Math.min(n.maxSpeed,n.speed+r*18*t)):n.speed*Math.exp(-2*t)',
      'n.speed=vehicleDrive87(n.speed,n.maxSpeed,r,t)')
 edit(',Q.jsxs(`span`,{children:[`FUEL `,e.fuel,`%`]})','')
 # Preserve the legacy HUD object's fuel field for backwards compatibility,
 # but do not show the redundant value to users.
 edit('fuel:Math.ceil(i?.fuel??100)','fuel:100')
 # New original modular geometry variants added outside the base LOD list,
 # so both detailed/fallback models retain their own authored wheel meshes.
 edit('}(n,r,t):sO(n,r,!!t),{group:n,wheels:r}}',
      '}(n,r,t):sO(n,r,!!t),vehicleVariant87(n,e),{group:n,wheels:r}}')
 # Actual online server fleet uses car models and no fuel. Give its existing
 # cars equivalent distinct cosmetics; no network schema or physics change.
 edit('const cars=island8().vehicles.map(()=>{','const cars=island8().vehicles.map((_,idx)=>{')
 edit("g.add(b.build('Trail 4x4',new X({metalness:.26,roughness:.54}),true));scene.add(g);return g",
      "g.add(b.build('Trail 4x4',new X({metalness:.26,roughness:.54}),true));vehicleVariant87(g,'jeep',idx);scene.add(g);return g")
 return P('bikeRider87.js').read_text()+'\n'+s
