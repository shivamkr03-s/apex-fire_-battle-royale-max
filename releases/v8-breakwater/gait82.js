// Presentation-only lower body cycle: longer grounded stance for walk, shorter
// stance for sprint. The existing skeleton, contact height, gameplay speed,
// collisions and upper-body pose are unchanged.
function fieldGait82(phase,speed,crouch,forward=1,strafe=0){
 const cl=(n,a,b)=>Math.min(b,Math.max(a,Number.isFinite(n)?n:0))
 const smooth=n=>{n=cl(n,0,1);return n*n*(3-2*n)}
 const loop=n=>((n%1)+1)%1
 const pi=Math.PI,tau=2*pi
 phase=Number.isFinite(phase)?phase:0;crouch=cl(crouch,0,1)
 const v=cl(speed,0,1.45),weight=smooth(v/.20),run=smooth((v-.83)/.62)*(1-crouch)
 const f=cl(forward,-1,1),s=cl(strafe,-1,1),den=Math.max(1,Math.hypot(f,s)),swingDuty=.4+.1*run-.04*crouch
 const wave=Math.sin(phase),fore=Math.abs(f)/den
 const arc=(p,a,b)=>p<=a||p>=b?0:Math.sin(pi*(p-a)/(b-a))**2
 const legs=[-1,1].map(side=>{
   const cycle=loop(phase/tau+.25+(side===-1?.5:0))
   const swinging=cycle<swingDuty
   const progress=swinging?cycle/swingDuty:(cycle-swingDuty)/(1-swingDuty)
   // Hip moves back-to-front on the swing, front-to-back during stance.
   const stride=swinging?Math.cos(pi*progress):-Math.cos(pi*progress)
   const lift=swinging?Math.sin(pi*progress)**1.4:0
   // Keep stance knees soft on contact; toe-off and heel-strike differ.
   const absorb=swinging?0:arc(progress,0,.32)*(.095+.045*run)*weight
   const flex=lift*weight*(.55+.18*fore+.44*run)
   const toe=swinging?weight*(arc(progress,0,.45)*(.18+.10*run)-arc(progress,.57,1)*.115)
      :weight*(-arc(progress,0,.28)*.068+arc(progress,.68,1)*(.12+.06*run))
   return {hipPitch:-.10-.715*crouch-side*.13*(1-weight*.82)+stride*(.42+.12*run)*v*f/den-lift*weight*(.17+.1*fore+.18*run),
     hipRoll:side*(.128+.05*crouch)+stride*.32*v*s/den,
     knee:.18+1.41*crouch+absorb+flex,toe}
 })
 const support=Math.sin(phase)
 return {legs,run,weight,reach:wave,sway:.018*support*weight*(1-.4*crouch),
   hipRoll:.019*support*weight*(1-.45*crouch),hipYaw:.078*wave*weight*(1-.35*run)}
}

// Motion 8.5: visual-only foot cycle with travel-linked stance duration.
// This operates on animation values and never changes avatar velocity or contact physics.
function fieldTravel85(speed,crouch){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:0))
 const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v)}
 const metres=5.5*clamp(speed,0,1.45),kneel=clamp(crouch,0,1)
 // Walking has double support and an easy heel-to-toe rhythm; the faster
 // running cycles naturally spend less of each stride in contact.
 const jogging=smooth((metres-1.65)/3.2)*(1-kneel)
 const sprint=smooth((metres-5.15)/2.825)*(1-kneel)
 const duty=.635-.255*jogging-.10*sprint+.035*kneel
 // Do not ask these 76 cm legs for a 110 cm stance path at full sprint.
 // Keep foot velocity linked to the existing avatar travel.
 const reach=.88+.095*jogging-.075*kneel
 const reachAtSpeed=reach*clamp(metres/.80,.10,1)
 const cadence=metres>1e-5?Math.max((.76+.13*metres+.35*jogging+.25*sprint)*smooth(metres/.28),metres*duty/reachAtSpeed):0
 return {metres,duty,cadence,travel:cadence>1e-5?metres*duty/cadence:0,jogging,sprint}
}
function fieldFoot85(phase,side,speed,crouch,forward=1,strafe=0){
 const q=fieldTravel85(speed,crouch)
 const norm=Math.max(1,Math.hypot(forward,strafe))
 const p=((phase/(Math.PI*2)+(side===-1?.5:0))%1+1)%1
 const stance=p<q.duty,t=stance?p/q.duty:(p-q.duty)/(1-q.duty)
 const half=q.travel*.5
 // Stance travels backward at avatar-relative speed. The swing must
 // match that velocity at toe-off/touchdown, but one long Hermite curve
 // overshoots badly at sprint duty and forces the pelvis into a deep squat.
 // Brief braking arcs and a smooth forward arc limit excess extension.
 const slope=-q.travel*(1-q.duty)/q.duty
 const settle=Math.min(.14,.075/Math.max(.001,-slope)),over=slope*settle*.5
 let path=half-q.travel*t
 if(!stance){
  if(t<settle)path=-half+slope*(t-t*t/(2*settle))
  else if(t>1-settle){const u=1-t;path=half-slope*(u-u*u/(2*settle))}
  else {const u=(t-settle)/(1-2*settle),ease=u*u*u*(10+u*(-15+6*u));path=(-half+over)+(q.travel-2*over)*ease}
 }
 const arc=(u,a,b)=>u<=a||u>=b?0:Math.sin(Math.PI*(u-a)/(b-a))**2
 // The foot leaves the toe, reaches its highest point in the first
 // half of swing and extends toward a soft landing, rather than marching
 // through symmetric high-stepping arcs.
 const liftPhase=t+.12*Math.sin(Math.PI*t)
 const clear=stance?0:Math.sin(Math.PI*liftPhase)**1.72*(.064+.115*q.jogging+.075*q.sprint)
 const toe=stance?-.075*arc(t,0,.23)+(.11+.06*q.jogging)*arc(t,.68,1):
   (.16+.06*q.jogging)*arc(t,0,.48)-.10*arc(t,.60,1)
 return {x:path*strafe/norm,z:path*forward/norm,clearance:clear,toe,stance}
}

