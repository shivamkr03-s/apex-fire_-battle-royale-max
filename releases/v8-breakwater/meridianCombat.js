// Local bots use the existing perception, cover selection, path finder and ray test.
// Vary the lateral approach without turning it into a per-frame random walk.
function meridianStrafe(actor,time){
 if(actor.policy==='flanker')return Math.sin(time*.82)*7
 if(actor.policy==='cover'||actor.hp<100||actor.policy==='sniper')return 0
 const phase=String(actor.id).split('').reduce((s,c)=>s+c.charCodeAt(0),0)*1.71
 return (actor.policy==='rusher'?1.1:2.15)*Math.sin(1.42*time+phase)
}
function meridianResetAid(bot){bot.helpSince=bot.helpTick=bot.helpTarget=undefined}
function meridianAid(bot,mate,time){
 if(!mate||!mate.knocked||!mate.alive||bot.position.distanceTo(mate.position)>2.6){meridianResetAid(bot);return false}
 if(bot.helpTarget!==mate.id||time-(bot.helpTick??-1)>.56){
  bot.helpTarget=mate.id;bot.helpSince=time
 }
 bot.helpTick=time
 if(time-bot.helpSince>=3){
  mate.knocked=false;mate.hp=85;mate.knockedTimer=0;meridianResetAid(bot)
 }
 return true
}
function meridianBurst(actor,now){
 if(now-(actor.lastSalvo??-10)>1.25)actor.salvo=0
 actor.lastSalvo=now;actor.salvo=(actor.salvo||0)+1
 if(actor.salvo>=4){actor.salvo=0;actor.salvoRest=now+.49}
}
function meridianKit(hud,items){
 const budget=hud.csMoney,needsArmor=!(hud.vestLevel>=3&&hud.helmetLevel>=3&&hud.armor>=200)
 const cost=needsArmor&&items.some(g=>['smg','rifle','ar','assault','shotgun'].includes(g.category)&&g.price>0&&g.price+400<=budget)?400:0
 const current=hud.slots?.[0]
 if(current&&current.category!=='pistol'&&current.price>0)return null
 const gun=items.filter(g=>['smg','rifle','ar','assault','shotgun'].includes(g.category)&&g.price>0&&g.price+cost<=budget&&!hud.slots?.some(s=>s?.id===g.id)).sort((a,b)=>b.price-a.price)[0]
 if(!gun)return null
 return {name:gun.name,id:gun.id,cost:gun.price+cost,armor:cost>0}
}
