export const BR_START_WALLS83=5,BR_WALL_CAP83=5
export const modes8={duel:['Duel',1,8],cs:['CS 4v4',4,8],solo:['BR Solo',1,50],duo:['BR Duo',2,50],squad:['BR Squad',4,48]}
export const shop8={rifle:['M4A1',600],vest:['Vest',400],wall:['Ice wall',200],kit:['Medkit',100]}
export const dist8=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const inside8=(o,x,z,r=0)=>o.minX-r<x&&x<o.maxX+r&&o.minZ-r<z&&z<o.maxZ+r
export const hull8=(id,x,z,w,h,d,kind)=>({id,kind,minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,minY:0,maxY:h})
export function wall8(p,id){
 const x=Math.sin(p.yaw),z=Math.cos(p.yaw),side=Math.abs(z)>.707
 return {...hull8(id,p.x+3*x,p.z+3*z,side?4.6:.5,2.25,side?.5:4.6,'ice'),hp:240}
}
export function island8(){
 const boxes=[],loot=[],vehicles=[],sectors=[]
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4+.18,x=Math.round(54*Math.cos(a)),z=Math.round(54*Math.sin(a))
  for(const h of [-1,1]){
   boxes.push(hull8('hall'+i+h,x+h*8,z,8,4.5,11,'hall'),hull8('crate'+i+h,x+h*3,z-10,3.8,1.6,2,'crate'))
   loot.push({x:x+h*2,z:z+1,type:h>0?'rifle':'vest'})
  }
  boxes.push(hull8('tower'+i,x*.46,z*.46,5,6,5,'tower'))
  loot.push({x:x*.46+4,z:z*.46,type:'kit'},{x,z:z-5,type:'wall'})
  vehicles.push({id:i+1,x,z:z+9,yaw:a,driver:null,speed:0})
  sectors.push({x,z,a})
 }
 for(let i=0;i<24;i++){let a=i*Math.PI/12;boxes.push(hull8('tree'+i,Math.sin(a)*82,Math.cos(a)*82,.7,7,.7,'tree'))}
 for(const x of [-8,8])for(const z of [-8,8]){boxes.push(hull8('base'+x+'/'+z,x,z,5,2.6,3,'crate'));loot.push({x,z:z+4,type:'rifle'})}
 // Original 36 loot sites retained. New items are deterministic, spread
 // across each landing sector and the central district, so every route
 // gets equipment and supplies instead of concentrating them at one spawn.
 const available=(x,z)=>Math.hypot(x,z)<85&&
  !boxes.some(o=>inside8(o,x,z,1))&&
  !vehicles.some(v=>dist8(v,{x,z})<3.5)&&
  !loot.some(q=>dist8(q,{x,z})<4.2)
 function addCluster(cx,cz,angle,types,radii){
  let cursor=0
  for(const r of radii)for(let i=0;i<16&&cursor<types.length;i++){
   const a=angle+i*Math.PI/8
   const x=Math.round((cx+r*Math.cos(a))*10)/10,z=Math.round((cz+r*Math.sin(a))*10)/10
   if(available(x,z))loot.push({x,z,type:types[cursor++]})
  }
 }
 for(const {x,z,a} of sectors)addCluster(x,z,a+.31,['rifle','vest','rifle','kit','rifle','wall','vest','rifle'],[9,13,17,21])
 addCluster(0,0,.22,['rifle','vest','kit','wall','rifle','vest','kit','wall'],[9,13,17,21])
 return {boxes,loot,vehicles}
}

// Nested circles travel toward an open final sector. All distances are in map units.
export function infinityFront(s){
 const time=180-s.remaining
 const phase=time<32?0:time<82?1:time<99?2:time<145?3:time<155?4:5
 const radius=[88,88-(time-32)*.68,54,54-(time-99)*32/46,22,Math.max(2,22-(time-155)*.8)][phase]
 const f=(88-radius)/86
 s.zone=radius;s.zx=s.finalX*f;s.zz=s.finalZ*f;s.zoneStage=phase
 s.change=Math.ceil([32,82,99,145,155,180][phase]-time)
 if(!s.supply.open)s.supply.height=Math.min(44,Math.max(0,(42-time)*4))
}
export function infinityField(s,world){
 // Use the random room code, never a client-chosen target. Keep the last circle clear.
 let seed=Array.from(s.code).reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0)
 let x=0,z=0
 for(let i=0;i<16;i++){
  let a=(seed%16+i)*Math.PI/8
  x=+(18*Math.cos(a)).toFixed(2);z=+(18*Math.sin(a)).toFixed(2)
  if(!world.boxes.some(o=>inside8(o,x,z,3)))break
 }
 s.finalX=x;s.finalZ=z;s.broken=[]
 for(const o of world.boxes)if(o.kind==='crate')o.hp=108
 s.supply={x:-x,z:-z,height:44,open:false}
 infinityFront(s)
}

