const layout8={fire:[86.3,73.5,'Fire'],joystick:[18.6,70,'Move'],scope:[95,46,'Aim'],jump:[96,69,'Jump'],reload:[77.2,86,'Reload'],crouch:[93,90,'Crouch'],run:[24,46,'Run'],left:[30,34,'Left fire'],barrier:[73,57,'Gloo Wall'],medkit:[68,76,'Medikit'],bag:[30,90,'Backpack'],bandage:[33,61,'Bandage'],skill:[40,77,'Skill']}
function default8(n=2){
 const o={left:n>2?'always':'off',hold:false,gyro:false,haptic:false,preview:false,globalAlpha:1,camera:1,drag:1,dot:.8,x2:.7,x4:.5,sniper:.34,custom:false,hand:false}
 for(const [key,[x,y]] of Object.entries(layout8))o[key]=[x,y,1,key==='fire'?.91:.83]
 if(n>3)o.scope=[73,34,1,.8]
 if(n>4)o.jump=[55,31,1,.8]
 return o
}
function valid8(v){
 const o=default8()
 for(const k in o){
  if(Array.isArray(o[k])){
   // Old eight-pad files retain their original slots; add only new optional utility controls.
   if(v[k]===undefined&&['barrier','medkit','bag','bandage','skill'].includes(k))continue
   if(!Array.isArray(v[k])||v[k].length!==4||v[k].some((n,i)=>!Number.isFinite(n)||n<[1,1,.68,.25][i]||n>[99,99,1.6,1][i]))throw Error()
   o[k]=[...v[k]]
  }else if(typeof o[k]==='boolean')o[k]=v[k]===true
  else if(k==='left'){if(['always','scoped','off'].includes(v.left))o.left=v.left}
  else if(Number.isFinite(v[k]))o[k]=Math.min(2,Math.max(.1,v[k]))
 }
 return o
}
let pad8=default8()
try{pad8=valid8(JSON.parse(localStorage.getItem('af8')))}catch{}
// Project normalized layouts into the usable viewport. Projection is visual only;
// the saved coordinates remain untouched when the device rotates.
const fitOrder8=['joystick','fire','scope','run','jump','reload','crouch','barrier','medkit','bag','bandage','skill','left']
const clamp8=(n,a,b)=>Math.min(Math.max(a,b),Math.max(a,n))
const overlap8=(a,b,gap=5)=>Math.hypot(a.x-b.x,a.y-b.y)<a.r+b.r+gap-1e-6
function padRects8(o,w,h,insets={},fit=false){
 const L=Math.max(6,insets.left||0),R=Math.max(6,insets.right||0),T=Math.max(6,insets.top||0),B=Math.max(6,insets.bottom||0)
 const W=Math.max(1,w-L-R),H=Math.max(1,h-T-B),short=Math.min(W,H)
 const raw={}
 for(const key of fitOrder8){
  const [x,y,z,alpha]=o[key],fire=key==='fire',stick=key==='joystick'
  const base=Math.max(stick?64:fire?54:42,Math.min(stick?138:fire?112:62,short*(stick?.23:fire?.188:.11)))
  const size=Math.max(1,Math.min(W,H,Math.round(base*z)))
  const r=size/2
  raw[key]={x:clamp8(w*x/100,L+r,w-R-r),y:clamp8(h*y/100,T+r,h-B-r),r,alpha}
 }
 if(!fit)return raw
 const visible=fitOrder8.filter(k=>k!=='left'||o.left!=='off')
 // Try nearby positions first; use a smaller visual radius only if portrait/small
 // screens physically cannot fit the chosen custom sizes. Never overwrite a slot.
 for(const scale of [1,.9,.8,.7,.6]){
  const placed={},all=[]
  for(const key of visible){
   const old=raw[key],r=old.r*scale
   const minX=L+r,maxX=w-R-r,minY=T+r,maxY=h-B-r
   const cx=clamp8(old.x,minX,maxX),cy=clamp8(old.y,minY,maxY)
   let best=null,dist=Infinity
   const add=(x,y)=>{
    const p={x:clamp8(x,minX,maxX),y:clamp8(y,minY,maxY),r,alpha:old.alpha}
    if(all.some(q=>overlap8(p,q)))return
    const d=(p.x-cx)**2+(p.y-cy)**2
    if(d<dist){best=p;dist=d}
   }
   add(cx,cy)
   for(let step=6;!best&&step<=Math.ceil(Math.hypot(W,H));step+=6)
    for(let i=0;i<24;i++){const theta=i*Math.PI/12;add(cx+step*Math.cos(theta),cy+step*Math.sin(theta))}
   if(!best)break
   placed[key]=best;all.push(best)
  }
  if(all.length===visible.length)return {...raw,...placed}
 }
 return raw
}
let fitCache8, insetCache8
function viewport8(){
 const w=innerWidth,h=innerHeight,key=w+'x'+h
 if(insetCache8?.key===key)return insetCache8
 const insets={left:6,right:6,top:6,bottom:6}
 if(typeof document!=='undefined'&&document.body){
  const el=document.createElement('div')
  el.style.cssText='position:fixed;pointer-events:none;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'
  document.body.appendChild(el)
  const style=getComputedStyle(el)
  for(const side of Object.keys(insets))insets[side]=Math.max(6,parseFloat(style['padding'+side[0].toUpperCase()+side.slice(1)])||0)
  el.remove()
 }
 return insetCache8={w,h,key,insets}
}
function padStyle8(key,t,o=pad8){
 const v=viewport8()
 if(!fitCache8||fitCache8.o!==o||fitCache8.key!==v.key)
  fitCache8={o,key:v.key,rects:padRects8(o,v.w,v.h,v.insets,true)}
 const {x,y,r,alpha}=fitCache8.rects[key],d=2*r
 const p={left:x-r,top:y-r,width:d,height:d,'--sz':d+'px',opacity:alpha,bottom:'auto',right:'auto',touchAction:'none'}
 if(t&&!o.custom){p.transform=v7Layout(t,key).transform;p.opacity=t.hudLayout?.[key]?.opacity??alpha}
 p.opacity=Math.max(.16,p.opacity*Math.min(1,o.globalAlpha??1))
 return p
}
function gain8(aim,k,fire){k=String(k).toLowerCase();return (fire?pad8.drag:pad8.camera)*(aim?k.includes('snip')||k.includes('8')?pad8.sniper:k.includes('4')?pad8.x4:k.includes('2')?pad8.x2:pad8.dot:1)}
function buzz8(){if(pad8.haptic)navigator.vibrate?.(14)}
function gyro8(fn){
 let last=0
 const f=e=>{if(!pad8.gyro||document.hidden||!e.rotationRate){last=0;return}const t=performance.now(),dt=last?Math.min(.05,(t-last)/1000):0;last=t;fn((e.rotationRate.alpha||0)*dt*4,(e.rotationRate.gamma||0)*dt*4*(screen.orientation?.angle===270?-1:1))}
 window.addEventListener('devicemotion',f)
 return ()=>window.removeEventListener('devicemotion',f)
}
function studio8(){
 if(document.querySelector('#hud8'))return
 const root=document.createElement('dialog');root.id='hud8';document.body.append(root)
 root.innerHTML='<div id="pads8"></div><div class="hud8-legend"><span>TOUCH STUDIO</span><b>Reposition · resize · save</b></div><div class="panel8"><header><b>Custom HUD</b><button data-op="tab">Aim</button><button data-op="fold" aria-expanded="true">Hide</button><button data-op="cancel">Cancel</button><button class="gold8" data-op="save">Save</button></header><div id="edit8"></div><output aria-live="polite"></output></div>' 
 root.showModal()
 const field=root.querySelector('#pads8'),edit=root.querySelector('#edit8'),msg=s=>root.querySelector('output').textContent=s
 let o=structuredClone(pad8),k='fire',back=[],next=[],aim=false,id=null,dragStart=null,folded=false,panelEdge=0
 function paint(){
  const v=viewport8(),rects=padRects8(o,v.w,v.h,v.insets,false),a=[];let conflict=false
  for(const b of field.children){
   const key=b.dataset.pad,r=rects[key]
   b.hidden=key==='left'&&o.left==='off';b.className=k===key?'focus8':''
   b.setAttribute('aria-pressed',String(k===key))
   if(b.hidden)continue
   b.style.cssText='left:'+(r.x-r.r)+'px;top:'+(r.y-r.r)+'px;width:'+2*r.r+'px;height:'+2*r.r+'px;opacity:'+Math.max(.16,r.alpha*(o.globalAlpha??1))
   if(a.some(z=>overlap8(r,z)))conflict=true
   a.push(r)
  }
  root.dataset.conflict=String(conflict)
  return conflict
 }
 function fitDraft(){
  const v=viewport8(),rects=padRects8(o,v.w,v.h,v.insets,true),raw=padRects8(o,v.w,v.h,v.insets,false)
  for(const key in layout8){
   if(key==='left'&&o.left==='off')continue
   const p=rects[key];o[key]=[clamp8(p.x*100/v.w,1,99),clamp8(p.y*100/v.h,1,99),clamp8(o[key][2]*p.r/raw[key].r,.68,1.6),o[key][3]]
  }
  return paint()
 }
 const undo=()=>{back.push(structuredClone(o));if(back.length>40)back.shift();next=[]}
 for(const key in layout8){
  const b=document.createElement('button');b.dataset.pad=key;b.textContent=layout8[key][2];b.type='button';b.setAttribute('aria-label',layout8[key][2]+' layout control');field.append(b)
  b.onpointerdown=e=>{
   if(id!==null)return
   id=e.pointerId;b.setPointerCapture(id);k=key
   const r=b.getBoundingClientRect()
   dragStart={ox:e.clientX-r.x-r.width/2,oy:e.clientY-r.y-r.height/2,origin:structuredClone(o),x:e.clientX,y:e.clientY,moved:false}
   draw()
  }
  b.onpointermove=e=>{
   if(id!==e.pointerId||!dragStart)return
   if(!dragStart.moved&&Math.hypot(e.clientX-dragStart.x,e.clientY-dragStart.y)<3)return
   dragStart.moved=true
   const v=viewport8()
   o[k][0]=clamp8(100*(e.clientX-dragStart.ox)/v.w,1,99);o[k][1]=clamp8(100*(e.clientY-dragStart.oy)/v.h,1,99);paint()
  }
  const finish=(e,cancel)=>{
   if(id!==e.pointerId)return
   const d=dragStart;id=null;dragStart=null
   if(d?.moved){
    if(cancel||paint()){o=d.origin;msg(cancel?'Move cancelled':'Controls overlap · choose another spot')}
    else{back.push(d.origin);if(back.length>40)back.shift();next=[]}
   }
   draw()
  }
  b.onpointerup=e=>finish(e,false)
  b.onpointercancel=e=>finish(e,true)
  b.onlostpointercapture=e=>finish(e,true)
  b.onclick=()=>{k=key;draw()}

 }
 const B=(key,title)=>'<button data-op="'+key+'">'+title+'</button>'
 const range=(id,name,num,lo,hi)=>'<label>'+name+' <input type="range" data-range="'+id+'" min="'+lo+'" max="'+hi+'" value="'+Math.round(num*100)+'"><b>'+Math.round(num*100)+'%</b></label>'
 function draw(){
  root.querySelector('[data-op=tab]').textContent=aim?'Layout':'Aim'
  edit.innerHTML=aim?'<div>'+B('left','Left fire · '+o.left)+B('hold',o.hold?'Hold ADS':'Toggle ADS')+'</div><div>'+B('haptic','Haptics '+(o.haptic?'on':'off'))+B('gyro','Gyro '+(o.gyro?'on':'off'))+B('preview',o.preview?'Wall preview':'Quick wall')+'</div>'+['camera','drag','dot','x2','x4','sniper'].map((id,i)=>range(id,['Camera','Fire drag','Red dot','2×','4×','Sniper'][i],o[id],10,200)).join(''):
   '<div>'+[2,3,4,5].map(n=>B('p'+n,n+' fingers')).join('')+'</div><div><select aria-label="Control">'+Object.entries(layout8).map(([key,v])=>'<option value="'+key+'" '+(k===key?'selected':'')+'>'+v[2]+'</option>').join('')+'</select>'+B('mirror',o.hand?'Right hand':'Left hand')+B('move','Move panel')+B('fit','Fit')+'</div>'+range(2,'Size',o[k][2],68,160)+range(3,'Opacity',o[k][3],25,100)+range('globalAlpha','All controls',o.globalAlpha??1,40,100)+'<div>'+['←','↑','↓','→','Undo','Redo','Reset'].map(v=>B(v,v)).join('')+'</div><div>'+[1,2,3].map(n=>B('w'+n,'Save '+n)+B('r'+n,'Use '+n)).join('')+'</div><div>'+B('export','Export')+B('import','Import')+'<input type=file hidden accept=".json"></div>'
  const sel=edit.querySelector('select');if(sel)sel.onchange=()=>{k=sel.value;draw()}
  for(const x of edit.querySelectorAll('[type=range]')){x.onpointerdown=undo;x.oninput=()=>{(aim||x.dataset.range==='globalAlpha'?o:o[k])[x.dataset.range]=+x.value/100;x.nextElementSibling.textContent=x.value+'%';paint()}}
  paint()
 }
 const close=()=>{window.removeEventListener('resize',paint);root.close();root.remove()}
 root.oncancel=close
 root.onclick=async e=>{
  const op=e.target.dataset.op;if(!op)return;msg('')
  try{
   if(op==='cancel')return close()
   if(op==='tab'){aim=!aim;return draw()}
   if(op==='fold'){folded=!folded;root.classList.toggle('folded8',folded);const b=root.querySelector('[data-op=fold]');b.textContent=folded?'Show':'Hide';b.setAttribute('aria-expanded',String(!folded));return}
   if(op==='move'){panelEdge=(panelEdge+1)%3;root.querySelector('.panel8').dataset.edge=panelEdge;return}
   if(op==='fit'){undo();if(fitDraft())msg('Reduce button size to create more room');else msg('Layout fitted to this screen');return draw()}
   if(op==='save'||op[0]==='w'||op==='export'){
    if(paint())return msg('Separate overlapping buttons')
    o=valid8(o);o.custom=true
    if(op==='save'){localStorage.setItem('af8',JSON.stringify(o));pad8=o;window.dispatchEvent(new Event('resize'));return close()}
    if(op==='export'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o)]));a.download='Apex-HUD.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);return}
    localStorage.setItem('af8.'+op[1],JSON.stringify(o));return msg('Saved to slot '+op[1])
   }
   if(op==='Undo'||op==='Redo'){const a=op==='Undo'?back:next,b=op==='Undo'?next:back;if(a.length){b.push(structuredClone(o));o=a.pop()}return draw()}
   undo()
   if(op==='Reset')o=default8()
   else if(op==='left')o.left={off:'always',always:'scoped',scoped:'off'}[o.left]
   else if(op==='mirror'){for(const key in layout8)o[key][0]=100-o[key][0];o.hand=!o.hand}
   else if(op==='gyro'){if(!o.gyro&&typeof DeviceMotionEvent==='undefined')return msg('Gyroscope unavailable');if(!o.gyro&&DeviceMotionEvent.requestPermission&&await DeviceMotionEvent.requestPermission()!=='granted')return msg('Motion permission required');o.gyro=!o.gyro}
   else if(['hold','haptic','preview'].includes(op))o[op]=!o[op]
   else if(op==='import'){const f=edit.querySelector('[type=file]');f.onchange=async()=>{try{if(f.files[0].size>16000)throw Error();o=valid8(JSON.parse(await f.files[0].text()));if(paint()){o=back.pop();paint();throw Error()}draw()}catch{msg('Invalid or overlapping layout')}};f.click();return}
   else if(/^p[2345]$/.test(op)){o=default8(+op[1]);fitDraft()}
   else if(/^r[123]$/.test(op)){const v=localStorage.getItem('af8.'+op[1]);if(!v)return msg('Empty slot');o=valid8(JSON.parse(v))}
   else if('←↑↓→'.includes(op)){o[k][0]=Math.min(99,Math.max(1,o[k][0]+100*((op==='→')-(op==='←'))/innerWidth));o[k][1]=Math.min(99,Math.max(1,o[k][1]+100*((op==='↓')-(op==='↑'))/innerHeight))}
   draw()
  }catch{msg('Check device settings')}
 }
 window.addEventListener('resize',paint);if(paint())fitDraft();draw()
}
function hold8(g,e,on){
 if(!g||!pad8.hold)return
 if(on){if(g.aim8!=null)return;e.currentTarget.setPointerCapture(e.pointerId);g.aim8=e.pointerId}
 else if(g.aim8!==e.pointerId)return
 if(!on)g.aim8=null
 if(!!g.player?.isAiming!==on)g.toggleAim()
}
function left8(t,aim){
 if(pad8.left==='off'||pad8.left==='scoped'&&!aim){if(t.current){t.current.second8=false;t.current.left8Pointer=null}return null}
 const end=e=>{const g=t.current;if(g?.left8Pointer===e.pointerId){g.left8Pointer=null;g.second8=false}}
 return _.createElement('button',{className:'left8',style:padStyle8('left'),'aria-label':'Left fire',onPointerDown:e=>{const g=t.current;if(!g||g.paused||g.overlay||g.phase!=='active'||g.left8Pointer!=null)return;e.currentTarget.setPointerCapture(e.pointerId);g.left8Pointer=e.pointerId;g.second8=true;buzz8();if(!g.touchFire)g.fireWeapon(g.player)},onPointerUp:end,onPointerCancel:end,onLostPointerCapture:end},v7Icon('fire'))
}
