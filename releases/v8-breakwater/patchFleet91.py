"""V9 local/online transport contact with the shared swept-circle helper."""
from pathlib import Path as P

def upgradeFleet91(s):
    def edit(old,new):
        nonlocal s
        assert s.count(old)==1,(old,s.count(old))
        s=s.replace(old,new)
    edit('let n=t.speed;t.position.x+=Math.sin(t.yaw)*t.speed*e,t.position.z+=Math.cos(t.yaw)*t.speed*e;let r=le(t.position.x,t.position.z,t.radius,this.space.near(t.position.x,t.position.z,5),this.world.arenaRadius,t.position.y);if(Math.hypot(r.x-t.position.x,r.z-t.position.z)>.01&&(t.speed*=-.23,t.health=Math.max(0,t.health-Math.max(0,Math.abs(n)-5)*4)),t.position.set(r.x,this.world.groundHeightAt(r.x,r.z),r.z)',
         '''let n=t.speed;const old=t.position.clone(),target={x:old.x+Math.sin(t.yaw)*n*e,z:old.z+Math.cos(t.yaw)*n*e},fleet=[...this.world.vehicles,...(this.world.wildlifeFleet9??[])];const blocked=fleetSweep9(t,old,target,fleet);
         let r=le(blocked.x,blocked.z,t.radius,this.space.near(blocked.x,blocked.z,5),this.world.arenaRadius,old.y);const contact=fleetSweep9(t,old,r,fleet),staticHit=Math.hypot(r.x-blocked.x,r.z-blocked.z)>.01;
         if(blocked.hit||contact.hit){t.speed=0;r={x:contact.x,z:contact.z};const test=le(r.x,r.z,t.radius,this.space.near(r.x,r.z,5),this.world.arenaRadius,old.y);if(Math.hypot(test.x-r.x,test.z-r.z)>.015)r=old;}
         else if(staticHit){t.speed*=-.23;t.health=Math.max(0,t.health-Math.max(0,Math.abs(n)-5)*4);}
         if(t.position.set(r.x,this.world.groundHeightAt(r.x,r.z),r.z)''')
    # Online horses are decorative local visuals, never authoritative entities.
    # Use actual snapshots for appearance avoidance rather than blocking cars
    # in a way the server cannot verify. Shared car contact is server-side.
    edit('onlineHorse87?.tick(t,eye,r.graphicsPreset,!!eye.air,o)', 'u.fleetVehicleSnapshot9=h.vehicles??[];onlineHorse87?.tick(t,eye,r.graphicsPreset,!!eye.air,o)')
    return P('server/fleet-collision9.mjs').read_text().replace('export function ','function ')+'\n'+s
