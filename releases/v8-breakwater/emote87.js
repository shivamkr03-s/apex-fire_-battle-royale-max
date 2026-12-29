// Seven original, phase-driven, whole-body emotes. This is presentation only:
// a fixed world/root transform, the existing rig, and the existing blend clock.
const emote87Clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(x)?x:0))
const emote87Ease=x=>{x=emote87Clamp(x);return x*x*(3-2*x)}
const emote87Lerp=(a,b,t)=>a+(b-a)*t
function emote87Band(p,a,b,c,d){return emote87Ease((p-a)/(b-a))*(1-emote87Ease((p-c)/(d-c)))}
function emote87Pulse(p,a,b){return p<=a||p>=b?0:Math.sin(Math.PI*(p-a)/(b-a))**2}
function emote87Curve(p,keys){
 if(p<=keys[0][0])return keys[0][1]
 for(let i=1;i<keys.length;i++)if(p<=keys[i][0]){
  const [a,v]=keys[i-1],[b,w]=keys[i];return emote87Lerp(v,w,emote87Ease((p-a)/(b-a)))
 }
 return keys[keys.length-1][1]
}
function emote87Step(p,start,end,from,to,lift=.09){
 const t=emote87Clamp((p-start)/(end-start)),u=emote87Ease(t)
 return {x:emote87Lerp(from.x,to.x,u),z:emote87Lerp(from.z,to.z,u),y:lift*Math.sin(t*Math.PI)**2,yaw:emote87Lerp(from.yaw||0,to.yaw||0,u)}
}
function emote87RotateFoot(side,angle){return {x:side*.152*Math.cos(angle),z:-side*.152*Math.sin(angle),yaw:angle}}
function emote87Pose(kind,phase){
 const p=emote87Clamp(phase),pi=Math.PI,tau=2*pi,b=Math.sin(tau*p),breath=Math.sin(p*tau*1.3)
 const action=emote87Band(p,0,.22,.78,1)
 const P={hip:[0,.862,0,0,0,0],torso:[.025,0,0],head:[-.025,0,0],
  left:[.07,0,.15],right:[.07,0,-.15],lf:[-.25,0,0],rf:[-.25,0,0],
  feet:[{x:-.145,y:0,z:0,yaw:-.10},{x:.145,y:0,z:.015,yaw:.10}]}
 let q=0
 if(kind==='arrival'){
  const prep=emote87Pulse(p,.01,.39),finish=emote87Band(p,.23,.52,.77,1),impact=emote87Pulse(p,.45,.65)
  P.hip=[-.034*prep+.035*impact,.862-.12*prep-.05*impact+.022*finish,0,.07*prep,0,-.065*prep]
  P.torso=[.025+.36*prep-.15*finish,.18*prep-.10*finish,-.075*impact]
  P.head=[-.025-.30*prep-.14*finish,.12*prep,-.025*impact]
  P.left=[.07-.85*prep-1.55*finish,.08*prep,.15+.43*finish];P.right=[.07-.65*prep-1.8*finish,-.06*prep,-.15-.42*finish]
  P.lf=[-.25-.78*prep-.18*finish,0,0];P.rf=[-.25-.68*prep-.18*finish,0,0]
  const rest=P.feet[1],out={x:.245,z:.086,yaw:.17}
  P.feet[1]=p<.54?emote87Step(p,.20,.50,rest,out,.135):emote87Step(p,.77,.99,out,rest,.08)
 }else if(kind==='lightning'){
  const reach=emote87Band(p,.05,.42,.72,1),accent=emote87Pulse(p,.35,.77)
  P.hip=[.04*reach,.862-.038*reach,0,-.06*reach,-.14*reach,-.035*reach]
  P.torso=[.025-.22*reach,.2*reach,.045*accent*Math.sin(p*24)]
  P.head=[-.025-.38*reach,-.05*reach,-.025*reach]
  P.left=[.07-2.38*reach,.12*reach,.15+.28*reach];P.right=[.07-2.61*reach,-.12*reach,-.15-.24*reach]
  P.lf=[-.25-.23*reach,.08*accent,0];P.rf=[-.25-.17*reach,-.06*accent,0]
 }else if(kind==='guitar'){
  const play=emote87Band(p,.02,.21,.84,1),rhythm=Math.sin(tau*p*3.5),strum=Math.sin(tau*p*7),nod=Math.sin(tau*p*3.5-.35)
  P.hip=[.045*play*rhythm,.862-.046*play*(.5+.5*rhythm*rhythm),.017*play*rhythm,0,-.10*play,.03*play*rhythm]
  P.torso=[.025+.10*play+.035*play*nod,-.32*play,.10*play*rhythm]
  P.head=[-.025+.09*play*nod,.08*play*rhythm,-.045*play]
  P.left=[.07-1.12*play,.52*play,.15+.21*play];P.lf=[-.25-1.01*play,.08*play,-.06*play]
  P.right=[.07-.82*play+.08*play*strum,-.24*play,-.15-.09*play];P.rf=[-.25-.95*play+.27*play*strum,0,.11*play]
  const rest=P.feet[0],out={x:-.235,z:.055,yaw:-.16}
  P.feet[0]=p<.65?emote87Step(p,.04,.25,rest,out,.07):emote87Step(p,.81,1,out,rest,.065)
 }else if(kind==='flex'){
  const lift=emote87Band(p,.07,.35,.78,1),turn=emote87Band(p,.27,.51,.74,.99)
  P.hip=[-.05*lift+.088*turn,.862-.044*lift,0,-.025*lift,.18*turn,-.065*lift+.10*turn]
  P.torso=[.025-.16*lift,.18*lift-.25*turn,-.055*lift+.10*turn]
  P.head=[-.025-.06*lift,.16*lift-.2*turn,.028*lift]
  P.left=[.07-1.36*lift,.03*lift,.15+.94*lift];P.lf=[-.25-1.35*lift-.15*turn,0,.06*lift]
  P.right=[.07-1.24*lift,-.05*lift,-.15-.94*lift];P.rf=[-.25-1.34*lift+.14*turn,0,-.045*lift]
 }else if(kind==='heart'){
  const gather=emote87Band(p,.04,.26,.70,.93),send=emote87Pulse(p,.52,.82)
  P.hip=[.036*gather,.862-.032*gather,.035*send,0,.035*gather,.035*gather]
  P.torso=[.025+.12*gather+.12*send,-.07*gather,.04*gather]
  P.head=[-.025+.09*gather-.17*send,0,.10*gather]
  P.left=[.07-1.49*gather-.6*send,.43*gather,.15+.22*gather+.2*send];P.lf=[-.25-.94*gather+.54*send,-.08*gather,-.28*gather]
  P.right=[.07-1.49*gather-.55*send,-.43*gather,-.15-.22*gather-.2*send];P.rf=[-.25-.94*gather+.54*send,.08*gather,.28*gather]
 }else if(kind==='spin'){
  q=emote87Curve(p,[[0,0],[.09,0],[.30,pi*.5],[.48,pi],[.66,pi*1.5],[.85,tau],[1,tau]])
  const arms=emote87Band(p,.03,.22,.76,1)
  P.hip=[.028*arms*Math.cos(q),.862-.07*arms*(.45+.55*Math.sin(p*tau*3)**2),.028*arms*Math.sin(q),.025*arms,q,.04*arms*Math.sin(q)]
  P.torso=[.025-.085*arms,.15*arms*Math.sin(q),.10*arms]
  P.head=[-.025+.035*arms,-.25*arms*Math.sin(q),-.05*arms]
  P.left=[.07-1.31*arms,.15*arms,.15+.66*arms];P.lf=[-.25-.22*arms,0,0]
  P.right=[.07-1.34*arms,-.15*arms,-.15-.66*arms];P.rf=[-.25-.32*arms,0,0]
  // Alternating swivel/step with a low swing arc. A full turn returns
  // both soles to their starting positions rather than sliding in circles.
  const steps=[[-1,.09,.27,0,pi*.5],[1,.27,.46,0,pi],[-1,.46,.64,pi*.5,pi*1.5],[1,.64,.83,pi,tau],[-1,.83,.98,pi*1.5,tau]]
  for(let j=0;j<2;j++){
   const side=j?1:-1;let foot=emote87RotateFoot(side,0)
   for(const [s,a,c,from,to] of steps)if(s===side&&p>=a){
    foot=emote87Step(p,a,c,emote87RotateFoot(s,from),emote87RotateFoot(s,to),.105)
   }
   P.feet[j]={...foot,y:foot.y||0}
  }
 }else{
  const reach=emote87Band(p,.02,.31,.78,1),nod=emote87Pulse(p,.52,.76)
  P.hip=[-.028*reach,.862-.029*reach,0,.016*reach,-.07*reach,-.04*reach]
  P.torso=[.025-.08*reach,.11*reach,.035*reach]
  P.head=[-.025+.13*nod,.08*reach,.015*reach]
  P.right=[.07-1.92*reach,-.27*reach,-.15-.38*reach];P.rf=[-.25-1.08*reach,.03*reach,.18*reach]
  P.left=[.07-.17*reach,0,.15+.06*reach];P.lf=[-.25-.14*reach,0,0]
 }
 // Small breathing/follow-through, deliberately zero at clip endpoints.
 P.torso[0]+=.009*breath*action;P.head[1]+=.016*b*action;P.hip[1]+=.004*breath*action
 return P
}
let emote87Scratch
function apexEmotePose87(rig,kind,phase){
 const p=emote87Pose(kind,phase),h=rig.hips
 h.position.set(p.hip[0],p.hip[1],p.hip[2]);h.rotation.set(p.hip[3],p.hip[4],p.hip[5])
 for(const [joint,value] of [[rig.torso,p.torso],[rig.head,p.head],[rig.leftArm,p.left],[rig.rightArm,p.right],[rig.leftForearm,p.lf],[rig.rightForearm,p.rf]])joint?.rotation.set(...value)
 const feet=[[rig.rightLeg,rig.rightShin,rig.rightAnkle],[rig.leftLeg,rig.leftShin,rig.leftAnkle]]
 const tmp=emote87Scratch??=( {t:new U(),v:new U(),v2:new U(),rest:new U(),rest2:new U(),pos:new U(),inv:new ns(),q1:new ns(),q2:new ns(),qa:new ns(),qr:new ns(),axis:new U(0,1,0),qp:new ns()} )
 const inv=tmp.inv.copy(h.quaternion).invert()
 for(let i=0;i<2;i++){
  const [leg,shin,ankle]=feet[i],foot=p.feet[i]
  if(!leg||!shin||!ankle)continue
  tmp.t.set(foot.x,.119+foot.y,foot.z).sub(h.position).applyQuaternion(inv).sub(leg.position)
  const l1=shin.position.length(),l2=ankle.position.length()
  const sol=fieldLeg85([tmp.t.x,tmp.t.y,tmp.t.z],l1,l2)
  tmp.rest.copy(shin.position).normalize();tmp.rest2.copy(ankle.position).normalize()
  tmp.v.set(...sol.first).normalize();tmp.v2.set(...sol.second).normalize()
  tmp.q1.setFromUnitVectors(tmp.rest,tmp.v);tmp.v2.applyQuaternion(tmp.qr.copy(tmp.q1).invert())
  tmp.q2.setFromUnitVectors(tmp.rest2,tmp.v2);leg.quaternion.copy(tmp.q1);shin.quaternion.copy(tmp.q2)
  tmp.qa.setFromAxisAngle(tmp.axis,foot.yaw||0)
  tmp.qp.copy(h.quaternion).multiply(leg.quaternion).multiply(shin.quaternion).invert()
  ankle.quaternion.copy(tmp.qp.multiply(tmp.qa))
 }
}
// Quaternion blending is already controlled by the existing emote engine.
// Correct only the final visual pelvis height so the lowest grounded sole
// stays on the stage even during an interrupted blend. No root translation.
function emote87Ground(rig){
 if(!rig.hips||!rig.leftLeg||!rig.rightLeg)return
 const tmp=emote87Scratch??=( {pos:new U()} )
 let min=Infinity
 for(const [leg,knee,ankle] of [[rig.rightLeg,rig.rightShin,rig.rightAnkle],[rig.leftLeg,rig.leftShin,rig.leftAnkle]]){
  if(!leg||!knee||!ankle)return
  tmp.pos.set(0,-.119,0).applyQuaternion(ankle.quaternion).add(ankle.position)
   .applyQuaternion(knee.quaternion).add(knee.position).applyQuaternion(leg.quaternion).add(leg.position)
   .applyQuaternion(rig.hips.quaternion).add(rig.hips.position)
  min=Math.min(min,tmp.pos.y)
 }
 if(Number.isFinite(min))rig.hips.position.y-=emote87Clamp(min,-.22,.22)
}
// Reuse the actual scene ring and point buffer. Two additional meshes are
// created once per showcase; the existing scene disposal frees them.
function emote87FX(host,frame){
 if(!host.aura||!host.auraRing||!host.auraPoints||!frame||frame.weight<.002)return
 const source=host.auraRing,points=host.auraPoints
 const ring=host.emote87Ring??=(new J(source.geometry.clone(),source.material.clone()))
 if(!ring.parent){ring.rotation.x=-Math.PI/2;host.aura.add(ring)}
 const p=emote87Clamp(frame.phase),w=emote87Clamp(frame.weight),kind=frame.emote.animType,t=frame.elapsed
 const e=emote87Ease(p),pulse=1+Math.sin(p*Math.PI)*.21,color=frame.emote.auraColor
 source.material.opacity=w*.26;source.scale.setScalar(.94+.13*Math.sin(p*Math.PI))
 ring.material.color.set(color);ring.material.opacity=w*(.09+.13*Math.sin(p*Math.PI)**2);ring.position.y=.025;ring.scale.setScalar(pulse+(kind==='arrival'?.22*e:.05))
 points.material.opacity=w*.69;points.material.size=kind==='lightning'?.040:.026
 points.position.y=0;points.rotation.y=0
 const attr=points.geometry.getAttribute('position')
 for(let i=0;i<attr.count;i++){
  const f=i/attr.count,a=f*2*Math.PI,rot=a+t*(kind==='spin'?2.3:.85)
  let radius=.81+(i%3)*.045,y=.10+((f+p*.55)%1)*.95,x=Math.cos(rot)*radius,z=Math.sin(rot)*radius
  if(kind==='arrival'){radius=.27+1.1*emote87Ease((p-.29)/.48)+(i%3)*.025;x=Math.cos(a)*radius;z=Math.sin(a)*radius;y=.06+Math.sin(p*Math.PI)**2*(.23+(i%4)*.045)}
  else if(kind==='lightning'){radius=.67+(i%3)*.055;x=Math.cos(a)*radius;z=Math.sin(a)*radius;y=.12+((f*1.8+t*.82)%1)*1.85}
  else if(kind==='heart'){x=.043*16*Math.sin(a)**3;y=1.20+.043*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))+.25*e;z=-.43+Math.sin(a)*.045}
  else if(kind==='guitar'){radius=.71+(i%2)*.09;x=Math.cos(a)*radius;z=Math.sin(a)*radius;y=.15+.24*(.5+.5*Math.sin(t*7+a))}
  else if(kind==='flex'){y=.18+(.46+(i%4)*.22)*(Math.sin(p*Math.PI)**2);radius=.65+(i%2)*.13;x=Math.cos(rot)*radius;z=Math.sin(rot)*radius}
  else if(kind==='salute'){y=.10+((f+p*.8)%1)*1.35;radius=.65-.2*((f+p*.8)%1);x=Math.cos(rot)*radius;z=Math.sin(rot)*radius}
  attr.setXYZ(i,x,y,z)
 }
 attr.needsUpdate=true;points.frustumCulled=false
}
