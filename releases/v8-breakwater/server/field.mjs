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
 const boxes=[],loot=[],vehicles=[]
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4+.18,x=Math.round(54*Math.cos(a)),z=Math.round(54*Math.sin(a))
  for(const h of [-1,1]){
   boxes.push(hull8('hall'+i+h,x+h*8,z,8,4.5,11,'hall'),hull8('crate'+i+h,x+h*3,z-10,3.8,1.6,2,'crate'))
   loot.push({x:x+h*2,z:z+1,type:h>0?'rifle':'vest'})
  }
  boxes.push(hull8('tower'+i,x*.46,z*.46,5,6,5,'tower'))
  loot.push({x:x*.46+4,z:z*.46,type:'kit'},{x,z:z-5,type:'wall'})
  vehicles.push({id:i+1,x,z:z+9,yaw:a,driver:null,speed:0})
 }
 for(let i=0;i<24;i++){let a=i*Math.PI/12;boxes.push(hull8('tree'+i,Math.sin(a)*82,Math.cos(a)*82,.7,7,.7,'tree'))}
 for(const x of [-8,8])for(const z of [-8,8]){boxes.push(hull8('base'+x+'/'+z,x,z,5,2.6,3,'crate'));loot.push({x,z:z+4,type:'rifle'})}
 return {boxes,loot,vehicles}
}
