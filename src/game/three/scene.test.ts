import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CHARACTERS, OUTFIT_BUNDLES, WEAPONS } from '../catalog';
import { animateHumanRig, buildHumanRig } from './characterBuilder';
import { buildCombatWorld } from './worldBuilder';
import { buildDropPlane } from './vehicleBuilder';
import type { ProceduralTexturePack } from './materials';

const rifle = WEAPONS.find(w => w.id === 'm4a1_draco')!;
const idle = { time: 1, moveSpeed: 0, isAiming: false, isJumping: false, isCrouching: false, isKnocked: false, fireKick: 0 };

test('stance transitions keep boots on the floor and the off hand on the rifle', () => {
  const rig = buildHumanRig(CHARACTERS[0], OUTFIT_BUNDLES[0], rifle);
  for (const isCrouching of [false, true]) {
    animateHumanRig(rig, { ...idle, isCrouching });
    rig.root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(rig.hips, true);
    assert.ok(Math.abs(bounds.min.y) < .015);
    const hand = rig.leftForearm.localToWorld(new THREE.Vector3(0, -.299, 0));
    const { support, lift } = rig.weaponMount.userData;
    const grip = rig.weaponMount.localToWorld(new THREE.Vector3(support, lift, 0));
    assert.ok(hand.distanceTo(grip) < .01);
  }
});

test('aimed barrel tracks pitch and heading independently of gait', () => {
  const rig = buildHumanRig(CHARACTERS[0], OUTFIT_BUNDLES[0], rifle);
  const yaw = .87;
  rig.root.rotation.y = yaw;
  let time = 0;
  for (const pitch of [-.45, 0, .5]) {
    for (let i = 1; i <= 60; i++) {
      time += 1 / 60;
      animateHumanRig(rig, { ...idle, isAiming: true, pitch, moveSpeed: .5, time });
    }
    rig.root.updateMatrixWorld(true);
    const barrel = new THREE.Vector3(1, 0, 0).transformDirection(rig.weaponMount.matrixWorld);
    const expected = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    assert.ok(barrel.angleTo(expected) < .001);
  }
});

test('shared outfit templates have independent joints and weapon mounts', () => {
  for (const outfit of OUTFIT_BUNDLES) {
    const a = buildHumanRig(CHARACTERS[0], outfit, rifle);
    const b = buildHumanRig(CHARACTERS[0], outfit, rifle);
    animateHumanRig(a, { ...idle, isParachuting: true });
    assert.notEqual(a.head, b.head);
    assert.equal(a.weaponMount.visible, false);
    assert.equal(b.weaponMount.visible, true);
    assert.notEqual(a.leftArm.rotation.x, b.leftArm.rotation.x);
  }
});

test('all terrain, landmark and transport meshes have finite bounds', () => {
  const map = new THREE.CanvasTexture({} as HTMLCanvasElement);
  const textures: ProceduralTexturePack = {
    sandstone: map, cobble: map, wood: map, grass: map, tarmac: map,
    contactShadow: map, bumpNoise: map, water: map, dispose: () => map.dispose(),
  };
  const plane = buildDropPlane();
  assert.equal(plane.propellers.length, 4);
  const groups = [plane.group];
  for (const id of ['suryagarh','ember_coast','emerald_island', 'mill_yard', 'skydeck_arena', 'coastal_village'] as const) {
    const world = buildCombatWorld(id, textures);
    if(id==='suryagarh'||id==='ember_coast'){const full=world.group.children.find(o=>o.userData.flightTerrainFull) as THREE.Mesh;const low=world.group.children.find(o=>o.userData.flightTerrainLow) as THREE.Mesh;assert.ok(full.visible&&!low.visible);assert.ok(low.geometry.index!.count<full.geometry.index!.count*.2);}
    assert.ok(world.spawnPointsA.length && world.spawnPointsB.length);
    assert.ok(world.obstacles.length);
    if(id==='suryagarh'){
      assert.equal(world.arenaRadius,1247);
      assert.ok(world.vehicles.length>=25);
      assert.ok(world.obstacles.filter(o=>o.door).length>=100);
      assert.ok(world.lootSpots.length>=150);
      assert.ok(world.group.getObjectByName('Royal Fort'));
    }
    groups.push(world.group);
  }
  for (const group of groups) {
    group.traverse(part => {
      if (!(part instanceof THREE.Mesh)) return;
      part.geometry.computeBoundingSphere();
      assert.ok(Number.isFinite(part.geometry.boundingSphere?.radius));
    });
  }
  textures.dispose();
});
