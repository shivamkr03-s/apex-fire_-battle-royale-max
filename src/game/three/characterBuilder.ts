import { disposeTree } from '../animation/skin';
import { Motion } from '../animation/Motion';
import { createBody } from './operator';
import {attachFieldOperator,fieldVariantFor} from './fieldOperator';
import { Surface } from './modeling';
import {attachFoxCompanion} from './companionVisual';
import * as THREE from 'three';
import type { CharacterHero, EmoteDef, OutfitBundle, PetDef, WeaponDef } from '../catalog';
import { buildWeaponMesh } from './weaponBuilder';

export interface HumanRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  weaponMount: THREE.Group;
  leftLeg: THREE.Group;
  leftShin: THREE.Group;
  rightLeg: THREE.Group;
  rightShin: THREE.Group;
  leftAnkle: THREE.Group;
  rightAnkle: THREE.Group;
  motion: Motion;
  stride: number;
  lastPoseTime?: number;
  aim: number;
  contactShadow?: THREE.Mesh;
  headWorldAnchor: THREE.Object3D;
  visualPose?:()=>void;
}

export interface RigPoseInput {
  time: number;
  moveSpeed: number; // 0 = idle, 1 = walk/run, >1.2 = sprint
  isAiming: boolean;
  isCrouching: boolean;
  isJumping: boolean;
  isKnocked: boolean;
  isParachuting?: boolean;
  isFreeFalling?: boolean;
  isVaulting?: boolean;
  pitch?: number;
  reload?: number;
  heal?: number;
  forward?: number;
  strafe?: number;
  fireKick: number; // 0..1 decaying recoil kick
  emote?: EmoteDef['animType'] | null;
  emotePhase?: number;
}