// Natural pelvis/upper-body dynamics are evaluated only in the ordinary
// grounded locomotion branch. They are bounded visual offsets, not motion input.
function fieldClamp9(x,a,b){return Math.max(a,Math.min(b,Number.isFinite(x)?x:0))}
function fieldSmooth9(x){x=fieldClamp9(x,0,1);return x*x*(3-2*x)}
function fieldContact9(phase,duty){
 const k=((phase%1)+1)%1
 return k<duty?Math.sin(Math.PI*k/duty)**.65:0
}
function fieldHuman9(rig,phase,speed,crouch,forward,strafe,dt,aim){
 const gait=fieldTravel85(speed,crouch),weight=fieldSmooth9(gait.metres/.85)
 const step=fieldClamp9(dt,0,.08),f=fieldClamp9(forward,-1,1),s=fieldClamp9(strafe,-1,1),D=fieldClamp9(aim,0,1)
 const previous=rig.human9??={speed:gait.metres,acceleration:0,counter:0}
 const accel=step>1e-4?fieldClamp9((gait.metres-previous.speed)/step,-12,12):0
 previous.speed=gait.metres
 previous.acceleration+=(accel-previous.acceleration)*(1-Math.exp(-8*step))
 const braking=previous.acceleration<0?-previous.acceleration:0
 const propulsion=previous.acceleration>0?previous.acceleration:0
 // Support is correlated with the heel-strike and toe-off timing, not an
 // independent oscillator. Smooth blend across double support/flight.
 const cycle=phase/(2*Math.PI)
 const L=fieldContact9(cycle,gait.duty),R=fieldContact9(cycle+.5,gait.duty),balance=(L-R)/(Math.max(.65,L+R))
 const mid=Math.cos(phase*2+Math.PI*.16)
 const advance=(Math.sin(phase+.24)*.022+.010*Math.sin(2*phase-.30))*weight
 const lean=weight*(.035+.060*gait.jogging+.047*gait.sprint)*f+(propulsion-braking)*.0026
 const pelvicLift=weight*((.008+.023*gait.jogging+.008*gait.sprint)*mid-.004)
 const lateral=balance*weight*(.022+.008*gait.jogging)*(1-.55*crouch)
 const hipRoll=lateral*.95
 const hipYaw=(Math.sin(phase+.2)*(.075+.033*gait.jogging)+s*.037)*weight
 const targetCounter=-hipYaw*(.63-.30*D)
 previous.counter+=(targetCounter-previous.counter)*(1-Math.exp(-14*step))
 previous.weight=weight;previous.jogging=gait.jogging;previous.sprint=gait.sprint;previous.dt=step;previous.pelvicLift=pelvicLift;previous.lateral=lateral;previous.hipRoll=hipRoll;previous.hipYaw=hipYaw;previous.lean=lean;previous.advance=advance
 previous.torsoPitch=lean*.53+.015*weight*Math.cos(phase*2+.6)*(1-D)
 previous.torsoYaw=previous.counter;previous.torsoRoll=-hipRoll*.68+.012*weight*Math.sin(phase-.2)*(1-D)
 previous.headPitch=-lean*.23+.012*weight*Math.cos(phase*2-.1);previous.headYaw=-previous.counter*.73
 previous.headRoll=hipRoll*.47;previous.armSwing=Math.sin(phase+.16)*weight;previous.armFlex=weight*(.13+.48*gait.jogging+.14*gait.sprint)
 previous.carriage=advance*(1-.75*D)
 return previous
}

