// Execute the compiled deploy method with a deterministic local world.
const fs=require('node:fs'),assert=require('node:assert/strict')
const s=fs.readFileSync('Apex-Fire-V5-Frostline.html','utf8')
const start=s.indexOf('deployGlooWall(e){'),end=s.indexOf('dismount(e,t=!1)',start)
assert(start>=0&&end>start)
const iF=()=>({position:{set(x,y,z){Object.assign(this,{x,y,z})}},rotation:{},userData:{fluxSkinId:'glacial_crest'}})
const pM={playGlooWall(){}}
let line=1
const xj=()=>line
const Match=eval('(class Match {'+s.slice(start,end)+'})')
function run(boxes,yaw=0,titan=false){
 const m=new Match,p={position:{x:0,y:0,z:0},alive:true,dropState:'landed',isPlayer:true,glooWalls:2,yaw,characterId:titan?'titan':'phantom',skillActiveTimer:3}
 Object.assign(m,{world:{group:{userData:{college:true}},groundHeightAt:()=>0,obstacles:boxes,arenaRadius:39},space:{near:()=>boxes,insert(){}},nearby:()=>boxes,combatants:[p],glooUsedCount:0,glooIdCounter:0,glooGroup:{add(){}},config:{},renderer:{domElement:{dataset:{}}},showBanner(){}})
 m.deployGlooWall(p)
 assert.equal(p.glooWalls,2-m.glooUsedCount)
 return m.glooUsedCount?boxes.at(-1):null
}
const first=run([])
assert.equal(first.hp,320)
assert.equal(first.mesh.position.z,2.7)
const rotated=run([],Math.PI/2,true)
assert.equal(rotated.hp,448)
assert(Math.abs(rotated.maxZ-rotated.minZ-3.72)<1e-5)
const retry=run([first])
assert(retry.maxZ<=first.minZ)
assert.equal(run([{minX:-4,maxX:4,minZ:1,maxZ:4,maxY:7}]),null)
line=0
assert.equal(run([]),null)
console.log('Standard, reinforced, rotated, overlap, blocked and line-of-sight checks passed')
