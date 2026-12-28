import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createDefaultProfile,normalizeProfile} from './profile';
import {BarrierShowcaseModal} from '../components/BarrierShowcaseModal';
import {BARRIER_SKINS,normalizeBarrierSkin} from './barrierCollection';
import {CombatEngine} from './three/CombatEngine';

test('cosmetic preference defaults and round-trips without changing an existing profile',()=>{
 const base=createDefaultProfile();assert.equal(base.equippedBarrierSkinId,'standard');
 const legacy={...base,gold:4321,diamonds:234,equippedCharacterId:'titan',equippedBarrierSkinId:undefined};
 assert.equal(normalizeProfile(legacy).equippedBarrierSkinId,'standard');
 for(const item of BARRIER_SKINS){
  const p=normalizeProfile({...legacy,equippedBarrierSkinId:item.id});
  assert.equal(p.equippedBarrierSkinId,item.id);assert.equal(p.gold,legacy.gold);assert.equal(p.diamonds,legacy.diamonds);assert.equal(p.equippedCharacterId,legacy.equippedCharacterId);
 }
 assert.equal(normalizeBarrierSkin('unknown'),'standard');
});
test('actual gallery markup has three selectable free original styles and clearly distinguishes equipped/preview',()=>{
 const markup=renderToStaticMarkup(React.createElement(BarrierShowcaseModal,{equippedId:'solar_obsidian',onClose:()=>{},onEquip:()=>{}}));
 for(const item of BARRIER_SKINS)assert.match(markup,new RegExp('Inspect '+item.name));
 assert.match(markup,/EQUIPPED FOR LOCAL MATCHES/);
 assert.match(markup,/Appearance only/);assert.match(markup,/No currency spent/);
 assert.match(markup,/PREPARING 3D/);assert.doesNotMatch(markup,/LIVE 3D SCULPTURE/);
});
test('selected cosmetic is the actual local training cover, with unchanged existing inventory and envelope',()=>{
 const game=new CombatEngine(null,{mode:'training',mapId:'ember_coast',playerName:'Test',characterId:'phantom',outfitId:'field_operator',
  primaryWeaponId:'m4a1_draco',barrierSkinId:'glacial_crest',evoLevel:1,graphicsPreset:'low',sensitivity:1,sfxVolume:0,
  onHudUpdate:()=>{},onMatchFinished:()=>{}});
 try{
  const p=game['player'],charges=p.glooWalls;
  p.position.set(0,0,56);p.yaw=0;
  game.triggerGlooWall();
  assert.equal(p.glooWalls,charges-1);
  const group=game['glooGroup'];assert.equal(group.children.length,1);
  const style=group.children[0];assert.equal(style.userData.fluxSkinId,'glacial_crest');
  assert.ok(style.getObjectByName('flux-sculpted-facets'));
  const existing=game['world'].obstacles.find(o=>o.id.startsWith('gloo_'))!;
  assert.equal(existing.mesh,style);
  assert.ok(Math.abs(existing.maxX-existing.minX-3.72)<1e-8);
  assert.ok(Math.abs(existing.maxZ-existing.minZ-.86)<1e-8);
  assert.ok(Math.abs(existing.maxY-(existing.minY??0)-2.3)<1e-8);
  game.triggerGlooWall();assert.equal(p.glooWalls,charges-1);assert.equal(group.children.length,1);
 }finally{game.dispose();}
});
