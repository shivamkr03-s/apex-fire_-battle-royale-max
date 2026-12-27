import test from 'node:test';
import assert from 'node:assert/strict';
import { CombatEngine,type CombatHudSnapshot } from './three/CombatEngine';
import { areAllies, route, intercept, groundAt, Space } from './physics/space';
import { addLootToBackpack, createBackpack } from './rules';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { readFileSync } from 'node:fs';
import { copyOperator } from './animation/skin';
import * as THREE from 'three';

test('BR fire, knockdown and revival agree on squad identity',()=>{
  const bot=(i:number)=>({id:'enemy_'+i,team:'B'});
  assert.equal(areAllies(bot(0),bot(1),true,1),false);
  assert.equal(areAllies(bot(0),bot(1),true,2),true);
  assert.equal(areAllies(bot(1),bot(2),true,2),false);
  assert.equal(areAllies(bot(1),bot(4),false,4),true);
});
test('door blocks sight and movement until opened, stair tops support feet',()=>{
  const wall={id:'w',minX:-1,maxX:1,minZ:2,maxZ:3,maxY:3,opened:false};
  const p={x:0,y:0,z:0},q={x:0,y:0,z:6};
  const space=new Space([wall]);
  assert.ok(intercept(p,q,space.near(0,0,9))<1);
  assert.notEqual(route(p,q,[wall]).x,0);
  wall.opened=true;
  assert.equal(intercept(p,q,space.near(0,0,9)),1);
  assert.equal(groundAt(0,2,2.84,[{...wall,opened:false}],0),3);
  assert.equal(groundAt(0,4,2.84,[wall],0),0);
});
test('oversized stacks split uniquely, inventory overflow is atomic',()=>{
  const item={id:'heal',name:'bandage',maxStack:5,kind:'bandage',count:9,rarity:'rare'} as const;
  const bp=addLootToBackpack(createBackpack(2),item).next;
  assert.deepEqual(bp.items.map(i=>i.count),[5,4]);
  assert.notEqual(bp.items[0].id,bp.items[1].id);
  const res=addLootToBackpack(bp,item);
  assert.equal(res.added,false);
  assert.equal(res.next,bp);
});
test('GLB skins load with bound skeletons, clips and independently poseable limbs', async()=>{
  for (const quality of ['field','studio']) {
    const bytes=readFileSync('public/assets/characters/phantom-'+quality+'.glb');
    const {scene,animations}=await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer,'');
    assert.equal(animations.length,6);
    for(const clip of animations)assert.ok(clip.tracks.filter(t=>t.name.endsWith('.quaternion')).length>=24);
    const body=copyOperator(scene);
    assert.ok(body.getObjectByName('leftForearm'));
    assert.ok(body.getObjectByName('headWorldAnchor'));
    body.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(body,true);
    assert.ok(bounds.max.y>1.72 && bounds.max.y<1.9);
    assert.ok(Math.abs(bounds.min.y)<.02);
  }
});
test('consecutive 50-participant matches reach landing, elimination and exactly one result',()=>{
  for(const mapId of ['emerald_island','ember_coast','suryagarh'] as const){
    let hud!:CombatHudSnapshot, results=0;
    const start=performance.now();
    const game=new CombatEngine(null,{mode:'br_ranked',mapId,playerName:'Test',characterId:'phantom',outfitId:mapId==='suryagarh'?'coast_ranger':'golden_oni',
      primaryWeaponId:'m4a1_draco',evoLevel:1,graphicsPreset:'low',sensitivity:1,sfxVolume:0,
      onHudUpdate:s=>hud=s,onMatchFinished:()=>results++});
    const ready=performance.now();
    assert.equal(hud.totalCount,50);
    assert.equal(hud.phase,'plane');
    game.advanceSimulation(240);
    game.triggerJump();
    game.advanceSimulation(60);
    assert.equal(hud.phase,'freefall');
    game.deployParachute();
    game.setTouchMove(0,-1);
    game.advanceSimulation(60*(mapId==='emerald_island'?5:19));
    assert.ok(['active','match_end'].includes(hud.phase));
    game.setTouchMove(0,0);
    game.setTouchFire(true);
    game.advanceSimulation(18);
    game.setTouchFire(false);
    assert.ok(hud.slots[0].mag<hud.slots[0].maxMag || results);
    game.advanceSimulation(60*620);
    assert.equal(results,1);
    assert.equal(hud.phase,'match_end');
    const {time}=game.advanceSimulation(20);
    assert.equal(results,1);
    console.log(mapId,'world ms',Math.round(ready-start),'simulated s',time.toFixed(2),'sim ms',Math.round(performance.now()-ready),'survivors',hud.aliveCount);
    game.dispose();
  }
});
test('training replenishes the player after 2.5 seconds of game time and remains active',()=>{
  let hud!:CombatHudSnapshot;
  const game=new CombatEngine(null,{mode:'training',mapId:'ember_coast',playerName:'Test',characterId:'phantom',outfitId:'golden_oni',
    primaryWeaponId:'m4a1_draco',evoLevel:1,graphicsPreset:'low',sensitivity:1,sfxVolume:0,
    onHudUpdate:s=>hud=s,onMatchFinished:()=>assert.fail('training should stay active')});
  try {
    const player=game['player'];
    const walls=player.glooWalls;
    player.position.set(0,0,56);player.yaw=0;
    game.triggerGlooWall();game.triggerGlooWall();
    assert.equal(player.glooWalls,walls-1,'overlapping cover should be rejected without spending a second charge');
    game.switchWeaponSlot(1);game.advanceSimulation(2);
    assert.equal(player.activeSlot,1);
    assert.ok(player.rig.torso.getObjectByName('slungPrimary'));
    game.switchWeaponSlot(0);game.advanceSimulation(2);
    assert.equal(player.rig.torso.getObjectByName('slungPrimary'),undefined);
    game['applyDamage'](null,player,500,false,'test',player.position);
    game.advanceSimulation(145);
    assert.equal(hud.hp,0);
    game.advanceSimulation(10);
    assert.equal(hud.hp,hud.maxHp);
    assert.equal(hud.phase,'active');
    assert.equal(hud.aliveCount,6);
    assert.equal(hud.slots[0].mag,hud.slots[0].maxMag);
  } finally {game.dispose();}
});
