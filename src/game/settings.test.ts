import test from 'node:test';import assert from 'node:assert/strict';
import {defaultSettings,sanitizeSettings,loadSavedSettings} from './settings';
test('malformed saved preferences cannot create invalid renderer or off-range audio settings',()=>{
 const s=sanitizeSettings({graphicsPreset:'unknown',controlScheme:42,sensitivity:NaN,sfxVolume:99,bgmVolume:-1,autoFire:'true',hudLayout:{joystick:{dx:Infinity,dy:12,scale:-99},fire:null},frameLimit:9999,resolutionScale:10,fieldOfView:500,bindings:JSON.parse('{"KeyA":"KeyW","__proto__":"KeyQ","fake":"evil"}')},defaultSettings({cores:8,touch:true}));
 assert.equal(s.graphicsPreset,'medium');assert.equal(s.controlScheme,'auto');assert.equal(s.sensitivity,1);assert.equal(s.sfxVolume,1);assert.equal(s.bgmVolume,0);assert.equal(s.autoFire,false);assert.deepEqual(s.hudLayout.joystick,{dx:0,dy:12,scale:.7});assert.deepEqual(s.hudLayout.fire,{dx:0,dy:0,scale:1});assert.equal(s.frameLimit,60);assert.equal(s.resolutionScale,0);assert.equal(s.fieldOfView,85);assert.deepEqual(s.bindings,{KeyA:'KeyW'});
});
test('valid prior preferences and custom controls survive normalization; headless defaults are safe',()=>{
 const v={...defaultSettings(),graphicsPreset:'ultra' as const,controlScheme:'touch' as const,sensitivity:1.3,frameLimit:90,resolutionScale:.67,bindings:{ArrowUp:'KeyW'},hudLayout:{...defaultSettings().hudLayout,fire:{dx:80,dy:-45,scale:1.2}}};
 const s=sanitizeSettings(v);assert.equal(s.graphicsPreset,'ultra');assert.equal(s.frameLimit,90);assert.equal(s.resolutionScale,.67);assert.deepEqual(s.bindings,v.bindings);assert.deepEqual(s.hudLayout.fire,v.hudLayout.fire);assert.equal(loadSavedSettings().graphicsPreset,'high');
});
