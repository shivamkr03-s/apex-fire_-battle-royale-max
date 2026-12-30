import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {fleetSweep9,fleetClear9,fleetRadius9} from './server/fleet-collision9.mjs'
import {Match} from './server/arena.mjs'
const req=createRequire(import.meta.url),entry=process.env.APEX_THREE??req.resolve('three')
const T=await import(pathToFileURL(entry).href)
const baseJs=fs.readdirSync('web-assets').find(f=>f.endsWith('.js'))
const baseline=fs.readFileSync(path.join('web-assets',baseJs),'utf8')
const final=fs.readFileSync('ApexV8Web.html','utf8')
const extract=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i,`missing ${a}`);return s.slice(i,j)}
const resolver=extract(final,'function le(','function ue(')
const helper=fs.readFileSync('server/fleet-collision9.mjs','utf8').replaceAll('export function ','function ')
const loop='for(let t of this.world.vehicles){if(t.health<=0&&t.driverId)'
const end='if(this.br||this.config.mode===`training`)'
const originalLoop=extract(baseline,loop,end)
const patchedLoop=extract(final,loop,end)
assert(patchedLoop.includes('fleetSweep9(t,old,target,fleet)'))
assert(patchedLoop.includes('syncBikeRider87(this.player,t)'))
assert(final.includes('u.fleetVehicleSnapshot9=h.vehicles??[];onlineHorse87?.tick'))
assert(final.includes('world.wildlifeFleet9=nearest.map(a=>a.contact)'))
assert(final.includes('!fleetClear9({type:\'horse\'}'))
const makeStep=s=>new Function('V','driveTrail','syncBikeRider87',helper+'\n'+resolver+'\nreturn function(e){'+s+'}')(T.MathUtils,()=>{},(p,v)=>{p.lastSync=v.id})
const legacyStep=makeStep(originalLoop),gameStep=makeStep(patchedLoop)
let id=0
function car(type,x,z,yaw=0,speed=0){
 const g=new T.Group
 const v={id:'v'+(++id),type,position:new T.Vector3(x,0,z),group:g,wheels:[],yaw,speed,maxHealth:650,health:650,radius:type==='jeep'?1.8:type==='moto'?1.0:1.17,driverId:null}
 g.position.copy(v.position);return v
}
function world(vehicles,obstacles=[],wildlife=[]){
 return {world:{vehicles,arenaRadius:200,groundHeightAt:()=>0,wildlifeFleet9:wildlife},space:{near:()=>obstacles},player:{id:'p',position:new T.Vector3(),yaw:0},combatants:[],dismount(){throw Error('unexpected dismount')}}
}
function mount(game,v){v.driverId='p';game.player.vehicleId=v.id}
function assertSpace(a,b){assert(fleetClear9(a,a.position,[b]),`overlap ${a.type} ${b.type} ${a.position.distanceTo(b.position)}`)}
// Reproduce the shipped update's actual pass-through with its original
// collision loop. One long simulated step moves entirely past a parked car.
{
 const horse=car('horse',0,-6,0,11),jeep=car('jeep',0,0),game=world([horse,jeep]);mount(game,horse)
 legacyStep.call(game,1.2)
 assert(horse.position.z>6,'baseline crosses the car center')
}
// Run the patched game's real generated update loop, not just helper calls.
for(const [aType,bType] of [['horse','jeep'],['jeep','horse'],['moto','jeep'],['jeep','moto'],['horse','moto']]){
 for(const sign of [1,-1])for(const dt of [1/60,.04,.22,1.2]){
  const a=car(aType,0,-8*sign,sign===1?0:Math.PI,29),b=car(bType,0,0),g=world([a,b]);mount(g,a)
  for(let i=0;i<1000&&a.speed;i++){
   gameStep.call(g,dt);assertSpace(a,b)
   assert(a.position.z*sign<0,'never crossed center')
   assert.equal(g.player.lastSync,a.id)
   assert.equal(g.player.position.distanceTo(a.position),0)
  }
  assert.equal(a.speed,0)
  assert(a.health>0&&a.driverId==='p','contact preserves health and mount')
  assert(a.group.position.distanceTo(a.position)<1e-8)
 }
}
// Dynamic moving fleet and a visible local decorative horse contact proxy.
{
 const a=car('jeep',0,-9,0,17),b=car('moto',0,9,Math.PI,17)
 const g=world([a,b]);a.driverId='x';b.driverId='y'
 for(let i=0;i<100;i++){gameStep.call(g,.06);assertSpace(a,b)}
 assert(a.position.z<b.position.z)
}
{
 const a=car('jeep',0,-7,0,32),wild={id:'wildlife-0',type:'horse',position:new T.Vector3(0,0,0)}
 const g=world([a],[],[wild]);mount(g,a)
 gameStep.call(g,.6);assertSpace(a,wild);assert.equal(a.speed,0)
}
{
 const a=car('horse',0,0,0,11),b=car('jeep',1,0)
 assert.equal(fleetSweep9(a,a.position,{x:-9,z:0},[b]).hit,false,'overlap can escape outward')
 assert.equal(fleetSweep9(a,a.position,{x:9,z:0},[b]).hit,true,'cannot sink into existing overlap')
 const gap=fleetRadius9(a)+fleetRadius9(b)+.2
 assert.equal(fleetSweep9(a,{x:gap,z:-8},{x:gap,z:8},[{...b,position:{x:0,y:0,z:0}}]).hit,false)
 const raised=car('jeep',0,0);raised.position.y=4
 assert.equal(fleetSweep9(a,{x:0,y:0,z:-8},{x:0,z:8},[raised]).hit,false)
}
// Verify existing blocked terrain response, without introducing car damage.
{
 const a=car('jeep',0,-3,0,20),b=car('horse',9,0),wall={minX:-2,maxX:2,minZ:0,maxZ:.5,minY:0,maxY:3},g=world([a,b],[wall]);mount(g,a)
 gameStep.call(g,.1);assert(a.position.z<0&&a.speed<0&&a.health<650);assertSpace(a,b)
}
// Real server Match.extra() movement uses the same contact; no online mounts
// or client-local decorative state are introduced.
{
 const m=new Match('TEST','a',false,'solo');assert(m.join({id:'a',name:'A'}));assert(m.join({id:'b',name:'B'}));m.ready('b',true);assert(m.start('a'))
 const s=m.s;while(s.countdown)m.step();m.solid=[]
 const [p,q]=s.players,[a,b]=s.vehicles
 s.vehicles.splice(2)
 Object.assign(a,{id:1,driver:p.id,x:0,z:-8,yaw:0,speed:17})
 Object.assign(b,{id:2,driver:q.id,x:0,z:8,yaw:Math.PI,speed:17})
 Object.assign(p,{air:null,x:a.x,y:0,z:a.z,car:1})
 Object.assign(q,{air:null,x:b.x,y:0,z:b.z,car:2})
 for(let i=0;i<150;i++){
  for(const r of [p,q])assert(m.extra(r,{forward:1,side:0,pitch:0,seq:i}))
  assert(fleetClear9(a,a,[b]));assert(a.z<b.z)
 }
 assert(a.speed===0&&b.speed===0)
 assert(p.car===1&&q.car===2)
 assert.equal(p.z,a.z);assert.equal(q.z,b.z)
}
const horses=fs.readFileSync('horse87.js','utf8'),mounts=fs.readFileSync('trailMount.js','utf8')
const {horseRoutes87,horseClock87,horsePose87,horseFleetClear9,trailSpawn}=new Function('V',helper+'\n'+horses+'\n'+mounts+'\nreturn {horseRoutes87,horseClock87,horsePose87,horseFleetClear9,trailSpawn}')(T.MathUtils)
const spawnWorld={arenaRadius:88,vehicles:[car('jeep',0,7)],wildlifeFleet9:[{type:'horse',position:{x:5,y:0,z:4}}],obstacles:[],groundHeightAt:()=>0}
const spawn=trailSpawn(spawnWorld,{x:0,y:0,z:0},0);assert(spawn&&fleetClear9({type:'horse'},spawn,[...spawnWorld.vehicles,...spawnWorld.wildlifeFleet9],.65))
const wildlifeWorld={arenaRadius:126,vehicles:[],obstacles:[],groundHeightAt:()=>0}
const routes=horseRoutes87(wildlifeWorld,'emerald_island');assert(routes.length)
const r=routes[0],p=horsePose87(r,wildlifeWorld,r.angle)
const state={route:r,elapsed:3,angle:r.angle};wildlifeWorld.vehicles=[car('jeep',p.x,p.z)]
const before=state.angle,out=horseClock87(state,wildlifeWorld,.05)
assert.equal(state.angle,before);assert.equal(out.mode,'Idle')
assert.equal(horseFleetClear9({...wildlifeWorld,vehicles:[],fleetVehicleSnapshot9:[{x:p.x,z:p.z,id:8}]},p),false,'server snapshots preferred over empty local vehicle array')
console.log('PASS original crossing reproduced, 40 real patched loop horse/car/bike forward & reverse cases, moving pair, visible wildlife, static terrain, authoritative car pair, trail spawn & wildlife avoidance.')