// Analytic two-segment IK in pelvis coordinates. Pole chooses anatomical
// forward knee bend; segment lengths come from the current rig's real bones.
function fieldLeg85(target,l1,l2){
 const min=Math.max(.005,Math.abs(l1-l2)+.003),max=Math.max(min,l1+l2-.004)
 const len=Math.hypot(target[0],target[1],target[2])
 const u=len>1e-8?target.map(x=>x/len):[0,-1,0]
 const d=Math.max(min,Math.min(max,len))
 const a=(l1*l1-l2*l2+d*d)/(2*d)
 const bend=Math.sqrt(Math.max(0,l1*l1-a*a))
 // Project the +Z pole into the plane perpendicular to the target.
 const pole=Math.abs(u[2])<.94?[0,0,1]:[1,0,0]
 let v=pole.map((x,i)=>x-u[i]*(pole[0]*u[0]+pole[1]*u[1]+pole[2]*u[2]))
 const vl=Math.max(1e-8,Math.hypot(...v));v=v.map(x=>x/vl)
 const first=u.map((x,i)=>x*a+v[i]*bend)
 const second=u.map((x,i)=>x*d-first[i])
 return {first,second,clamped:Math.abs(d-len)>1e-6}
}

// Terrain-aware visual planting. Sample only the already-grounded avatar's
// existing height field, not geometry, collision or navigation. This deliberately
// falls back to the V8.5 level plane on rooftops, ledges and unstable slopes.
// The root/world position and gameplay state are never written here.
function fieldTerrain86(root,terrain){
 const p=root?.position,yaw=root?.rotation?.y
 if(!p||![p.x,p.y,p.z,yaw].every(Number.isFinite)||typeof terrain?.groundHeightAt!=='function')return null
 const c=Math.cos(yaw),s=Math.sin(yaw),smooth=(a,b,v)=>{
  const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)
 }
 // Caller already knows that the avatar is grounded; a high difference means
 // it is on something other than the terrain, such as an elevated floor.
 function sample(x,z){
  try{return terrain.groundHeightAt(p.x+x*c+z*s,p.z-x*s+z*c)}catch{return NaN}
 }
 const centre=sample(0,0)
 if(!Number.isFinite(centre)||Math.abs(centre-p.y)>=.20)return null
 const support=1-smooth(.06,.20,Math.abs(centre-p.y))
 return {sample:(x,z)=>{
  // Three samples per foot plus one root sample: bounded even with many bots.
  const v=sample(x,z),size=.16,alongX=sample(x+size,z),alongZ=sample(x,z+size)
  if(![v,alongX,alongZ].every(Number.isFinite))return null
  const sx=(alongX-v)/size,sz=(alongZ-v)/size,gradient=Math.hypot(sx,sz),delta=v-p.y
  // Smooth attenuation limits the visual difference at a cliff or abrupt edge.
  const w=support*(1-smooth(.38,.64,gradient))*(1-smooth(.18,.32,Math.abs(delta)))
  if(w<.001)return null
  return {height:Math.max(-.24,Math.min(.24,delta*w)),sx:sx*w,sz:sz*w}
 }}
}
let fieldScratch85
function fieldPlant85(rig,gait,crouch,phase,speed,forward,strafe,terrain,human=null){
 const w=gait.weight
 if(w<.015)return
 const feet=[[-1,rig.rightLeg,rig.rightShin,rig.rightAnkle],[1,rig.leftLeg,rig.leftShin,rig.leftAnkle]]
 if(feet.some(([,l,k,a])=>!l||!k||!a||k.position.length()<.1||a.position.length()<.1))return
 const tmp=fieldScratch85??=( {ankle:new U(),v1:new U(),v2:new U(),rest:new U(),rest2:new U(),q1:new ns(),q2:new ns(),qa:new ns(),qr:new ns(),qp:new ns(),inv:new ns(),x:new U(1,0,0),y:new U(0,1,0),up:new U(),normal:new U(),ground:new ns()} )
 const surface=fieldTerrain86(rig.root,terrain)
 const target=feet.map(([side,l,k,a])=>{
  const foot=fieldFoot85(phase,side,speed,crouch,forward,strafe)
  let x=l.position.x+Math.sign(l.position.x||side)*.025+foot.x,z=l.position.z+foot.z
  let y=.119*Math.cos(foot.toe)+foot.clearance
  const ground=surface?.sample(x,z)
  // Offset the ankle by the rotated sole vector so the visual contact point,
  // rather than just the ankle, meets the sampled terrain. Flat fields keep
  // the prior level-plane animation. No root position or physics changes.
  if(ground&&(Math.abs(ground.height)+Math.abs(ground.sx)+Math.abs(ground.sz)>.0001)){
   tmp.normal.set(-ground.sx,1,-ground.sz).normalize()
   tmp.ground.setFromUnitVectors(tmp.y,tmp.normal)
   tmp.qa.setFromAxisAngle(tmp.x,foot.toe).premultiply(tmp.ground)
   tmp.up.set(0,.119,0).applyQuaternion(tmp.qa)
   x+=tmp.up.x;z+=tmp.up.z;y=ground.height+tmp.up.y+foot.clearance
  }
  const reach=k.position.length()+a.position.length()-.025
  const horiz=Math.hypot(x-l.position.x-rig.hips.position.x,z-l.position.z)
  const height=y+Math.sqrt(Math.max(.13,reach*reach-horiz*horiz))-l.position.y
  return {x,y,z,height,foot,ground}
 })
 const base=.895-.215*crouch+(human?.pelvicLift??0)-(human?.weight??0)*(.018+.025*(human?.sprint??0))
 let height=Math.min(base,target[0].height,target[1].height)
 // Landing must meet the floor without stretching. Re-extension upward can
 // ease over a few frames so the pelvis does not pop between foot supports.
 if(human){
  const old=Number.isFinite(human.height)?human.height:height
  if(height>old)height=old+(height-old)*(1-Math.exp(-20*human.dt))
  human.height=height
 }
 rig.hips.position.y += (height-rig.hips.position.y)*w
 const inv=tmp.inv.copy(rig.hips.quaternion).invert()
 for(let j=0;j<feet.length;j++){
  const [side,leg,shin,ankle]=feet[j],p=target[j]
  tmp.ankle.set(p.x,p.y,p.z).sub(rig.hips.position).applyQuaternion(inv).sub(leg.position)
  const a=shin.position.length(),b=ankle.position.length()
  const sol=fieldLeg85([tmp.ankle.x,tmp.ankle.y,tmp.ankle.z],a,b)
  tmp.rest.copy(shin.position).normalize();tmp.rest2.copy(ankle.position).normalize()
  tmp.v1.set(...sol.first).normalize();tmp.v2.set(...sol.second).normalize()
  tmp.q1.setFromUnitVectors(tmp.rest,tmp.v1)
  tmp.v2.applyQuaternion(tmp.qr.copy(tmp.q1).invert())
  tmp.q2.setFromUnitVectors(tmp.rest2,tmp.v2)
  leg.quaternion.slerp(tmp.q1,w)
  shin.quaternion.slerp(tmp.q2,w)
  // Set boot orientation relative to the actual blended parent pose.
  tmp.qa.setFromAxisAngle(tmp.x,p.foot.toe).multiply(tmp.qr.setFromAxisAngle(tmp.y,side*.10))
  if(p.ground){
   tmp.normal.set(-p.ground.sx,1,-p.ground.sz).normalize()
   tmp.qa.premultiply(tmp.ground.setFromUnitVectors(tmp.y,tmp.normal))
  }
  tmp.qp.copy(rig.hips.quaternion).multiply(leg.quaternion).multiply(shin.quaternion).invert()
  ankle.quaternion.slerp(tmp.qp.multiply(tmp.qa),w)
 }
}

// Generic animation accent only: use the existing fictional action envelope
// and a small smooth body follow-through. No change to held prop, aim, timing,
// trajectory, controls, damage, hit tests or any real firearm mechanics.
function fieldAction85(rig,amount,dt){
 const x=Math.min(1,Math.max(0,Number.isFinite(amount)?amount:0))
 const t=Math.max(0,Math.min(.08,Number.isFinite(dt)?dt:0))
 const prev=Number.isFinite(rig.actionVisual85)?rig.actionVisual85:0
 const value=prev+(x-prev)*(1-Math.exp(-(x>prev?25:13)*t))
 const tail=Number.isFinite(rig.actionFollow85)?rig.actionFollow85:0
 rig.actionVisual85=value
 rig.actionFollow85=tail+(value-tail)*(1-Math.exp(-9*t))
 return {body:value,follow:value-rig.actionFollow85}
}
