// Shared pre-round equipment panel; virtual match credits only.
// Local and online callbacks remain the existing gameplay methods.
function csShop87Icon(H,kind){
 const paths={
  equipment:'M5 7h14v11H5z M9 7V4h6v3 M5 12h14',
  vest:'M8 3h8l2 5 3 2-2 11H5L3 10l3-2z M9 6l3 4 3-4 M12 10v8',
  wall:'M3 8l9-5 9 5v8l-9 5-9-5z M3 8l9 5 9-5 M12 13v8',
  kit:'M4 5h16v15H4z M9 5V3h6v2 M12 9v7 M8.5 12.5h7',
 };
 return H('svg',{viewBox:'0 0 24 24',width:23,height:23,fill:'none',stroke:'currentColor',strokeWidth:1.6,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},H('path',{d:paths[kind]||paths.equipment}));
}
function csShop87Panel({round,seconds,credits,groups,ready,quick,connected=true,online=false}){
 const H=_.createElement;
 const balance=Number.isFinite(credits)?Math.max(0,Math.floor(credits)):0;
 const time=Number.isFinite(seconds)?Math.max(0,Math.ceil(seconds)):0;
 const itemCard=item=>{
  const off=!connected||item.full||balance<item.cost;
  const state=item.full?(item.fullLabel||'Owned'):balance<item.cost?'Not enough':!connected?'Offline':'Buy';
  return H('button',{type:'button',key:item.id,disabled:off,className:'shop87-card'+(item.full?' is-owned':''),onClick:()=>{if(!off)item.buy()},'aria-label':item.label+' '+item.cost+' credits · '+state,title:item.label+' / '+item.cost+' credits'},
   H('span',{className:'shop87-icon'},csShop87Icon(H,item.kind)),
   H('span',{className:'shop87-item-info'},H('strong',{},item.label),item.detail&&H('small',{},item.detail)),
   H('span',{className:'shop87-cost'},item.full?state:H(_.Fragment,{},H('b',{},item.cost),H('small',{},state))));
 };
 return H('section',{className:'shop87 '+(online?'shop87-online':'shop87-local'),'aria-label':'CS pre-round equipment shop',onPointerDown:e=>e.stopPropagation(),onPointerUp:e=>e.stopPropagation()},
  H('header',{className:'shop87-head'},
   H('div',{className:'shop87-title'},H('span',{},'ROUND '+round+' · PREPARATION'),H('h2',{},'Equipment shop')),
   H('div',{className:'shop87-balance','aria-live':'polite'},H('span',{},'MATCH CREDITS'),H('b',{},balance)),
   H('div',{className:'shop87-time','data-urgent':time<=3},H('span',{},'BUY TIME'),H('b',{},time+'s')),
   ready&&H('button',{type:'button',className:'shop87-ready',onClick:ready},'Ready now')),
  H('div',{className:'shop87-meta'},quick?H('button',{type:'button',className:'kit97',onClick:quick.buy},quick.label):H('span',{},'Spend in-game credits before the round. No real payment.'),H('span',{},online?'Server-synced · auto start':'Local · auto start')),
  H('div',{className:'shop87-body'},groups.map(group=>H('section',{className:'shop87-group '+(group.quick?'shop87-quick':''),key:group.title},H('h3',{},group.title),H('div',{className:'shop87-list'},group.items.map(itemCard))))));
}
function csShop87Local(hud,engine,items){
 const buy=(k,id)=>()=>engine.current?.buyCsItem(k,id);
 const fullVest=hud.vestLevel>=3&&hud.helmetLevel>=3&&hud.armor>=200;
 const supplies=[
  {id:'vest',kind:'vest',label:'Vest & helmet',detail:'Level 3',cost:400,full:fullVest,buy:buy('vest')},
  {id:'gloo',kind:'wall',label:'Gloo wall',detail:'+'+Math.min(2,Math.max(0,5-(hud.glooWalls||0)))+' · '+hud.glooWalls+'/5',cost:300,full:hud.glooWalls>=5,fullLabel:'Full',buy:buy('gloo')},
  {id:'medkit',kind:'kit',label:'Medkit',detail:'+'+Math.min(2,Math.max(0,5-(hud.medkits||0)))+' · '+hud.medkits+'/5',cost:200,full:hud.medkits>=5,fullLabel:'Full',buy:buy('medkit')}
 ];
 const equipment=items.filter(item=>item.price>0).slice(0,12).map(item=>({
  id:item.id,kind:'equipment',label:item.name,detail:item.skinName,cost:item.price,
  full:hud.slots?.[0]?.id===item.id||hud.slots?.[1]?.id===item.id||hud.slots?.[2]?.id===item.id,
  buy:buy('weapon',item.id)
 }));
 const pack=typeof meridianKit==='function'?meridianKit(hud,items):null
 const quick=pack&&{label:'Equip '+pack.name+(pack.armor?' + armor':'')+' · '+pack.cost,buy:()=>{
  const g=engine.current
  if(!g||g.phase!=='buy'||g.csMoney<pack.cost)return
  if(g.buyCsItem('weapon',pack.id)&&pack.armor)g.buyCsItem('vest')
 }}
 return csShop87Panel({quick,round:hud.round,seconds:hud.phaseRemaining,credits:hud.csMoney,ready:()=>engine.current?.skipBuyPhase(),groups:[{title:'Quick supplies',quick:true,items:supplies},{title:'Equipment',items:equipment}]});
}
function csShop87Online(state,player,connected,send,items){
 const full=item=>item==='rifle'?player.rifle:item==='vest'?!!player.vest:item==='kit'?player.meds>=3:item==='wall'?player.walls>=3:false;
 const equipment=Object.entries(items).map(([item,[label,cost]])=>({
  id:item,kind:item==='wall'?'wall':item==='rifle'?'equipment':item,label:item==='wall'?'Gloo wall':label,cost,
  detail:item==='wall'?player.walls+'/3':item==='kit'?player.meds+'/3':null,
  full:full(item),fullLabel:item==='kit'||item==='wall'?'Full':'Owned',buy:()=>send('buy',{item})
 }));
 return csShop87Panel({round:state.round,seconds:state.buy,credits:player.cash,connected:connected&&!!player.hp&&!player.down,online:true,groups:[{title:'Equipment & supplies',items:equipment}]});
}
