"""V8.5 animation-only hooks into the existing runtime pose function."""
def upgrade_motion85(s):
 def edit(a,b):
  nonlocal s
  assert s.count(a)==1,(a,s.count(a))
  s=s.replace(a,b)
 # The cycle is related to presentation travel speed rather than joystick input.
 edit('e.stride=(e.stride+p*function(e,t){let n=dk(e,0,1.45),r=fk(n/.48),i=fk((n-.83)/.62);return Math.PI*2*(r*.54+n*.94+i*.1)*(1-.16*dk(t,0,1))}(_,v))%(Math.PI*2)',
      'e.stride=(e.stride+p*Math.PI*2*fieldTravel85(_,v).cadence)%(Math.PI*2)')
 # Preserve the existing airborne / emote / crouch state branches.
 edit('o||(e.hips.position.y=E);let D=e.aim,O=(t.pitch??0)*D,k=S*C*(1-D);',
      'o||(e.hips.position.y=E,fieldPlant85(e,b,v,e.stride,_,y.forward,y.strafe,t.terrain85));let D=e.aim,O=(t.pitch??0)*D,k=S*C*(1-D),body85=fieldAction85(e,d,p);')
 # The existing local grounded avatar owns its terrain surface. Pass it only
 # for the two genuine height-field maps; network pose and non-grounded branches
 # retain level planting. The object is a read-only animation input.
 edit('aj(n.rig,{time:t,moveSpeed:n.vehicleId?0:e,isAiming:n.isAiming,',
      'aj(n.rig,{time:t,moveSpeed:n.vehicleId?0:e,terrain85:n.isGrounded&&n.dropState===`landed`&&!n.knocked&&n.vaultTimer<=0&&(this.config.mapId===`suryagarh`||this.config.mapId===`ember_coast`)?this.world:null,isAiming:n.isAiming,')
 # Only character torso and head follow-through; prop alignment computed by the existing hand solver.
 edit('-.55*O-D*.035-d*.041+T*.01,-.09-.36*D-.145*C*S+T*.014,k*.028-b.hipRoll*.72)',
      '-.55*O-D*.035-body85.body*.041+T*.01,-.09-.36*D-.145*C*S+T*.014,k*.028-b.hipRoll*.72+body85.follow*.024)')
 # Online animation should use actual visual displacement in local avatar axes.
 # This touches pose inputs ONLY; network simulation/control remains unchanged.
 edit('let s = new U(a.x, a.y, a.z).sub(o.root.position),\n        c = Math.min(1.3, s.length() * 2.7)',
      'let s = new U(a.x, a.y, a.z).sub(o.root.position),\n        c = Math.min(1.45,Math.hypot(s.x,s.z)*(1-Math.exp(-t*19))/Math.max(.005,t)/5.5),\n        walkYaw=i?_.yaw:a.yaw,walkNorm=Math.max(.0001,Math.hypot(s.x,s.z)),walkF=(Math.sin(walkYaw)*s.x+Math.cos(walkYaw)*s.z)/walkNorm,walkS=(Math.cos(walkYaw)*s.x-Math.sin(walkYaw)*s.z)/walkNorm')
 edit('moveSpeed: c,\n          isAiming: a.aim,','moveSpeed: c,\n          forward:walkF,strafe:walkS,\n          isAiming: a.aim,')
 # V9 human-locomotion pass: actual existing locomotion pose, visual-only.
 edit('let b=pk(e.stride,_,v,y.forward,y.strafe),x=',
      'let b=pk(e.stride,_,v,y.forward,y.strafe),human9=fieldHuman9(e,e.stride,_,v,y.forward,y.strafe,p,e.aim),x=')
 edit('e.hips.position.set(o?0:b.sway+(x?.hipX??0),.898-v*.216,0),e.hips.rotation.y=b.hipYaw+(x?.hipYaw??0),e.hips.rotation.z=o?0:b.hipRoll+(x?.hipRoll??0);',
      'e.hips.position.set(o?0:human9.lateral+(x?.hipX??0),.898-v*.216,o?0:human9.advance),e.hips.rotation.x=o?0:human9.lean*.35,e.hips.rotation.y=(o?b.hipYaw:human9.hipYaw)+(x?.hipYaw??0),e.hips.rotation.z=o?0:human9.hipRoll+(x?.hipRoll??0);')
 edit('fieldPlant85(e,b,v,e.stride,_,y.forward,y.strafe,t.terrain85)',
      'fieldPlant85(e,b,v,e.stride,_,y.forward,y.strafe,t.terrain85,human9)')
 edit('e.torso.rotation.set(.04+.18*v+.13*_-.55*O-D*.035-body85.body*.041+T*.01,-.09-.36*D-.145*C*S+T*.014,k*.028-b.hipRoll*.72+body85.follow*.024)',
      'e.torso.rotation.set(.035+.18*v+.075*_-.55*O-D*.035-body85.body*.041+T*.01+(o?0:human9.torsoPitch),-.09-.36*D+T*.014+(o?0:human9.torsoYaw),k*.018+(o?0:human9.torsoRoll)+body85.follow*.024)')
 edit('e.head.rotation.set(-e.torso.rotation.x-O,.09+.36*D+.07*Math.sin(n*.92)+(x?.headYaw??0),-.037+(x?.headRoll??0))',
      'e.head.rotation.set(-e.torso.rotation.x-O+(o?0:human9.headPitch),.09+.36*D+.07*Math.sin(n*.92)*(1-human9.weight)+(x?.headYaw??0)+(o?0:human9.headYaw),-.022+(x?.headRoll??0)+(o?0:human9.headRoll))')
 # Held item stays aligned through the existing two-hand IK. This is small
 # visual carriage sway; no input/aim/trajectory changes.
 edit('A.position.set(-.082+.07*D,.249+.169*D+T*.005+k*.018,.251+.009*D-d*.047)',
      'A.position.set(-.082+.07*D+(o?0:human9.carriage*.18),.249+.169*D+T*.005+k*.009+(o?0:human9.pelvicLift*.20*(1-D)),.251+.009*D-d*.047)')
 edit('n.rotation.set(.07+t*C*S*(.39+.2*w),0,t*.14),r.rotation.set(-.18-S*(.25+.38*w),0,0)',
      'n.rotation.set(.06+t*(o?C*S:human9.armSwing)*(.34+.26*w),t*.035*human9.weight,t*(.12+.03*human9.weight)),r.rotation.set(-.16-human9.armFlex,0,0)')
 return s
