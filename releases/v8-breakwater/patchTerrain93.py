from pathlib import Path
def upgradeTerrain93(s):
    old='fieldDressing(this),this.infinityWild=infinityWild(this),this.skyTime='
    assert s.count(old)==1
    s=s.replace(old,'fieldDressing(this),this.terrainTiles93=terrainTiles93(this.world,this.renderer.domElement),this.infinityWild=infinityWild(this),this.skyTime=')
    for fn in ('c7','v7','bC'):
        old=fn+'(this.world.group,this.player.position.x,this.player.position.z,this.config.graphicsPreset,this.detailState.hideDetail,this.isSoftwareGl)'
        assert s.count(old)==1,(fn,s.count(old))
        s=s.replace(old,old.replace('this.config.graphicsPreset','foliageTier93(this)'))
    return Path('terrainTiles93.js').read_text()+'\n'+s
