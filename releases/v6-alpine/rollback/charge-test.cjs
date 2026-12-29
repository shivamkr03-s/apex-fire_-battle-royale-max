const fs=require('node:fs'),assert=require('node:assert/strict')
const s=fs.readFileSync('nightfall.js','utf8')
const charge=eval('('+s.slice(s.indexOf('function chargeLevel'),s.indexOf('function fieldFinish'))+')')
const bar={material:{color:{set(c){this.val=c}},emissive:{copy(){}}},position:{},scale:{}}
for(const startCharge of [320,448]){
 let prev=2
 for(const [f,expected] of [[1,0x37deff],[.5,0xffab13],[.12,0xff2c19],[0,0xff2c19]]){
  charge({id:'gloo_6',hp:startCharge*f,startCharge,mesh:{getObjectByName(){return bar}}})
  assert.equal(bar.material.color.val,expected);assert(bar.scale.y<prev);prev=bar.scale.y
 }
}
console.log('8 wall states passed')
