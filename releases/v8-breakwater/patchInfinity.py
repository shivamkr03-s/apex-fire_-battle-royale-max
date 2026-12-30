from pathlib import Path
def upgradeInfinity(s):
    def edit(old,new):
        nonlocal s
        assert s.count(old)==1,(old,s.count(old))
        s=s.replace(old,new)
    edit('fieldDressing(this),this.skyTime=', 'fieldDressing(this),this.infinityWild=infinityWild(this),this.skyTime=')
    edit('this.horseWild87?.tick(n,','this.infinityWild?.tick(n);this.infinitySupply?.tick();this.horseWild87?.tick(n,')
    edit('this.horseWild87?.dispose(),','this.infinitySupply?.dispose(),this.infinityWild?.dispose(),this.horseWild87?.dispose(),')
    edit('this.setupMatch(),this.decorPhysics=', 'this.setupMatch(),this.infinitySupply=infinityRescue(this),this.decorPhysics=')
    edit('syncAmbience(){let e=this.ctx,t=this.musicVol>0,','syncAmbience(){infinitySound.sync(this);let e=this.ctx,t=this.scene!==`lobby`&&this.musicVol>0,')
    edit('` STORMLIGHT • SEASON 01`','` PROJECT INFINITY`')
    edit('`Stormlight`','`Infinity`')
    edit('` Local play available`','window.__apexOffline?` Local play`:` Online arena`')
    edit('`Selected map`','`Map`')
    edit('`Selected mode`','`Mode`')
    s=s.replace('V8 Breakwater','V8 Infinity').replace('Coastal Command','Infinity').replace('COASTAL COMMAND','INFINITY')
    return '\n'.join(Path(f).read_text() for f in ['infinity.js','infinityHangar.js','infinityScenery.js','infinityWild.js'])+'\n'+s

def shellInfinity(html):
    loader="""<div id="infLoading" role="status"><div>APEX FIRE</div><small id="loadingPhase">Loading game engine…</small><button hidden onclick="location.reload()">Retry</button></div>
<script>
(()=>{let n=document.getElementById('infLoading'),state=document.getElementById('loadingPhase'),root=document.getElementById('root')
const bad=()=>{if(!n.isConnected)return;state.textContent='Could not load the game.';n.querySelector('button').hidden=false}
window.addEventListener('error',bad,{once:true})
let watch=new MutationObserver(()=>{if(!root.firstElementChild)return;watch.disconnect();n.remove();window.removeEventListener('error',bad)})
watch.observe(root,{childList:true})
setTimeout(bad,30000)})()
</script>"""
    return html.replace('<div id="root"></div>','<div id="root"></div>'+loader).replace('</style>',Path('infinity.css').read_text()+'</style>',1).replace('V8.8 • Monster Rift','V8 Infinity').replace('V8.8 Monster Rift','V8 Infinity')
