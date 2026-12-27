import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EMOTES,CHARACTERS,OUTFIT_BUNDLES} from './catalog';
import {EmotePlayback,EMOTE_FADE_SECONDS,EMOTE_INTERRUPT_SECONDS} from './animation/emotePlayback';
import {animateHumanRig,buildHumanRig,type RigPoseInput} from './three/characterBuilder';

test('all cosmetic clips begin at zero and blend to/from idle with exact local phase',()=>{
  for(const emote of EMOTES){
    const playback=new EmotePlayback();
    playback.play(emote);
    assert.equal(playback.frame?.phase,0);
    assert.equal(playback.frame?.weight,0);
    const entering=playback.step(EMOTE_FADE_SECONDS/2)!;
    assert.ok(entering.weight>0&&entering.weight<1);
    assert.equal(playback.step(EMOTE_FADE_SECONDS/2)?.weight,1);
    const ending=playback.step(emote.durationSec-EMOTE_FADE_SECONDS*1.5)!;
    assert.ok(ending.ending);
    assert.ok(ending.weight>0&&ending.weight<1);
    assert.equal(playback.step(EMOTE_FADE_SECONDS),null);
  }
});

test('rapid replay or switch queues only the latest clip and fades the current gesture first',()=>{
  const player=new EmotePlayback();
  player.play(EMOTES[0]);
  player.step(.5);
  player.play(EMOTES[1]);
  player.play(EMOTES[2]);
  const fading=player.step(EMOTE_INTERRUPT_SECONDS/2)!;
  assert.equal(fading.emote.id,EMOTES[0].id);
  assert.ok(fading.ending&&fading.weight<1);
  const next=player.step(EMOTE_INTERRUPT_SECONDS)!;
  assert.equal(next.emote.id,EMOTES[2].id);
  assert.equal(next.phase,0);
  assert.equal(next.weight,0);
  player.step(.6);
  player.play(EMOTES[3]);
  player.stop(); // cancel the queued clip, not only the current clip
  assert.equal(player.step(EMOTE_INTERRUPT_SECONDS+.01),null);
});

test('cosmetic pose weight zero matches normal idle and full Heart differs from Salute',()=>{
  const hero=CHARACTERS[0];
  const outfit=OUTFIT_BUNDLES.find(x=>x.id==='field_operator')??OUTFIT_BUNDLES[0];
  const rig=buildHumanRig(hero,outfit,null,1,{detailed:false,realistic:false});
  const base:RigPoseInput={time:1,moveSpeed:0,isAiming:false,isCrouching:false,isJumping:false,isKnocked:false,fireKick:0};
  animateHumanRig(rig,base);
  const idleArm=rig.rightArm.quaternion.clone();
  const idleHip=rig.hips.position.clone();
  for(const emote of EMOTES){
    animateHumanRig(rig,{...base,emote:emote.animType,emoteElapsed:1,emotePhase:.5,emoteWeight:0});
    assert.ok(rig.rightArm.quaternion.angleTo(idleArm)<1e-6,emote.id+' begins at idle orientation');
    assert.ok(rig.hips.position.distanceTo(idleHip)<1e-6,emote.id+' begins at idle height');
  }
  animateHumanRig(rig,{...base,emote:'heart',emotePhase:.5,emoteElapsed:1,emoteWeight:1});
  const heart=rig.leftArm.quaternion.clone();
  animateHumanRig(rig,{...base,emote:'salute',emotePhase:.5,emoteElapsed:1,emoteWeight:1});
  assert.ok(heart.angleTo(rig.leftArm.quaternion)>.2);
});
