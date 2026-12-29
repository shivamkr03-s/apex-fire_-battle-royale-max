// Directional round and ring use the same paths in both game modes.
function v7Icon(key) {
 const marks={
  fire:'M5.5 15.2 15 5.7Q18 3.4 21.1 3.1Q20.8 6.4 18.4 9.5L9 19ZM3 17.9 6.3 21.2M9.4 11.5 12.8 14.9M14.7 6.3 18 9.5',
  jump:'M12 18V3M6 9l6-6 6 6M4 20h16',
  crouch:'M14.6 5.4a1.7 1.7 0 1 1 3.4 0a1.7 1.7 0 1 1-3.4 0M12 8l-5 6 9 1.5-3 5M7.5 15 6 19H2M12 8l3 4 6-1',
  reload:'M5 9A7.5 7.5 0 0 1 18 7l2 3m0-5v5h-5M19 15A7.5 7.5 0 0 1 6 17l-2-3m0 5v-5h5',
  scope:'M3.7 12a8.3 8.3 0 1 1 16.6 0 8.3 8.3 0 1 1-16.6 0M2 12h5M12 2v5m0 10v5m5-10h5M12 12h.2',
  auto:'M2 9V5h4M18 5h4v4m0 6v4h-4M6 19H2v-4M8.5 15l3.5-7 3.5 7M10 13h4'
 }
 return Q.jsx('svg',{viewBox:'0 0 24 24',width:24,height:24,fill:'none',stroke:'currentColor',strokeWidth:key==='fire'?1.8:1.7,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true,children:Q.jsx('path',{d:marks[key]})})
}
function v7Notice(message){
 if(!message||/^(?:fight!?|landed|live round|lone wolf\b.*|round start!?|round \d+(?: · buy phase)?|battle royale|clash squad|start!?|match started!?|go!?)$/i.test(message.trim()))return null
 return message
}
function v7Layout(settings,key){
 const x=settings.hudLayout?.[key]||{}
 return {transform:'translate('+Number(x.dx||0)+'px,'+Number(x.dy||0)+'px) scale('+(x.scale||1)+')',opacity:x.opacity??(key==='fire'?.91:.83)}
}
