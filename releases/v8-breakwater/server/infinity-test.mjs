import assert from 'node:assert/strict'
import {Match} from './arena.mjs'
import {infinityFront,inside8} from './field.mjs'
const match=new Match('9DF07C','a',false,'solo')
assert(match.join({id:'a',name:'Amber'}));assert(match.join({id:'b',name:'Cyan'}))
match.ready('b',true);assert(match.start('a'))
const s=match.s
let previous={x:0,z:0,r:88}
for(let n=0;n<=1800;n++){
 s.remaining=180-n/10;infinityFront(s)
 assert(Math.hypot(s.zx-previous.x,s.zz-previous.z)+s.zone<=previous.r+1e-5)
 previous={x:s.zx,z:s.zz,r:s.zone}
}
assert.equal(s.zone,2)
assert(!match.solid.some(q=>inside8(q,s.finalX,s.finalZ,1.4)))
s.remaining=180
while(s.countdown)match.step()
let [p,o]=s.players
Object.assign(o,{air:null,x:0,z:26,y:0})
Object.assign(p,{air:null,x:8,y:0,z:13,yaw:Math.PI})
match.equip(p,'rifle')
let b=match.solid.find(r=>r.id==='base8/8')
assert(b)
for(let i=1;i<18;i++){
 match.submit('a',{seq:i,forward:0,side:0,pitch:-.115,yaw:Math.PI,slot:0,aim:true,fire:true});match.step()
}
assert(s.broken.includes(b.id));assert(!match.solid.includes(b))
assert(s.loot.find(l=>l.x===8&&l.z===8))
console.log('Repeated hits fracture a crate, remove its collider and expose a collectible')
s.remaining=136;infinityFront(s);assert.equal(s.supply.height,0)
p.x=s.supply.x;p.z=s.supply.z;p.vest=0;p.meds=1
assert.equal(match.action('a',{type:'use'}),undefined)
assert.equal(s.supply.by,p.id);assert.equal(p.vest,80);assert.equal(p.meds,2)
p.vest=0
assert(!s.loot.some(l=>l.type==='vest'&&Math.hypot(l.x-p.x,l.z-p.z)<3.5)||s.supply.open)
assert(s.supply.open)
console.log('Nested safe circle, clear final location, airborne supply and first claim pass')

