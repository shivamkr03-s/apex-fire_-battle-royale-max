"""Run the real patched bundle settings and resolution functions in Node."""
from pathlib import Path
import subprocess
from patchUltra87 import upgradeUltra87

s=next(Path('web-assets').glob('*.js')).read_text()
i=s.index('function mM('); j=s.index('var hM=',i)
s=upgradeUltra87(s[:i]+Path('scene8.js').read_text()+'\n'+s[j:])
assert s.count('autoResolution87(e,!document.hidden)')==1
assert s.count('Cinematic · Auto resolution')==1
assert s.count('!this.config.resolutionScale&&!this.paused&&!this.overlay&&!document.hidden')==1
assert s.count('this.config.resolutionScale||this.config.graphicsPreset===`ultra`&&!this.isSoftwareGl?this.maxRatio:Math.min(this.maxRatio,.85)')==1
# The previous startup-safe explicit LOW recovery must remain available.
assert s.count('graphicsPreset:`low`,resolutionScale:0,frameLimit:30')==2
settings=s[s.index('var un=`apex_fire_settings_v1`'):s.index('var xn={LEFT:0')]
pre=s[s.index('yt=[`joystick`'):s.index('var un=`apex_fire_settings_v1`')]
helpers=s[:s.index('var e=Object.create')]
controller=s[s.index('fP=()=>({slow:0,stable:0})'):s.index('var mP=e=>e===`ultra`')]
code='const assert=require("node:assert/strict");\nconst '+pre+'\n'+settings+'\nconst '+controller+'\n'+helpers+'''
let navigator={hardwareConcurrency:2,maxTouchPoints:5};
let stored=null;
let window={localStorage:{getItem:()=>stored}};
assert.equal(bn().graphicsPreset,'low');
navigator={hardwareConcurrency:8,maxTouchPoints:5};
assert.equal(bn().graphicsPreset,'ultra');
assert.equal(bn().resolutionScale,0);assert.equal(bn().frameLimit,60);
navigator={hardwareConcurrency:32,maxTouchPoints:0};
assert.equal(bn().graphicsPreset,'ultra');assert.equal(bn().frameLimit,0);
for(const preset of ['low','medium','high','ultra']){
 stored=JSON.stringify({graphicsPreset:preset,resolutionScale:.75,frameLimit:45,controlScheme:'pc',sensitivity:1.3});
 const v=bn();assert.equal(v.graphicsPreset,preset);assert.equal(v.resolutionScale,.75);
 assert.equal(v.frameLimit,45);assert.equal(v.sensitivity,1.3);
 const reset=graphicsDefault87(v);assert.equal(reset.graphicsPreset,'ultra');assert.equal(reset.resolutionScale,0);
 assert.equal(reset.frameLimit,45);assert.equal(reset.sensitivity,1.3);assert.equal(reset.hudLayout,v.hudLayout);
}
for(const val of ['not-json','null','[]','{"graphicsPreset":"bogus","resolutionScale":-999}']){
 stored=val;assert.equal(bn().graphicsPreset,'ultra');assert.equal(bn().resolutionScale,0);
}
window.localStorage.getItem=()=>{throw new Error('storage disabled')};
assert.equal(bn().graphicsPreset,'ultra');assert.equal(bn().resolutionScale,0);
const makeRenderer=()=>({ratio:2,getPixelRatio(){return this.ratio},setPixelRatio(v){this.ratio=v}});
const r=makeRenderer();
assert.equal(initialPixelRatio87(r,'ultra',0,false,3,true),1.65);assert.equal(r.apexAutoRatioMax87,2);
assert.equal(initialPixelRatio87(r,'ultra',.75,false,3,true),2.25);assert.equal(r.apexAutoRatioMax87,2.25);
assert.equal(initialPixelRatio87(r,'ultra',0,true,3,true),.55);assert.equal(r.apexAutoRatioMax87,.72);
assert.equal(initialPixelRatio87(r,'ultra',0,false,1.8,false),1.7);
const online=makeRenderer();online.ratio=initialPixelRatio87(online,'ultra',0,false,3,true);
const sample=onlineResolution87(online,{resolutionScale:0,frameLimit:60},false);
for(let t=0;t<=30000;t+=50) sample(t,true);
assert.ok(online.ratio<1.65&&online.ratio>=1.4,online.ratio);
const slowRatio=online.ratio;
for(let t=30100;t<=100000;t+=16)sample(t,true);
assert.ok(online.ratio>slowRatio&&online.ratio<=2,online.ratio);
const last=online.ratio;
for(let t=200000;t<210000;t+=100)sample(t,false);
assert.equal(online.ratio,last);sample(300000,true);assert.equal(online.ratio,last);
const fixed=makeRenderer();const manual=onlineResolution87(fixed,{resolutionScale:1},false);
for(let t=0;t<20000;t+=50)manual(t);assert.equal(fixed.ratio,2);
const software=makeRenderer();software.ratio=initialPixelRatio87(software,'ultra',0,true,3,true);const sw=onlineResolution87(software,{resolutionScale:0},true);
for(let t=0;t<10000;t+=100)sw(t);assert.ok(software.ratio>=.55&&software.ratio<=.72,software.ratio);
for(let t=10000;t<24000;t+=700)sw(t);assert.ok(software.ratio<=.56&&software.ratio>=.45,software.ratio);
const down=software.ratio;sw(50000,false);sw(52000,true);assert.equal(software.ratio,down);
for(let t=52100;t<100000;t+=100)sw(t);assert.ok(software.ratio>down&&software.ratio<=.72);
assert.equal(resolutionTarget96(60,true),10);assert.equal(resolutionTarget96(30,false),30);
const swFixed=makeRenderer();const swManual=onlineResolution87(swFixed,{resolutionScale:.75},true);
for(let t=0;t<20000;t+=700)swManual(t);assert.equal(swFixed.ratio,2);
let q={slow:0,stable:0},local=1.25;
for(let t=0;t<10;t++){const step=pP(q,local,2,65,60,true);q=step.state;local=step.ratio}
assert.ok(local<1.25&&local>=.65);
console.log('Cinematic mobile default and hardware HD floor, Cinematic desktop/reset/legacy settings/storage failure + local and online adaptive rendering: PASS');
'''
subprocess.run(['node','--input-type=commonjs','-'],input=code,text=True,check=True)
