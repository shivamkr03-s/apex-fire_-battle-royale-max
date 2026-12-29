"""Integrate original V8.7 cosmetic animation and 3D preview into existing rig and stage."""
from pathlib import Path as P
def upgradeEmote87(s):
    def edit(a,b):
        nonlocal s
        assert s.count(a)==1,(a,s.count(a))
        s=s.replace(a,b)
    start='if(f){let n=t.emoteElapsed??0,r=V.clamp(t.emotePhase??0,0,1),i=Math.sin(n*4);'
    end='let _=Math.min(1.45,Math.max(0,g.speed)),v=g.crouch;'
    assert s.count(start)==1 and s.count(end)==1
    a=s.index(start);b=s.index(end,a)
    s=s[:a]+'if(f){apexEmotePose87(e,f,t.emotePhase??0);return}'+s[b:]
    edit('e.hips.position.copy(n.hip.lerp(e.hips.position,r))}function aj','e.hips.position.copy(n.hip.lerp(e.hips.position,r)),emote87Ground(e)}function aj')
    edit('e.galleryHandWeight>0))for(let t of[','(e.galleryHandWeight>0||t.emote)))for(let t of[')
    # Independent from existing title/lobby art; no changes to playback clock.
    edit('this.animateAura(r);','this.animateAura(r);emote87FX(this,r);')
    edit('[h,g]=_.useState(null),[v,y]=_.useState(()=>gz())','[h,g]=_.useState(null),[emote87Selected,emote87Select]=_.useState(null),[v,y]=_.useState(()=>gz())')
    edit('u?\x60PREVIEW ONLY\x60:\x60LIVE LOADOUT\x60','o===\x60emotes\x60?\x60LIVE 3D MOTION\x60:u?\x60PREVIEW ONLY\x60:\x60LIVE LOADOUT\x60')
    edit('u?.name??(o===\x60emotes\x60&&h?h.emote.name:F?.name??\x60Operator\x60)','o===\x60emotes\x60?(h?.emote.name??emote87Selected?.name??\x60Choose an emote\x60):(u?.name??F?.name??\x60Operator\x60)')
    edit('u?\x60INSPECTING\x60:o===\x60emotes\x60&&h?\x60NOW PLAYING\x60:\x60EQUIPPED\x60','o===\x60emotes\x60?(h?\x60NOW PLAYING\x60:\x60FULL BODY PREVIEW\x60):u?\x60INSPECTING\x60:\x60EQUIPPED\x60')
    # Replay uses the existing queue, observer and playback controls, without
    # changing the equipped emotes or profile.
    edit('u&&Q.jsxs(\x60div\x60,{className:\x60vault-stage-actions\x60,','o===\x60emotes\x60&&!h&&emote87Selected&&Q.jsx(\x60button\x60,{type:\x60button\x60,className:\x60vault-emote-replay87\x60,onClick:()=>{D.current?.inspect(-.24,0),D.current?.triggerEmote(emote87Selected),a(emote87Selected)},children:\x60Replay 3D emote\x60}),u&&o!==\x60emotes\x60&&Q.jsxs(\x60div\x60,{className:\x60vault-stage-actions\x60,')
    edit('D.current?.triggerEmote(e),a(e),T(\x60\x60)}(e),className:\x60vault-emote-card\x60','D.current?.inspect(-.24,0),D.current?.triggerEmote(e),emote87Select(e),a(e),T(\x60\x60)}(e),className:\x60vault-emote-card\x60')
    edit('\x22aria-label\x22:\x60Play \x60+e.name,children:[Q.jsx(\x60span\x60,{className:\x60vault-emote-mark\x60','\x22aria-label\x22:\x60Play \x60+e.name,\x22aria-pressed\x22:h?.emote.id===e.id,children:[Q.jsx(\x60span\x60,{className:\x60vault-emote-mark\x60')
    edit('children:[e.rarity,\x60 · \x60,e.durationSec,\x60s\x60]','children:[h?.emote.id===e.id?\x60PLAYING 3D\x60:e.rarity,\x60 · \x60,e.durationSec,\x60s\x60]')
    return P('emote87.js').read_text()+'\n'+s
