"""Add purely decorative CC0 animated horses to local and online BR maps."""
from pathlib import Path

def upgradeHorse87(s):
    def edit(a,b):
        nonlocal s
        assert s.count(a)==1,(a,s.count(a))
        s=s.replace(a,b)
    # Here config, renderer and world are live and initialized; no changes to
    # vehicles, obstacle lists, loot, server room state or collision.
    edit('this.world=_O(t.mapId,this.tex),this.space=new bj(this.world.obstacles),this.wind=', 'this.world=_O(t.mapId,this.tex),this.horseWild87=makeHorseWild87(this.world,t.mapId,this.br||t.mode===`training`,this.renderer.domElement),this.space=new bj(this.world.obstacles),this.wind=')
    edit('this.tex.water.offset.set(this.stepTime*.017,this.stepTime*.029);for(let e of this.world.animatedParts)', 'this.tex.water.offset.set(this.stepTime*.017,this.stepTime*.029);this.horseWild87?.tick(n,this.player.position,this.config.graphicsPreset,this.player.dropState!==`landed`,this.isSoftwareGl);for(let e of this.world.animatedParts)')
    edit('this.disposed=!0,this.presentationFx?.dispose()', 'this.disposed=!0,this.horseWild87?.dispose(),this.presentationFx?.dispose()')
    # The small network Kestrel Key map uses purely cosmetic local animation;
    # nothing is sent to the authoritative server or other clients.
    edit('const guide=t.br?vehicles8(s):null', 'const onlineHorse87=t.br?makeHorseWild87(u,`kestrel_key`,true,a.domElement):null\n  const guide=t.br?vehicles8(s):null')
    edit('if(guide)guide(h,eye,e)', 'if(guide)guide(h,eye,e)\n    onlineHorse87?.tick(t,eye,r.graphicsPreset,!!eye.air,o)')
    edit(';(clearInterval(M),', ';(clearInterval(M),onlineHorse87?.dispose(),')
    return Path('horse87.js').read_text()+'\n'+s
