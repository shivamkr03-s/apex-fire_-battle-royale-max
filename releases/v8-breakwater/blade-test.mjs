import assert from 'node:assert/strict'
import {startRift,tickRift,solidRift,constrainRift,RIFT_TYPES} from './rift-eight.mjs'
const step=(s,input,n)=>{for(let i=0;i<n;i++)tickRift(s,input,1/60)}
let s=startRift();const w=s.walls[0];assert.equal(s.walls.length,4);const blocked=constrainRift(w.x,w.z,.35,solidRift(s));assert(Math.hypot(blocked.x-w.x,blocked.z-w.z)>=w.radius+.35-.001)
s.player.x=w.x-1.5;s.player.z=w.z;s.player.yaw=Math.PI/2;s.enemies.forEach(e=>{e.x=-16;e.z=-12;e.recover=99})
step(s,{slash:true},1);assert.equal(w.hp,w.maxHp,'no instant hit');step(s,{},13);assert(w.hp<w.maxHp);let hp=w.hp
step(s,{slash:true},95);assert(w.hp<hp&&w.hp===0);assert(s.events.some(e=>e.type==='wall-break'&&e.wall===w.id))
const crossed=constrainRift(w.x,w.z,.35,solidRift(s));assert(Math.hypot(crossed.x-w.x,crossed.z-w.z)<.001)
s=startRift();const enemy=s.enemies[0];s.player.x=enemy.x-2;s.player.z=enemy.z;enemy.recover=99;const init=enemy.hp
step(s,{slash:true},1);assert(enemy.hp===init);step(s,{},14);assert(enemy.hp<init)
step(s,{slash:true},55);assert(enemy.hp===0||s.player.slashCombo>1)
s=startRift();const w2=s.walls[0],e=s.enemies[0];e.x=w2.x-1;e.z=w2.z;e.target={x:w2.x,z:w2.z};e.wind=.01
s.player.x=w2.x;s.player.z=w2.z+2
step(s,{},2);assert(w2.hp<w2.maxHp,'monster impacts actually damage cover')
s=startRift();const walk=startRift(),run=startRift();for(const q of [walk,run])q.enemies.forEach(e=>e.recover=99)
step(walk,{z:-1},40);step(run,{z:-1,sprint:true},40);assert(run.player.z<walk.player.z);assert(run.player.stamina<100);assert(run.player.sprinting)
step(run,{},320);assert.equal(run.player.stamina,100)
assert.equal(startRift().walls[0].hp,startRift().walls[0].maxHp)
console.log('Sword windup/hit/recovery and combo, sprint/stamina, player and monster wall damage, collision removal, replay reset PASS')
