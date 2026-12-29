"""BR-only initial wall and distributed loot patch over the V8 client bundle."""
from pathlib import Path as P

def upgradeLoot83(s):
    def edit(old,new):
        nonlocal s
        assert s.count(old)==1,(old,s.count(old))
        s=s.replace(old,new)
    edit('glooWalls:t?9:e?1:2','glooWalls:offlineStartWalls83(t,e,a)')
    edit('this.backpack=N(10),this.spawnRoundCombatants()}isClashMode(){',
         'this.backpack=N(10),this.spawnRoundCombatants();if(this.br)addBattleRoyaleLoot83(this)}isClashMode(){')
    return P('loot83.mjs').read_text().replace('export function ','function ')+'\n'+s
