const assert=require('node:assert/strict')
const {readFileSync,readdirSync}=require('node:fs')
const path=require('node:path'),vm=require('node:vm')
const here=__dirname,client=readdirSync(path.join(here,'web-assets')).find(f=>f.endsWith('.js'))
const base=readFileSync(path.join(here,'web-assets',client),'utf8')
const ft=base.match(/function ft\(e,t,n=\{\}\)\{[^]+?\}\}function pt\(/)
assert(ft,'actual touch calibration implementation found')
const gain=readFileSync(path.join(here,'pad8.js'),'utf8').match(/function gain8\(aim,k,fire\)\{[^\n]+\}/)
assert(gain,'actual touch studio setting transform found')
const sandbox={console}
vm.createContext(sandbox)
vm.runInContext(ft[0].slice(0,-'function pt('.length)+'\n'+
 "let pad8={drag:1,camera:1,dot:.8,x2:.7,x4:.5,sniper:.34};\n"+
 gain[0]+'\n'+readFileSync(path.join(here,'touchDrag87.js'),'utf8')+'\n'+
 'this.api={ManualDrag87,dragLook87,fireDragControls87,pad8}',sandbox)
const {ManualDrag87,dragLook87,fireDragControls87,pad8}=sandbox.api
const plain=v=>v==null?v:JSON.parse(JSON.stringify(v))
const p=new ManualDrag87,button={dataset:{}},control={}
assert(!p.active);assert(!p.begin(NaN,3,4));assert(!p.begin(1,NaN,4));assert.equal(p.move(undefined,4,4),null)
assert(p.begin(1,100,150,button,control));assert(p.active);assert.equal(button.dataset.fireDragging,'true');assert(fireDragControls87.has(control))
assert(!p.begin(2,101,150));assert.equal(p.move(2,102,120),null);assert.equal(p.move(1,NaN,120),null)
assert.deepEqual(plain(p.move(1,105,130)),{dx:5,dy:-20})
assert.deepEqual(plain(p.move(1,105,130)),{dx:0,dy:0})
assert(!p.end(2));assert(p.active);assert(p.end(1));assert(!p.active)
assert.equal(button.dataset.fireDragging,undefined);assert(!fireDragControls87.has(control));assert.equal(p.move(1,200,0),null)
// No delay, residual motion or pointer cross-talk on cancellation/re-entry.
assert(p.begin(2,400,300,button,control));p.move(2,450,280);p.reset()
assert(!p.active);assert.equal(button.dataset.fireDragging,undefined);assert(!fireDragControls87.has(control))
assert(p.begin(3,200,200,button,control));assert.deepEqual(plain(p.move(3,200,198)),{dx:0,dy:-2});p.reset()
// All deltas are manual. Split vs single event produces the same sum.
for(const steps of [1,2,10,50]){
 assert(p.begin(4,100,300));let x=0,y=0
 for(let i=1;i<=steps;i++){
  const d=dragLook87(p.move(4,100+40*i/steps,300-100*i/steps),{touchLookScale:1},false,'')
  x+=d.dx;y+=d.dy
 }
 assert(Math.abs(x-40)<1e-8);assert(Math.abs(y+100)<1e-8);p.reset()
}
assert.deepEqual(plain(dragLook87({dx:10,dy:-4},{touchLookScale:1,invertTouchLookY:true},false,'')),{dx:10,dy:4})
pad8.drag=.5
assert.deepEqual(plain(dragLook87({dx:10,dy:-4},{touchLookScale:1.5},false,'')),{dx:7.5,dy:-3})
assert.deepEqual(plain(dragLook87({dx:10,dy:-4},{touchLookScale:1.5},true,'dot')),{dx:6,dy:-2.4000000000000004})
console.log('PASS: manual drag ownership, exclusive pointer, cancellation/reset, visual held-state, no idle motion, split event invariance, touch calibration, fire sensitivity and inversion')

// Optional integration exercise on the actual compiled game module:
// node touchDrag87-test.cjs ApexV8Web.html (or a raw compiled .mjs).
if(process.argv[2]){
 let compiled=readFileSync(process.argv[2],'utf8')
 if(compiled.includes('<script type="module">'))compiled=compiled.split('<script type="module">')[1].split('</script>')[0]
 const start=compiled.indexOf('const fire=(left=false)=>{'),stop=compiled.indexOf('  const pad=name=>{',start)
 assert(start>=0&&stop>start,'compiled network fire handlers')
 vm.runInContext(
   'const V={clamp:(n,a,b)=>Math.max(a,Math.min(b,n))};const infinityPrefs={scope:1};const k=true,'+
   'H=(_,props)=>props,padStyle8=()=>({}),v7Icon=()=>null,buzz8=()=>{},'+
   'e8aim=()=>false;this.networkButtons=(P,ee,t)=>{'+compiled.slice(start,stop)+
   ';return [fire(),fire(true)]}',sandbox)
 const c={yaw:0,pitch:0,aim:false},state={current:new ManualDrag87},elem={dataset:{},setPointerCapture(){}}
 const buttons=sandbox.networkButtons(c,state,{sensitivity:1,touchLookScale:1})
 const ev=(id,x,y)=>({pointerId:id,clientX:x,clientY:y,currentTarget:elem})
 buttons[0].onPointerDown(ev(11,200,250));assert(c.fire&&c.tap)
 buttons[1].onPointerDown(ev(12,220,240));buttons[1].onPointerMove(ev(12,220,140))
 assert.equal(c.pitch,0);buttons[0].onPointerMove(ev(11,200,240));assert(c.pitch>0)
 buttons[0].onPointerCancel(ev(11,200,240));assert(!c.fire&&!c.tap&&!state.current.active)
 const old=c.pitch;buttons[0].onPointerMove(ev(11,200,100));assert.equal(c.pitch,old)
 buttons[0].onPointerDown(ev(13,200,250));buttons[0].onLostPointerCapture(ev(13,200,250))
 assert(!c.fire&&!c.tap&&!state.current.active)
 // Extract the actual patched local fire move handler from the built module.
 const q=compiled.indexOf('Et=e=>{if(D){yt(e);return}if(!xe.current.owns(e.pointerId))'),r=compiled.indexOf(',tn=e=>',q)
 assert(q>=0&&r>q,'compiled local fire move handler')
 vm.runInContext('this.localMove87=(xe,L,t,n)=>{const D=false,yt=()=>{},En="",'+compiled.slice(q,r)+';return Et}',sandbox)
 const tracker=new ManualDrag87,seen=[],target={current:{setTouchLook:(dx,dy)=>seen.push([dx,dy])}}
 const own={current:{owns:id=>tracker.owns(id)}},move=sandbox.localMove87(own,{current:tracker},target,{touchLookScale:1})
 assert(tracker.begin(6,220,250,elem));move(ev(7,200,100));assert.equal(seen.length,0)
 move(ev(6,220,240));assert(seen[0][1]<0)
 tracker.reset();move(ev(6,220,200));assert.equal(seen.length,1)
 console.log('PASS: actual compiled local and network Fire handlers reject secondary pointer and stop after cancellation or lost capture')
}
