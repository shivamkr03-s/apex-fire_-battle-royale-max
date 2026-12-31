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
assert s.count('this.renderer.apexNativeHD?this.maxRatio:Math.min(this.maxRatio,.85)')==1
# The previous startup-safe explicit LOW recovery must remain available.
assert s.count('graphicsPreset:`low`,resolutionScale:0,frameLimit:30')==2
settings=s[s.index('var un=`apex_fire_settings_v1`'):s.index('var xn={LEFT:0')]
pre=s[s.index('yt=[`joystick`'):s.index('var un=`apex_fire_settings_v1`')]
helpers=s[:s.index('var e=Object.create')]
controller=s[s.index('fP=()=>({slow:0,stable:0})'):s.index('var mP=e=>e===`ultra`')]
code='const assert=require("node:assert/strict");\nconst '+pre+'\n'+settings+'\nconst '+controller+'\n'+helpers+'''
let navigator={hardwareConcurrency:2,maxTouchPoints:5};
let values=new Map();
let window={localStorage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)}};
assert.equal(bn().graphicsPreset,'ultra');
navigator={hardwareConcurrency:8,maxTouchPoints:5};assert.equal(bn().graphicsPreset,'ultra');
assert.equal(bn().resolutionScale,0);
navigator={hardwareConcurrency:32,maxTouchPoints:0};
values.delete('apex_native_hd_v1');values.set('apex_fire_settings_v1',JSON.stringify({graphicsPreset:'medium',resolutionScale:.5,frameLimit:45,sensitivity:1.3,controlScheme:'pc'}))
const upgraded=bn();assert.equal(upgraded.graphicsPreset,'ultra');assert.equal(upgraded.resolutionScale,0);assert.equal(upgraded.frameLimit,45);assert.equal(upgraded.sensitivity,1.3);
for(const preset of ['low','medium','high','ultra']){
 values.set('apex_fire_settings_v1',JSON.stringify({graphicsPreset:preset,resolutionScale:.75,frameLimit:45,controlScheme:'pc',sensitivity:1.3}));
 const v=bn();assert.equal(v.graphicsPreset,preset);assert.equal(v.resolutionScale,0);assert.equal(v.frameLimit,45);
}
for(const val of ['not-json','null','[]','{"graphicsPreset":"bogus","resolutionScale":-999}']){
 values.set('apex_fire_settings_v1',val);assert.equal(bn().graphicsPreset,'ultra');assert.equal(bn().resolutionScale,0);
}
window.localStorage.getItem=()=>{throw Error('storage disabled')};assert.equal(bn().graphicsPreset,'ultra');
const makeRenderer=()=>({ratio:2,getPixelRatio(){return this.ratio},setPixelRatio(v){this.ratio=v}});
for(const preset of ['low','medium','high','ultra'])for(const dpr of [1,1.5,2,2.75,3,4])for(const touch of [false,true]){
 const r=makeRenderer();r.ratio=initialPixelRatio87(r,preset,0,false,dpr,touch);assert.equal(r.ratio,dpr);assert.equal(r.apexAutoRatioMinHD,dpr);assert.equal(r.apexAutoRatioMax87,dpr);
 const sample=onlineResolution87(r,{resolutionScale:0,frameLimit:60},false);
 for(let t=0;t<=30000;t+=70)sample(t,true);assert.equal(r.ratio,dpr);
 let q=fP();for(let i=0;i<20;i++){let out=pP(q,r.ratio,r.apexAutoRatioMax87,100,60,!r.apexNativeHD,r.apexAutoRatioMinHD);q=out.state;assert.equal(out.ratio,dpr);}
}
const fixed=makeRenderer();assert.equal(initialPixelRatio87(fixed,'ultra',1.25,false,3,true),3.75);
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
console.log('Native HD fixed for 48 hardware/preset/DPR/touch permutations; legacy settings upgrade and software compatibility PASS');
'''
subprocess.run(['node','--input-type=commonjs','-'],input=code,text=True,check=True)
