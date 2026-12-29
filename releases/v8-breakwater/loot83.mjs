// BR-only supply pass. Pure deterministic layout helper for regression tests,
// followed by the adapter to the existing loot mesh and pickup system.
export function offlineStartWalls83(training, battleRoyale, human){
 return training?9:battleRoyale?(human?5:1):2
}
const BONUS_SUPPLY83=[
 {kind:'ammo',rarity:'common',label:'Ammo Pack x60'},
 {kind:'weapon',rarity:'rare'},
 {kind:'medkit',rarity:'rare',label:'Medkit'},
 {kind:'gloo',rarity:'rare',label:'Gloo Walls x3'},
 {kind:'weapon',rarity:'rare'},
 {kind:'bandage',rarity:'common',label:'Bandages x3'},
 {kind:'armor',rarity:'rare',label:'Tactical Vest Lv.2'},
 {kind:'ammo',rarity:'common',label:'Ammo Pack x60'}
]
export function planOfflineLoot83({anchors,obstacles=[],vehicles=[],groundHeightAt=()=>0,arenaRadius=126,nearObstacles}){
 const original=anchors.filter(q=>Number.isFinite(q.position?.x)&&Number.isFinite(q.position?.z))
 // Spread the bounded addition over the entire pre-existing map, including
 // remote landmarks. Do not refill or duplicate a collected original item.
 const cap=Math.min(160,original.length)
 const spacing=4.4,occupied=original.map(q=>q.position),result=[]
 const weaponPool=original.filter(q=>q.kind==='weapon'&&q.weaponId&&q.rarity==='rare')
 const eligible=(x,z,y)=>{
  if(Math.hypot(x,z)>arenaRadius-8||!Number.isFinite(y))return false
  if(occupied.some(p=>Math.hypot(p.x-x,p.z-z)<spacing))return false
  if(vehicles.some(v=>{const p=v.position??v;return Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.hypot(p.x-x,p.z-z)<(v.radius??2)+1.3}))return false
  const nearby=nearObstacles?nearObstacles(x,z,1.1):obstacles
  if(nearby.some(o=>!o.opened&&(o.hp??1)>0&&
    o.maxY>y+.08&&(o.minY??0)<y+1.4&&
    x>o.minX-1&&x<o.maxX+1&&z>o.minZ-1&&z<o.maxZ+1))return false
  // Avoid placing supplies on abrupt cliffs/terrain edges.
  const terrain=[y,groundHeightAt(x-.6,z),groundHeightAt(x+.6,z),groundHeightAt(x,z-.6),groundHeightAt(x,z+.6)]
  return terrain.every(Number.isFinite)&&Math.max(...terrain)-Math.min(...terrain)<.8
 }
 for(let i=0;i<cap;i++){
  const anchor=original[Math.floor(i*original.length/cap)],p=anchor.position
  const choice=BONUS_SUPPLY83[i%BONUS_SUPPLY83.length]
  const weapon=weaponPool.length?weaponPool[i%weaponPool.length]:null
  const spec=choice.kind==='weapon'?(weapon?{...choice,label:weapon.label,weaponId:weapon.weaponId}:BONUS_SUPPLY83[0]):choice
  let pos
  const offset=(i+.37)*2.399963229728653
  for(const radius of [4.9,7.4,10.4,13.2]){
   for(let k=0;k<8;k++){
    const a=offset+k*Math.PI/4,x=Math.round((p.x+radius*Math.cos(a))*10)/10,z=Math.round((p.z+radius*Math.sin(a))*10)/10
    const y=groundHeightAt(x,z)
    if(eligible(x,z,y)){pos={x,y,z};break}
   }
   if(pos)break
  }
  if(pos){occupied.push(pos);result.push({id:'bonus83_'+i,...spec,position:pos})}
 }
 return result
}
function addBattleRoyaleLoot83(stage){
 if(!stage.br||stage.world.brLoot83)return
 const world=stage.world,before=world.lootSpots.length
 const additions=planOfflineLoot83({
  anchors:world.lootSpots,obstacles:world.obstacles,vehicles:world.vehicles,
  groundHeightAt:(x,z)=>world.groundHeightAt(x,z),arenaRadius:world.arenaRadius,
  nearObstacles:stage.space?(x,z,r)=>stage.space.near(x,z,r):undefined
 })
 for(const extra of additions){
  const {x,y,z}=extra.position,mesh=gO(extra.kind,extra.rarity)
  mesh.position.set(x,y,z);mesh.visible=false;world.group.add(mesh)
  world.lootSpots.push({...extra,position:new U(x,y,z),collected:false,mesh})
 }
 world.brLoot83={before,added:additions.length,total:world.lootSpots.length}
 if(stage.renderer?.domElement)stage.renderer.domElement.dataset.brLoot=JSON.stringify(world.brLoot83)
}
