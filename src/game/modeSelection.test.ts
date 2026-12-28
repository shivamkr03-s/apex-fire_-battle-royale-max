import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {GAME_MODES,MAPS_INFO,type GameModeId,type MapId} from './catalog';
import {compatibleMapsForMode,defaultModeSelection,nextPreviewMap,shownPreview,ModeSelectModal} from '../components/ModeSelectModal';
import {districts,isIsland} from './mapCartography';

test('all original mode default map and map selection restrictions remain unchanged',()=>{
 for(const m of GAME_MODES){
  assert.deepEqual(defaultModeSelection(m.id),[m.id,m.defaultMap]);
  const islands=m.id.startsWith('br_')||m.id==='training';
  const maps=compatibleMapsForMode(m.id);
  assert.equal(maps.length,islands?3:4);
  assert.ok(maps.includes(m.defaultMap));
  assert.equal(maps.includes('meridian_court'),!islands);
  assert.ok(compatibleMapsForMode(m.id).every(id=>isIsland(id)===islands),m.id);
 }
});
test('non-destructive preview navigation wraps only within current compatible maps',()=>{
 for(const {id} of GAME_MODES){
  const maps=compatibleMapsForMode(id),selected=maps[0];
  assert.equal(shownPreview(id,selected,null),selected);
  assert.equal(nextPreviewMap(id,selected,-1),maps.at(-1));
  assert.equal(nextPreviewMap(id,maps.at(-1)!,1),selected);
  assert.equal(shownPreview(id,selected,maps[1]),maps[1]);
  const wrong=(Object.keys(MAPS_INFO) as MapId[]).find(x=>!maps.includes(x))!;
  assert.equal(shownPreview(id,selected,wrong),selected);
  assert.equal(nextPreviewMap(id,wrong,1),maps[1]);
 }
});
const view=(mode:GameModeId,map:MapId)=>renderToStaticMarkup(React.createElement(ModeSelectModal,{
 selectedMode:mode,selectedMap:map,graphicsPreset:'low',onSelect:()=>{},onClose:()=>{},onLaunchCustomRoom:()=>{},
}));
test('actual rendered offline mode selection exposes six modes, correct selected map, genuine island charts and one live viewer',()=>{
 const html=view('br_ranked','suryagarh');
 assert.equal((html.match(/data-mode-id=/g)||[]).length,6);
 assert.equal((html.match(/data-map-id=/g)||[]).length,3);
 assert.match(html,/aria-pressed="true" data-mode-id="br_ranked"/);
 assert.match(html,/data-map-id="suryagarh"><button type="button" class="mode-map-main" aria-pressed="true"/);
 for(const map of compatibleMapsForMode('br_ranked')){
  assert.match(html,new RegExp(MAPS_INFO[map].name+' terrain chart'));
  assert.ok(districts(map).length>0);
 }
 assert.equal((html.match(/Preparing selected 3D map…/g)||[]).length,1);
 assert.match(html,/OFFLINE PLAY/);
 assert.doesNotMatch(html,/OPEN ONLINE ARENA/);
 assert.match(html,/CURRENT SELECTION[\s\S]*BR Ranked[\s\S]*Suryagarh Island[\s\S]*CONFIRM SELECTION/);
 assert.match(html,/Preview Ember Coast/);
});
test('arena selector uses honest unlabeled-preview placeholders before real snapshots, never island art',()=>{
 const html=view('cs_ranked','coastal_village');
 assert.match(html,/aria-pressed="true" data-mode-id="cs_ranked"/);
 assert.equal((html.match(/data-map-id=/g)||[]).length,4);
 for(const id of compatibleMapsForMode('cs_ranked'))assert.match(html,new RegExp('data-map-id="'+id+'"'));
 assert.doesNotMatch(html,/Island terrain and districts/);
 assert.equal((html.match(/SELECT FOR 3D/g)||[]).length,4);
 assert.match(html,/CURRENT SELECTION[\s\S]*CS Ranked[\s\S]*Saltwind Village/);
});

test('new original Meridian court is selectable in local squad/duel modes without changing the island list or the prior defaults',()=>{
  for(const mode of ['cs_ranked','cs_casual','lone_wolf'] as const){
   assert.ok(compatibleMapsForMode(mode).includes('meridian_court'));
   const html=view(mode,'meridian_court');
   assert.match(html,/data-map-id="meridian_court"><button type="button" class="mode-map-main" aria-pressed="true"/);
   assert.match(html,/CURRENT SELECTION[\s\S]*Meridian Fight Court/);
  }
  for(const mode of ['br_ranked','br_casual','training'] as const)assert.ok(!compatibleMapsForMode(mode).includes('meridian_court'));
});
