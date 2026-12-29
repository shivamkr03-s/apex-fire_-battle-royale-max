// Exercise the client's real horizontal collision and landing functions against
// the same pavilion layout used to generate both visible buildings.
const fs=require('node:fs'),assert=require('node:assert/strict')
const source=fs.readFileSync('Apex-Fire-V6-Ultra.html','utf8')
function take(a,b){
 const i=source.indexOf(a),j=source.indexOf(b,i)
 assert(i>=0&&j>i)
 return eval('('+source.slice(i,j)+')')
}
const le=take('function le(e,t,n,r,i,a=0)','function ue(')
const land=take('function Sj(e,t,n,r,i)','function Cj(')
const solids=[]
function mO(root,list,id,x,y,z,w,h,d){list.push({id,minX:x-w/2,maxX:x+w/2,minY:y,maxY:y+h,minZ:z-d/2,maxZ:z+d/2})}
class Dummy{
 constructor(){this.position=this.rotation=this.scale={set(){}}}
 mesh(){}box(){}build(){}profile(){}updateMatrix(){}setMatrixAt(){}setColorAt(){}
}
const x9=Dummy,tS=Dummy,wc=Dummy,rp=Dummy,Eg=Dummy,X=Dummy,K=Dummy,campusMap=()=>0
class J extends Dummy{constructor(){super();this.geometry={attributes:{uv:{count:0}}}}}
const make=eval('('+fs.readFileSync('district.js','utf8').split('function monsoon')[0]+')')
make({add(){}},solids,{},{})
for(let s of [-1,1]){
 for(let delta of [.05,.17,.31]){
  let x=5*s,y=0,z=-2.07*s
  for(let i=0;i<350&&x*s<17;i++){
   let pos=le(x+s*delta,z,.48,solids,37.5,y+.105)
   x=pos.x;y=land(x,z,y,solids,0)
  }
  assert(x*s>=17&&Math.abs(y-3.12)<.01,[s,delta,x,y].join('/'))
 }
 let x=14*s
 for(let j=0;j<50;j++)x=le(x+s*.1,0,.48,solids,37.5,.105).x
 assert(x*s>18.9)
 assert.equal(land(x,0,0,solids,0),0)
}
console.log('Both classroom entries and roof approaches passed at 3 step sizes')
