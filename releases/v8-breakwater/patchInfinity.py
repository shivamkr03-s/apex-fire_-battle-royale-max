from pathlib import Path
def upgradeInfinity(s):
    from patchMeridian import meridian
    s=meridian(s)
    def edit(old,new):
        nonlocal s
        assert s.count(old)==1,(old,s.count(old))
        s=s.replace(old,new)
    edit("children:`Cinematic · Auto resolution`})]})","children:`Cinematic · Auto resolution`}),Q.jsxs(`label`,{className:`flex items-center gap-2 text-xs mt-3 cursor-pointer`,children:[Q.jsx(`input`,{type:`checkbox`,defaultChecked:!window.__apexNoImpact,onChange:e=>setImpactFX(e.currentTarget.checked)}),`BR hit particles`]})]})")
    edit('fieldFinish(r),e.root.add(r)','fieldFinish(r),infinityRig(e,r,n),e.root.add(r)')
    edit('e.visualPose?.()}','e.infinityPose?.(t),e.visualPose?.()}')
    edit('t&&(e7.delete(e),e.visualPose=void 0','t&&(e.infinityRelease?.(),e7.delete(e),e.visualPose=void 0')
    edit('fieldDressing(this),this.skyTime=', 'fieldDressing(this),this.infinityWild=infinityWild(this),this.skyTime=')
    edit('this.horseWild87?.tick(n,','this.infinityWild?.tick(n);this.infinitySupply?.tick();this.horseWild87?.tick(n,')
    edit('this.horseWild87?.dispose(),','this.infinitySupply?.dispose(),this.infinityWild?.dispose(),this.horseWild87?.dispose(),')
    edit('this.setupMatch(),this.decorPhysics=', 'this.setupMatch(),this.infinitySupply=infinityRescue(this),this.decorPhysics=')
    edit('this.setupMatch(),this.infinitySupply=infinityRescue(this),','this.setupMatch(),this.infinitySupply=infinityRescue(this),this.trailMount=trailMount(this),')
    edit('this.infinitySupply?.tick();','this.infinitySupply?.tick();this.trailMount?.tick(n);')
    edit('this.infinitySupply?.dispose(),','this.trailMount?.dispose(),this.infinitySupply?.dispose(),')
    edit('n.speed=vehicleDrive87(n.speed,n.maxSpeed,r,t)', 'n.speed=n.type===`horse`?trailDrive(n.speed,r,t):vehicleDrive87(n.speed,n.maxSpeed,r,t)')
    edit('nearbyVehicle:!!r,nearbyReviveName:', 'nearbyVehicle:!!r,nearbyMount:r?.type===`horse`,mountedHorse:i?.type===`horse`,gait:i?.gait,nearbyReviveName:')
    edit('e.inVehicle?`EXIT VEHICLE`:e.door?', 'e.inVehicle?e.mountedHorse?`DISMOUNT`:`EXIT VEHICLE`:e.door?')
    edit('e.nearbyVehicle?`DRIVE VEHICLE`:', 'e.nearbyVehicle?e.nearbyMount?`RIDE HORSE`:`DRIVE VEHICLE`:')
    edit('`HP `,e.vehicleHealth', 'e.mountedHorse?e.gait+` · `:`HP `,e.vehicleHealth')
    edit('syncAmbience(){let e=this.ctx,t=this.musicVol>0,','syncAmbience(){infinitySound.sync(this);let e=this.ctx,t=this.scene!==`lobby`&&this.musicVol>0,')
    edit('` STORMLIGHT • SEASON 01`','` PROJECT INFINITY`')
    edit('`Stormlight`','`Infinity`')
    edit('` Local play available`','window.__apexOffline?` Local play`:` Online arena`')
    edit('`Selected map`','`Map`')
    edit('`Selected mode`','`Mode`')
    s=s.replace('V8 Breakwater','V8 Infinity').replace('Coastal Command','Infinity').replace('COASTAL COMMAND','INFINITY')
    s=s.replace('V8 Infinity','V9 Hyper Realism').replace('`Infinity`','`V9`').replace('`INFINITY`','`HYPER REALISM`').replace('` PROJECT INFINITY`','` PROJECT HYPER REALISM`')
    return '\n'.join(Path(f).read_text() for f in ['meridianCombat.js','meridianMesh.js','meridianField.js','meridianStage.js','infinity.js','trailMount.js','infinityRig.js','infinityHangar.js','infinityScenery.js','infinityWild.js'])+'\n'+s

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
    return html.replace('<div id="root"></div>','<div id="root"></div>'+loader).replace('</style>',Path('infinity.css').read_text()+'</style>',1).replace('V8.8 • Monster Rift','V9 Hyper Realism').replace('V8.8 Monster Rift','V9 Hyper Realism')
