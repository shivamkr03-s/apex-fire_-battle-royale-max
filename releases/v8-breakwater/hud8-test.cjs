const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c=vm.createContext({Math,Number,Array,Object,JSON,structuredClone,localStorage:{getItem:()=>null},innerWidth:844,innerHeight:390});
vm.runInContext(fs.readFileSync('pad8.js','utf8')+'\n'+fs.readFileSync('gait82.js','utf8'),c);
const run=js=>vm.runInContext(js,c);
let checks=0;
for(const [w,h] of [[640,360],[740,360],[844,390],[915,412],[390,844],[360,740],[1024,768],[1920,1080],[320,568]]){
 for(const n of [2,3,4,5]){
  for(const scale of [1,1.6]){
    const expr=`(()=>{const o=default8(${n});for(const key in layout8)o[key][2]=${scale};const before=JSON.stringify(o);const r=padRects8(o,${w},${h},{left:16,right:12,top:10,bottom:14},true);return {r,keys:fitOrder8.filter(k=>k!=='left'||o.left!=='off'),same:JSON.stringify(o)===before}})()`
    const {r,keys,same}=run(expr);assert(same,'projection changed saved layout');
    for(const key of keys){
      const b=r[key];
      assert(b.x-b.r>=16-1e-6&&b.x+b.r<=w-12+1e-6&&b.y-b.r>=10-1e-6&&b.y+b.r<=h-14+1e-6,'safe bounds '+[w,h,n,scale,key]);
      for(const other of keys.slice(keys.indexOf(key)+1))assert(Math.hypot(b.x-r[other].x,b.y-r[other].y)>=b.r+r[other].r+5-1e-5,'overlap '+[w,h,n,scale,key,other]);
    }
    checks++;
  }
 }
}
assert.equal(run('valid8(default8()).fire[2]'),1);
const utilityKeys=['barrier','medkit','bag','bandage','skill'];
assert.equal(run('Object.keys(layout8).length'),13);
const migrated=run(`(()=>{const o=default8();o.custom=true;o.fire=[11,22,.8,.7];o.jump=[78,81,1.3,.4];for(const k of ${JSON.stringify(utilityKeys)})delete o[k];return valid8(o)})()`);
assert.deepEqual(Array.from(migrated.fire),[11,22,.8,.7]);assert.deepEqual(Array.from(migrated.jump),[78,81,1.3,.4]);
for(const key of utilityKeys)assert(migrated[key].every(Number.isFinite),'legacy migration '+key);
assert.equal(run('(()=>{const o=default8();o.medkit=[1,1,9,1];try{valid8(o);return false}catch{return true}})()'),true);
assert.equal(run('(()=>{const o=default8();delete o.fire;try{valid8(o);return false}catch{return true}})()'),true);
assert.equal(run('gain8(true,"4x",false)'),.5);
assert.equal(run('gain8(false,"4x",true)'),1);
assert.equal(run('gain8(true,"sniper",true)'),.34);
for(const speed of [0,.1,.48,.8,1.15,1.45]){
 for(const crouch of [0,1]){
  for(const dir of [[1,0],[-1,0],[0,1],[.7,-.7]]){
   const f=(p)=>run(`fieldGait82(${p},${speed},${crouch},${dir[0]},${dir[1]})`)
   for(let i=0;i<48;i++){
    const phase=i*Math.PI*2/48,g=f(phase),next=f(phase+.0001);
    for(const key of ['hipPitch','hipRoll','knee','toe']){
     assert(g.legs.every(x=>Number.isFinite(x[key])));
     assert(g.legs.every((x,j)=>Math.abs(x[key]-next.legs[j][key])<.005),'discontinuity');
    }
    assert(g.legs.every(x=>x.knee>=0&&x.knee<3.2));
    checks++;
   }
  }
 }
}
assert.equal(run('fieldGait82(0,0,0).weight'),0);
assert.equal(run('fieldGait82(0,1.45,0).run'),1);
assert.equal(run('fieldGait82(0,1.45,1).run'),0);
console.log('PASS', checks, 'layout/animation samples; safe bounds, no overlap, old settings intact, finite continuous gait.');
