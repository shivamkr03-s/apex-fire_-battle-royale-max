let sonataMain;
function sonataStart(engine){
 try{const c=engine.ensureContext(true);if(!c||engine.muted||engine.sfxVol<=0)return;
 Promise.resolve(c.resume()).then(()=>{if(!sonataMain)sonataMain=sonataMixer(c,engine.sfxBus);sonataMain.cue('start')}).catch(()=>{})
 }catch{}
}
function sonataAudioButton(){
 const [on,s]=_.useState(false)
 return Q.jsx('button',{type:'button',className:'sonata-audio',onClick:()=>{if(pM.muted){s(false);return}sonataStart(pM);pM.syncAmbience();s(true)},children:on?'♫ AUDIO READY':pM.muted?'♫ ENABLE IN SETTINGS':'♫ ENABLE SOUND',title:'Click to unlock original lobby music; volume is controlled in Settings'})
}
