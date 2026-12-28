import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {defaultSettings,sanitizeSettings} from './settings';
import {MasterAudioControl} from '../components/MasterAudioControl';
import {SettingsModal} from '../components/SettingsModal';

test('master/audio mute defaults preserve previous behavior and normalized persisted independent values',()=>{
 const legacy=sanitizeSettings({sfxVolume:.3,bgmVolume:.9});assert.equal(legacy.masterVolume,1);assert.equal(legacy.audioMuted,false);
 assert.equal(legacy.sfxVolume,.3);assert.equal(legacy.bgmVolume,.9);
 const restored=sanitizeSettings(JSON.parse(JSON.stringify({...defaultSettings(),masterVolume:.45,audioMuted:true,sfxVolume:.2,bgmVolume:.8})));
 assert.equal(restored.masterVolume,.45);assert.equal(restored.audioMuted,true);assert.equal(restored.sfxVolume,.2);assert.equal(restored.bgmVolume,.8);
 const invalid=sanitizeSettings({masterVolume:9,audioMuted:'true'});assert.equal(invalid.masterVolume,1);assert.equal(invalid.audioMuted,false);
 assert.equal(sanitizeSettings({masterVolume:-1}).masterVolume,0);
});
test('master audio control and existing sliders expose actual saved state and retain mute separately',()=>{
 const settings={...defaultSettings(),masterVolume:.45,audioMuted:true,sfxVolume:.2,bgmVolume:.8};
 const control=renderToStaticMarkup(React.createElement(MasterAudioControl,{settings,onChange:()=>{}}));
 assert.match(control,/aria-label="Master volume"/);assert.match(control,/45%/);assert.match(control,/aria-label="Mute all audio" aria-pressed="true"/);assert.match(control,/Saved volume levels are kept/);
 const modal=renderToStaticMarkup(React.createElement(SettingsModal,{settings,onChange:()=>{},onClose:()=>{}}));
 assert.match(modal,/Master volume/);assert.match(modal,/SFX VOLUME/);assert.match(modal,/Background music/);
});
