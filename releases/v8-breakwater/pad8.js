const layout8={fire:[86.3,73.5,'Fire'],joystick:[18.6,70,'Move'],scope:[95,46,'Aim'],jump:[96,69,'Jump'],reload:[77.2,86,'Reload'],crouch:[93,90,'Crouch'],run:[24,46,'Run'],left:[30,34,'Left fire']}
function default8(n=2){
 const o={left:n>2?'always':'off',hold:false,gyro:false,haptic:false,preview:false,camera:1,drag:1,dot:.8,x2:.7,x4:.5,sniper:.34,custom:false,hand:false}
 for(const [key,[x,y]] of Object.entries(layout8))o[key]=[x,y,1,key==='fire'?.91:.83]
 if(n>3)o.scope=[73,34,1,.8]
 if(n>4)o.jump=[55,31,1,.8]
 return o
}
function valid8(v){
 const o=default8()
 for(const k in o){
  if(Array.isArray(o[k])){
   if(!Array.isArray(v[k])||v[k].length!==4||v[k].some((n,i)=>!Number.isFinite(n)||n<[1,1,.68,.25][i]||n>[99,99,1.6,1][i]))throw Error()
   o[k]=v[k]
  }else if(typeof o[k]==='boolean')o[k]=v[k]===true
  else if(k==='left'){if(['always','scoped','off'].includes(v.left))o.left=v.left}
  else if(Number.isFinite(v[k]))o[k]=Math.min(2,Math.max(.1,v[k]))
 }
 return o
}
let pad8=default8()
try{pad8=valid8(JSON.parse(localStorage.getItem('af8')))}catch{}
function padStyle8(key,t,o=pad8){
 const [x,y,z,alpha]=o[key],r=key==='fire',j=key==='joystick',d=Math.round(Math.max(42,Math.min(r?112:j?138:62,Math.min(innerHeight,innerWidth*.61)*(r?.188:j?.23:.11))*z))
 const p={left:Math.min(innerWidth-d-5,Math.max(5,innerWidth*x/100-d/2)),top:Math.min(innerHeight-d-5,Math.max(5,innerHeight*y/100-d/2)),width:d,height:d,'--sz':d+'px',opacity:alpha,bottom:'auto',right:'auto',touchAction:'none'}
 if(t&&!o.custom){p.transform=v7Layout(t,key).transform;p.opacity=t.hudLayout?.[key]?.opacity??alpha}
 return p
}
function gain8(aim,k,fire){k=String(k).toLowerCase();return (fire?pad8.drag:pad8.camera)*(aim?k.includes('snip')||k.includes('8')?pad8.sniper:k.includes('4')?pad8.x4:k.includes('2')?pad8.x2:pad8.dot:1)}
function buzz8(){if(pad8.haptic)navigator.vibrate?.(14)}
function gyro8(fn){
 let last=0
 const f=e=>{if(!pad8.gyro||document.hidden||!e.rotationRate)return;const t=performance.now(),dt=Math.min(.05,(t-last)/1000);last=t;fn((e.rotationRate.alpha||0)*dt*4,(e.rotationRate.gamma||0)*dt*4*(screen.orientation?.angle===270?-1:1))}
 window.addEventListener('devicemotion',f)
 return ()=>window.removeEventListener('devicemotion',f)
}
function studio8(){
 if(document.querySelector('#hud8'))return
 const root=document.createElement('dialog');root.id='hud8';document.body.append(root)
 root.innerHTML='<div id="pads8"></div><div class="panel8"><header><b>Custom HUD</b><button data-op="tab">Aim</button><button data-op="cancel">Cancel</button><button class="gold8" data-op="save">Save</button></header><div id="edit8"></div><output></output></div>'
 root.showModal()
 const field=root.querySelector('#pads8'),edit=root.querySelector('#edit8'),msg=s=>root.querySelector('output').textContent=s
 let o=structuredClone(pad8),k='fire',back=[],next=[],aim=false,id=null
 function paint(){
  const a=[];let conflict=false
  for(const b of field.children){
   const key=b.dataset.pad,v=padStyle8(key,null,o)
   b.hidden=key==='left'&&o.left==='off';b.className=k===key?'focus8':''
   if(b.hidden)continue
   b.style.cssText='left:'+v.left+'px;top:'+v.top+'px;width:'+v.width+'px;height:'+v.height+'px;opacity:'+v.opacity
   const p={x:v.left+v.width/2,y:v.top+v.width/2,r:v.width/2}
   if(a.some(z=>Math.hypot(z.x-p.x,z.y-p.y)<z.r+p.r+1))conflict=true
   a.push(p)
  }
  return conflict
 }
 const undo=()=>{back.push(structuredClone(o));if(back.length>40)back.shift();next=[]}
 for(const key in layout8){
  const b=document.createElement('button');b.dataset.pad=key;b.textContent=layout8[key][2];field.append(b)
  b.onpointerdown=e=>{if(id!==null)return;id=e.pointerId;b.setPointerCapture(id);k=key;undo();draw()}
  b.onpointermove=e=>{if(id!==e.pointerId)return;o[k][0]=Math.min(99,Math.max(1,100*e.clientX/innerWidth));o[k][1]=Math.min(99,Math.max(1,100*e.clientY/innerHeight));paint()}
  b.onlostpointercapture=()=>{id=null;if(paint()){o=back.pop()||o;msg('Controls overlap');paint()}}
 }
 const B=(key,title)=>'<button data-op="'+key+'">'+title+'</button>'
 const range=(id,name,num,lo,hi)=>'<label>'+name+' <input type="range" data-range="'+id+'" min="'+lo+'" max="'+hi+'" value="'+Math.round(num*100)+'"><b>'+Math.round(num*100)+'%</b></label>'
 function draw(){
  root.querySelector('[data-op=tab]').textContent=aim?'Layout':'Aim'
  edit.innerHTML=aim?'<div>'+B('left','Left fire · '+o.left)+B('hold',o.hold?'Hold ADS':'Toggle ADS')+'</div><div>'+B('haptic','Haptics '+(o.haptic?'on':'off'))+B('gyro','Gyro '+(o.gyro?'on':'off'))+B('preview',o.preview?'Wall preview':'Quick wall')+'</div>'+['camera','drag','dot','x2','x4','sniper'].map((id,i)=>range(id,['Camera','Fire drag','Red dot','2×','4×','Sniper'][i],o[id],10,200)).join(''):
   '<div>'+[2,3,4,5].map(n=>B('p'+n,n+' fingers')).join('')+'</div><div><select aria-label="Control">'+Object.entries(layout8).map(([key,v])=>'<option value="'+key+'" '+(k===key?'selected':'')+'>'+v[2]+'</option>').join('')+'</select>'+B('mirror',o.hand?'Right hand':'Left hand')+B('move','Move panel')+'</div>'+range(2,'Size',o[k][2],68,160)+range(3,'Opacity',o[k][3],25,100)+'<div>'+['←','↑','↓','→','Undo','Redo','Reset'].map(v=>B(v,v)).join('')+'</div><div>'+[1,2,3].map(n=>B('w'+n,'Save '+n)+B('r'+n,'Use '+n)).join('')+'</div><div>'+B('export','Export')+B('import','Import')+'<input type=file hidden accept=".json"></div>'
  const sel=edit.querySelector('select');if(sel)sel.onchange=()=>{k=sel.value;draw()}
  for(const x of edit.querySelectorAll('[type=range]')){x.onpointerdown=undo;x.oninput=()=>{(aim?o:o[k])[x.dataset.range]=+x.value/100;x.nextElementSibling.textContent=x.value+'%';paint()}}
  paint()
 }
 const close=()=>{window.removeEventListener('resize',paint);root.close();root.remove()}
 root.oncancel=close
 root.onclick=async e=>{
  const op=e.target.dataset.op;if(!op)return;msg('')
  try{
   if(op==='cancel')return close()
   if(op==='tab'){aim=!aim;return draw()}
   if(op==='move'){root.querySelector('.panel8').classList.toggle('edge8');return}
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
   else if(/^p[2345]$/.test(op))o=default8(+op[1])
   else if(/^r[123]$/.test(op)){const v=localStorage.getItem('af8.'+op[1]);if(!v)return msg('Empty slot');o=valid8(JSON.parse(v))}
   else if('←↑↓→'.includes(op)){o[k][0]=Math.min(99,Math.max(1,o[k][0]+100*((op==='→')-(op==='←'))/innerWidth));o[k][1]=Math.min(99,Math.max(1,o[k][1]+100*((op==='↓')-(op==='↑'))/innerHeight))}
   draw()
  }catch{msg('Check device settings')}
 }
 window.addEventListener('resize',paint);draw()
}
function hold8(g,e,on){
 if(!g||!pad8.hold)return
 if(on){e.currentTarget.setPointerCapture(e.pointerId);g.aim8=e.pointerId}
 else if(g.aim8!==e.pointerId)return
 if(!on)g.aim8=null
 if(!!g.player?.isAiming!==on)g.toggleAim()
}
function left8(t,aim){
 if(pad8.left==='off'||pad8.left==='scoped'&&!aim)return null
 const end=()=>{if(t.current)t.current.second8=false}
 return _.createElement('button',{className:'left8',style:padStyle8('left'),'aria-label':'Left fire',onPointerDown:e=>{const g=t.current;if(!g||g.paused||g.overlay||g.phase!=='active')return;e.currentTarget.setPointerCapture(e.pointerId);g.second8=true;buzz8();if(!g.touchFire)g.fireWeapon(g.player)},onPointerUp:end,onPointerCancel:end,onLostPointerCapture:end},v7Icon('fire'))
}