export function buildHumanRig(
  hero: CharacterHero,
  outfit: OutfitBundle,
  weapon: WeaponDef | null,
  evoLevel: number = 7,
  options?: { contactShadowTex?: THREE.Texture; detailed?: boolean; realistic?:boolean },
): HumanRig {
  const root = new THREE.Group();
  root.name = `char_${hero.id}_${outfit.id}`;

  let contactShadow: THREE.Mesh | undefined;
  if (options?.contactShadowTex) {
    contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.15),
      new THREE.MeshBasicMaterial({
        map: options.contactShadowTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.015;
    root.add(contactShadow);
  }

  const variant=options?.realistic===false?null:fieldVariantFor(hero.id,outfit.id);
  const externalSkin=variant!==null;
  // External skin needs only the lightweight fallback and control skeleton.
  const hips = createBody(hero, outfit, externalSkin ? false : (options?.detailed ?? true));
  root.add(hips);
  const joint = (name: string) => hips.getObjectByName(name) as THREE.Group;
  const torso = joint('torso');
  const weaponMount = new THREE.Group();
  torso.add(weaponMount);
  const rig:HumanRig = {
    root, hips, torso, weaponMount, contactShadow, motion: new Motion(hips, hips.animations.length ? hips.animations : undefined), stride: 0, aim: 0,
    head: joint('head'), headWorldAnchor: joint('headWorldAnchor'),
    leftArm: joint('leftArm'), rightArm: joint('rightArm'),
    leftForearm: joint('leftForearm'), rightForearm: joint('rightForearm'),
    leftAnkle: joint('leftAnkle'), rightAnkle: joint('rightAnkle'),
    leftLeg: joint('leftLeg'), rightLeg: joint('rightLeg'),
    leftShin: joint('leftShin'), rightShin: joint('rightShin'),
  };
  attachWeaponToRig(rig, weapon, evoLevel);
  animateHumanRig(rig, { time: 0, moveSpeed: 0, isAiming: false, isCrouching: false, isJumping: false, isKnocked: false, fireKick: 0 });
  if(variant)attachFieldOperator(rig,variant);
  return rig;
}

export function attachWeaponToRig(rig: HumanRig, weapon: WeaponDef | null, evoLevel: number = 7): void {
  if (rig.weaponMount.children.length) rig.motion.draw = 1;
  disposeTree(rig.weaponMount);
  while (rig.weaponMount.children.length > 0) {
    rig.weaponMount.remove(rig.weaponMount.children[0]);
  }
  if (weapon) {
    const wMesh = buildWeaponMesh(weapon, evoLevel);
    const compact = weapon.silhouette === 'pistol';
    const melee = weapon.silhouette === 'melee';
    const length = weapon.silhouette === 'sniper' ? .62 : weapon.silhouette === 'smg' ? .34 : .46;
    wMesh.scale.setScalar(melee ? 1 : .87);
    wMesh.position.set(melee ? 0 : compact ? .08 : length * .21, melee ? 0 : compact ? .07 : .095, 0);
    rig.weaponMount.userData.support = compact ? .058 : melee ? .24 : length * .45 + .115;
    rig.weaponMount.userData.lift = compact ? 0 : melee ? 0 : .068;
    rig.weaponMount.add(wMesh);
  }
}

export function animateHumanRig(rig:HumanRig,pose:RigPoseInput):void{
  animateHumanRigControls(rig,pose);
  rig.visualPose?.();
}
function animateHumanRigControls(rig: HumanRig, pose: RigPoseInput): void {
  const { time, moveSpeed, isAiming, isCrouching, isJumping, isKnocked, isParachuting, isFreeFalling, isVaulting, fireKick, emote } = pose;

  const dt = Math.min(.08, Math.max(0, time - (rig.lastPoseTime ?? time)));
  rig.lastPoseTime = time;
  const reload = Math.sin((pose.reload ?? 0)*Math.PI);
  const heal = Math.sin((pose.heal ?? 0)*Math.PI);
  const motion = rig.motion;
  motion.step(dt, isCrouching, moveSpeed, reload, heal);
  rig.aim = THREE.MathUtils.damp(rig.aim, isAiming || fireKick > .02 ? 1 : 0, 22, dt);
  rig.weaponMount.visible = !(emote || isKnocked || isParachuting || isVaulting || isFreeFalling);
  rig.hips.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.leftAnkle.rotation.set(0, 0, 0);
  rig.rightAnkle.rotation.set(0, 0, 0);
  rig.leftForearm.rotation.set(0, 0, 0);
  rig.rightForearm.rotation.set(0, 0, 0);
  if (rig.contactShadow) rig.contactShadow.visible = !(isFreeFalling || isParachuting || isJumping || isVaulting);

  // Knocked down state (on knees / crawling)
  if (isKnocked) {
    rig.hips.position.y = .575;
    rig.hips.rotation.x = 0.0;
    rig.torso.rotation.set(0.88, 0, 0);
    rig.head.rotation.set(-0.3, Math.sin(time * 2) * 0.12, 0);
    const crawl = Math.sin(time * 4) * moveSpeed * 0.35;
    rig.leftLeg.rotation.set(-.25 + crawl, 0, 0);
    rig.rightLeg.rotation.set(-.25 - crawl, 0, 0);
    rig.leftShin.rotation.x = 2.06;
    rig.rightShin.rotation.x = 2.06;
    rig.leftAnkle.rotation.x = rig.rightAnkle.rotation.x = -.4;
    rig.leftArm.rotation.set(-0.94 + crawl, 0, 0.2);
    rig.rightArm.rotation.set(-0.94 - crawl, 0, -0.2);
    rig.leftForearm.rotation.x = -0.3;
    rig.rightForearm.rotation.x = -0.3;
    return;
  }

  // Skydiving Free-Fall Belly Arch
  if (isFreeFalling) {
    rig.hips.position.y = 0.92;
    rig.hips.rotation.x = 1.25 + Math.sin(time * 4) * 0.05;
    rig.torso.rotation.set(-0.22, Math.sin(time * 3) * 0.08, 0);
    rig.head.rotation.set(-0.55, 0, 0);
    rig.leftArm.rotation.set(-0.7, 0, 0.95);
    rig.rightArm.rotation.set(-0.7, 0, -0.95);
    rig.leftForearm.rotation.x = -0.5;
    rig.rightForearm.rotation.x = -0.5;
    rig.leftLeg.rotation.set(0.25 + Math.sin(time * 7) * 0.08, 0, 0.18);
    rig.rightLeg.rotation.set(0.25 - Math.sin(time * 7) * 0.08, 0, -0.18);
    rig.leftShin.rotation.x = 0.75;
    rig.rightShin.rotation.x = 0.75;
    return;
  }

  if (isParachuting) {
    rig.hips.position.y = 0.92 + Math.sin(time * 2.5) * 0.04;
    rig.hips.rotation.x = 0.15;
    rig.torso.rotation.set(0.1, 0, 0);
    rig.leftArm.rotation.set(-2.6, 0, 0.35);
    rig.rightArm.rotation.set(-2.6, 0, -0.35);
    rig.leftForearm.rotation.x = -0.3;
    rig.rightForearm.rotation.x = -0.3;
    rig.leftLeg.rotation.set(0.25 + Math.sin(time * 3) * 0.08, 0, 0.08);
    rig.rightLeg.rotation.set(-0.15 - Math.sin(time * 3) * 0.08, 0, -0.08);
    rig.leftShin.rotation.x = 0.5;
    rig.rightShin.rotation.x = 0.65;
    return;
  }

  // Parkour Vaulting over low obstacles
  if (isVaulting) {
    rig.hips.position.y = 1.05;
    rig.hips.rotation.x = 0.38;
    rig.torso.rotation.set(0.25, -0.2, 0);
    rig.leftArm.rotation.set(-1.35, 0, 0.25);
    rig.leftForearm.rotation.x = -0.25;
    rig.rightArm.rotation.set(-0.5, 0.2, -0.25);
    rig.rightForearm.rotation.x = -0.7;
    rig.leftLeg.rotation.set(-0.95, 0, 0.1);
    rig.rightLeg.rotation.set(0.4, 0, -0.1);
    rig.leftShin.rotation.x = 1.15;
    rig.rightShin.rotation.x = 0.45;
    return;
  }

  // Lobby Emotes
  if (emote) {
    rig.hips.rotation.set(0, 0, 0);
    rig.leftLeg.rotation.set(0, 0, 0.06);
    rig.rightLeg.rotation.set(0, 0, -0.06);
    rig.leftShin.rotation.x = 0;
    rig.rightShin.rotation.x = 0;

    if (emote === 'arrival') {
      const p = pose.emotePhase ?? ((time * 0.8) % 1);
      rig.hips.position.y = 0.92 + Math.sin(p * Math.PI) * 0.38;
      rig.torso.rotation.set(0.12 * Math.sin(time * 6), Math.sin(time * 4) * 0.25, 0);
      rig.leftArm.rotation.set(-2.2, 0, 0.55);
      rig.rightArm.rotation.set(-2.2, 0, -0.55);
      rig.leftForearm.rotation.x = -0.35;
      rig.rightForearm.rotation.x = -0.35;
      return;
    }
    if (emote === 'lightning') {
      rig.hips.position.y = 0.92;
      rig.torso.rotation.set(-0.18, Math.sin(time * 4) * 0.1, 0);
      rig.leftArm.rotation.set(-2.7, 0, 0.45);
      rig.rightArm.rotation.set(-2.7, 0, -0.45);
      rig.head.rotation.set(-0.25, 0, 0);
      return;
    }
    if (emote === 'guitar') {
      rig.hips.position.y = 0.92 + Math.abs(Math.sin(time * 5)) * 0.03;
      rig.torso.rotation.set(0.06, -0.22, Math.sin(time * 4) * 0.06);
      rig.leftArm.rotation.set(-0.95, 0.45, 0.25);
      rig.leftForearm.rotation.x = -0.75;
      rig.rightArm.rotation.set(-0.85, -0.25, -0.2);
      rig.rightForearm.rotation.x = -0.95 + Math.sin(time * 16) * 0.32;
      return;
    }
    if (emote === 'flex') {
      rig.hips.position.y = 0.92;
      rig.torso.rotation.set(-0.1, Math.sin(time * 3) * 0.12, 0);
      rig.leftArm.rotation.set(-1.35, 0, 1.05);
      rig.leftForearm.rotation.x = -1.65;
      rig.rightArm.rotation.set(-1.35, 0, -1.05);
      rig.rightForearm.rotation.x = -1.65;
      return;
    }
    if (emote === 'spin') {
      rig.hips.position.y = 0.96 + Math.sin(time * 6) * 0.06;
      rig.hips.rotation.y = time * 5.2;
      rig.leftArm.rotation.set(-1.4, 0, 0.9);
      rig.rightArm.rotation.set(-1.4, 0, -0.9);
      return;
    }
    // heart / salute
    rig.hips.position.y = 0.92;
    rig.torso.rotation.set(0, 0, 0);
    rig.rightArm.rotation.set(-2.4, -0.3, -0.25);
    rig.rightForearm.rotation.x = -1.2;
    rig.leftArm.rotation.set(0.1, 0, 0.15);
    rig.leftForearm.rotation.x = -0.2;
    return;
  }

  // Integrate the stride so changing speed doesn't jump between gait phases.
  const speed = Math.min(1.45, motion.speed);
  const walk = Math.min(1, speed * 2.5);
  if (moveSpeed > .01) rig.stride += dt * (5 + speed * 6);
  const step = Math.sin(rig.stride), lift = Math.cos(rig.stride);
  const breath = Math.sin(time * 1.85);
  const crouch = motion.crouch;
  rig.hips.position.y = .898 - crouch * .216;
  let supportHeight = 0;
  rig.hips.rotation.y = step * walk * .092;
  for (const s of [-1, 1]) {
    const leg = s === 1 ? rig.leftLeg : rig.rightLeg;
    const shin = s === 1 ? rig.leftShin : rig.rightShin;
    const bend = Math.max(0, lift * s) * speed;
    const reach = step * s * speed * .49 * (pose.forward ?? 1);
    leg.rotation.set(isJumping ? -.38 - s * .46 : -.1 - .715 * crouch - reach - bend * .42 - s * .13, 0, s * (.128 + .05 * crouch + (pose.strafe ?? 0) * step * .39));
    shin.rotation.set(isJumping ? .84 : .18 + 1.41 * crouch + .82 * bend, 0, 0);
    const ankle = s === 1 ? rig.leftAnkle : rig.rightAnkle;
    if (!isJumping) {
      ankle.rotation.set(-leg.rotation.x - shin.rotation.x + .31 * bend, s * .12, -leg.rotation.z);
      // Follow the lower foot during a stride instead of forcing a fixed hip height.
      target.set(0, -.345, 0).applyQuaternion(shin.quaternion).add(shin.position)
        .applyQuaternion(leg.quaternion).add(leg.position);
      supportHeight = Math.max(supportHeight, .119 - target.y);

    }
  }

  if (!isJumping) rig.hips.position.y = supportHeight;

  const a = rig.aim;
  const pitch = (pose.pitch ?? 0) * a;
  const sway = walk * step * (1 - a);
  rig.torso.rotation.set(.04 + .18 * crouch + .13 * speed - .55 * pitch - a * .035 - fireKick * .041 + breath * .01,
    -.09 - .36 * a - .145 * step * walk + breath * .014, sway * .028);
  rig.head.rotation.set(-rig.torso.rotation.x - pitch, .09 + .36 * a + .07 * Math.sin(time * .92), -.037);
  const mount = rig.weaponMount;
  mount.position.set(-.082 + .07 * a, .249 + .169 * a + breath * .005 + sway * .018, .251 + .009 * a - fireKick * .047);
  mount.rotation.set(0, -.53, -.36 + sway * .07, 'YXZ');
  // Cancel the torso's lean and gait so sights track the shot direction.
  if (a > .001) {
    sight.setFromEuler(aimAngles.set(-(pose.pitch ?? 0) - fireKick * .103, -Math.PI / 2, 0, 'XYZ'));
    sight.premultiply(inverse.copy(rig.hips.quaternion).invert());
    sight.premultiply(inverse.copy(rig.torso.quaternion).invert());
    mount.quaternion.slerp(sight, a);
  }
  const lower = Math.max(reload, heal, motion.draw);
  if (lower > 0) {
    mount.rotation.z -= lower * .7;
    mount.rotation.x += reload * .42;
    mount.position.y -= lower * .104;
    rig.head.rotation.x += lower * .29;
  }
  const support = mount.userData.support ?? .3;
  target.set(support, mount.userData.lift ?? .06, 0).applyQuaternion(mount.quaternion).add(mount.position);
  if (reload > 0) target.lerp(axis.set(.123,.084,.245), reload);
  if (heal > 0) target.lerp(axis.set(-.07,.29+Math.sin(time*10)*.04,.226), heal);
  reachGrip(rig.leftArm, rig.leftForearm, target, 1);
  reachGrip(rig.rightArm, rig.rightForearm, mount.position, -1);
}

// Two-link inverse kinematics in torso space. Project the outward, downward
// elbow direction onto the plane perpendicular to the shoulder-to-grip axis.
const down = new THREE.Vector3(0, -1, 0);
const armDirection = new THREE.Vector3();
const target = new THREE.Vector3(), axis = new THREE.Vector3(), elbow = new THREE.Vector3();
const inverse = new THREE.Quaternion(), sight = new THREE.Quaternion();
const aimAngles = new THREE.Euler();
function reachGrip(arm: THREE.Group, forearm: THREE.Group, grip: THREE.Vector3, side: number) {
  axis.subVectors(grip, arm.position);
  const distance = THREE.MathUtils.clamp(axis.length(), .01, .605);
  axis.normalize();
  const along = (.307 ** 2 - .299 ** 2 + distance ** 2) / (2 * distance);
  elbow.set(.46 * side, -1, -.18);
  elbow.addScaledVector(axis, -elbow.dot(axis)).normalize()
    .multiplyScalar(Math.sqrt(Math.max(0, .307 ** 2 - along ** 2))).addScaledVector(axis, along);
  arm.quaternion.setFromUnitVectors(down, armDirection.copy(elbow).normalize());
  axis.multiplyScalar(distance).sub(elbow).normalize().applyQuaternion(inverse.copy(arm.quaternion).invert());
  forearm.quaternion.setFromUnitVectors(down, axis);
}

export function buildCompanionPet(pet: PetDef): THREE.Group {
  const g = new THREE.Group();
  g.name = `pet_${pet.id}`;
  const mainMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(pet.primaryColor), roughness: 0.45, metalness: 0.15 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pet.accentColor),
    emissive: new THREE.Color(pet.accentColor),
    emissiveIntensity: 0.5,
    roughness: 0.3,
  });

  if (pet.species === 'falcon') {
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 8), mainMat);
    body.rotation.x = Math.PI * 0.35;
    body.position.y = 0.85;
    g.add(body);
    for (const s of [-1, 1] as const) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.18), accentMat);
      wing.position.set(s * 0.24, 0.9, 0);
      wing.rotation.z = s * 0.22;
      g.add(wing);
    }
    return g;
  }

  const fur = new Surface(16);
  const coat = new THREE.Color(pet.primaryColor).lerp(new THREE.Color(0xb39375), .34);
  const dark = 0x2a211e;
  fur.oval(coat, 0, .19, -.031, .108, .172, .124);
  fur.oval(0xe4d4bc, 0, .214, .045, .086, .121, .086);
  fur.oval(coat, 0, .382, .044, .114, .108, .106);
  fur.oval(0xeadbc6, 0, .35, .129, .063, .043, .077);
  fur.oval(dark, 0, .363, .2, .025, .016, .018);
  for (const s of [-1, 1]) {
    fur.oval(coat, s * .08, .097, -.059, .067, .094, .117);
    fur.oval(coat, s * .054, .128, .086, .033, .121, .039);
    fur.oval(0xeadbc6, s * .056, .031, .109, .037, .029, .066);
    fur.oval(dark, s * .048, .395, .14, .015, .009, .008, s * .31);
    fur.oval(0xffdfa6, s * .048, .396, .147, .004, .004, .002);
    fur.profile(coat, [[.414, .049, .047, .034, s * .065], [.454, .043, .033, .044, s * .081], [.555, .003, .003, .03, s * .101]]);
    fur.oval(dark, s * .084, .464, .069, .019, .045, .008, -s * .24);
  }
  fur.oval(coat, -.152, .073, -.102, .152, .067, .073, -.2);
  fur.oval(0xe4d4bc, -.274, .095, -.1, .078, .046, .052, -.28);
  fur.mesh(g);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(.095, .016, 8, 24), accentMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, .293, .023);
  g.add(collar);
  if(pet.species==='kitsune')attachFoxCompanion(g);
  return g;
}

export function buildParachute(accentColor: string = '#f59e0b'): THREE.Group {
  const g = new THREE.Group();
  const canopyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentColor),
    roughness: 0.55,
    side: THREE.DoubleSide,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, side: THREE.DoubleSide });

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(2.1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), canopyMat);
  canopy.scale.set(1.3, 0.72, 0.9);
  canopy.position.y = 2.6;
  g.add(canopy);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.35), trimMat);
  stripe.position.y = 3.55;
  g.add(stripe);

  const cordMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  for (const sx of [-1, 1]) {
    for (const sz of [-0.6, 0.6]) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 2.2, 4), cordMat);
      cord.position.set(sx * 0.85, 2.0, sz * 0.45);
      cord.rotation.z = sx * 0.42;
      cord.rotation.x = -sz * 0.22;
      g.add(cord);
    }
  }
  return g;
}
