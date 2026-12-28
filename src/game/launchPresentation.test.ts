import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import { launchDetails, MatchLoading } from '../components/LaunchPresentation';
import { TitleSplash } from '../components/TitleSplash';
import { SettingsModal } from '../components/SettingsModal';
import {defaultSettings} from './settings';
const settings={...defaultSettings(),graphicsPreset:'ultra' as const,controlScheme:'touch' as const,resolutionScale:.67,frameLimit:45};
test('launch title and local briefing use actual route and selected device settings',()=>{
 const details=launchDetails('br_ranked','suryagarh','duo',settings);
 assert.equal(details.map,'Suryagarh Island');assert.equal(details.mode,'Battle Royale');assert.equal(details.format,'DUO');
 assert.equal(details.controls,'Touch controls');assert.equal(details.resolution,'67%');assert.equal(details.frameLimit,'45 FPS');
 const title=renderToStaticMarkup(React.createElement(TitleSplash,{onStart:()=>{},details}));
 assert.match(title,/Suryagarh Island/);assert.match(title,/Battle Royale/);assert.match(title,/data-start="true"/);assert.match(title,/ULTRA preset selected/);
});
test('loading is indeterminate, not a false progress percentage, and includes real fallback actions',()=>{
 const details=launchDetails('cs_ranked','coastal_village','solo',settings);
 const props={details,onReturn:()=>{},onLow:()=>{},low:false};
 const markup=renderToStaticMarkup(React.createElement(MatchLoading,props));
 assert.match(markup,/Saltwind Village/);assert.match(markup,/CS-RANKED/);assert.match(markup,/role="status"/);
 assert.match(markup,/first game-state update/);assert.match(markup,/no estimated percentage/);assert.doesNotMatch(markup,/aria-valuenow/);
 assert.match(markup,/Return to lobby/);assert.match(markup,/Retry on Low/);assert.doesNotMatch(renderToStaticMarkup(React.createElement(MatchLoading,{...props,low:true})),/Retry on Low/);
});
test('settings present selected graphics and touch choices and retain all saved controls',()=>{
 const markup=renderToStaticMarkup(React.createElement(SettingsModal,{settings,onChange:()=>{},onClose:()=>{}}));
 assert.match(markup,/role="dialog"/);assert.match(markup,/aria-labelledby="settings-title"/);assert.match(markup,/aria-pressed="true"[^>]*><strong>ultra/);
 assert.match(markup,/Render resolution/);assert.match(markup,/Match frame limit/);assert.match(markup,/BACKGROUND MUSIC/i);
 assert.match(markup,/SFX VOLUME/);assert.match(markup,/LOCAL MATCH KEYBOARD CONTROLS/);assert.match(markup,/Restore defaults/);
});
test('Battle Royale opening keeps only essential status visible and folds diagnostic details',()=>{
 const details=launchDetails('br_ranked','suryagarh','solo',settings);
 assert.equal(details.compact,true);
 const markup=renderToStaticMarkup(React.createElement(MatchLoading,{details,onReturn:()=>{},onLow:()=>{},low:false}));
 assert.match(markup,/match-launch-compact/);assert.match(markup,/Loading local match/);
 assert.match(markup,/<details class="launch-optional-details"><summary>Match details<\/summary>/);
 assert.doesNotMatch(markup,/<details[^>]+open/);assert.doesNotMatch(markup,/launch-compass/);
 assert.match(markup,/Local bots/);assert.match(markup,/Return to lobby/);assert.match(markup,/Retry on Low/);
 assert.doesNotMatch(markup,/aria-valuenow/);
});
