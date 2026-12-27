import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {recoveryMode,RecoveryScreen,selectRecoveryPreset} from '../components/GraphicsRecovery';
test('WebGL failures produce a useful readable recovery screen without claiming the game is playable',()=>{
 assert.equal(recoveryMode(new Error('THREE.WebGLRenderer: Error creating WebGL context.')),'graphics');
 assert.equal(recoveryMode(new Error('failed loading assets')),'startup');
 const markup=renderToStaticMarkup(React.createElement(RecoveryScreen,{mode:'graphics',retry:()=>{},low:()=>{}}));
 assert.match(markup,/3D graphics unavailable/);assert.match(markup,/WebGL 2/);assert.match(markup,/Retry with Low graphics/);assert.match(markup,/role="alert"/);
});
test('low recovery preserves custom controls and profile data while using safe graphics preferences',()=>{
 const storage=new Map<string,string>([['apex_fire_settings_v1',JSON.stringify({sensitivity:.8,hudLayout:{jump:{dx:12}},graphicsPreset:'ultra',bgmVolume:.1})],['apex_fire_offline_v2','profile']]);
 selectRecoveryPreset({getItem:key=>storage.get(key)??null,setItem:(key,value)=>{storage.set(key,value)}});
 const p=JSON.parse(storage.get('apex_fire_settings_v1')!);assert.equal(p.graphicsPreset,'low');assert.equal(p.frameLimit,30);assert.equal(p.sensitivity,.8);assert.equal(p.hudLayout.jump.dx,12);assert.equal(p.bgmVolume,.1);assert.equal(storage.get('apex_fire_offline_v2'),'profile');
});
