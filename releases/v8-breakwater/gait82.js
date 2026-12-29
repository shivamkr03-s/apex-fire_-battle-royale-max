// Presentation-only lower body cycle: longer grounded stance for walk, shorter
// stance for sprint. The existing skeleton, contact height, gameplay speed,
// collisions and upper-body pose are unchanged.
function fieldGait82(phase,speed,crouch,forward=1,strafe=0){
 const cl=(n,a,b)=>Math.min(b,Math.max(a,Number.isFinite(n)?n:0))
 const smooth=n=>{n=cl(n,0,1);return n*n*(3-2*n)}
 const loop=n=>((n%1)+1)%1
 const pi=Math.PI,tau=2*pi
 phase=Number.isFinite(phase)?phase:0;crouch=cl(crouch,0,1)
 const v=cl(speed,0,1.45),weight=smooth(v/.48),run=smooth((v-.83)/.62)*(1-crouch)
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
