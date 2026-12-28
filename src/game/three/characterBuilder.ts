import { disposeTree } from '../animation/skin';
import { Motion } from '../animation/Motion';
import {blendGroundDirection,groundCadence,groundGait} from '../animation/groundGait';
import {galleryPosture} from '../animation/galleryPosture';
import { createBody } from './operator';
import {attachFieldOperator,fieldVariantFor} from './fieldOperator';
import { Surface } from './modeling';
import {attachFoxCompanion,attachRobotCompanion,attachFalconCompanion,createFalconPerch} from './companionVisual';
import { createParachuteVisual } from './parachuteVisual';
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
  gallery: boolean;
  galleryHandWeight: number;
  walkForward: number;
  walkStrafe: number;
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
  emoteElapsed?: number;
  emoteWeight?: number;
}

export function buildHumanRig(
  hero: CharacterHero,
  outfit: OutfitBundle,
  weapon: WeaponDef | null,
  evoLevel: number = 7,
  options?: { contactShadowTex?: THREE.Texture; detailed?: boolean; realistic?:boolean; gallery?:boolean },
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
    gallery:options?.gallery===true,galleryHandWeight:0,walkForward:1,walkStrafe:0,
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

type PoseSnapshot={joints:THREE.Object3D[];rotations:THREE.Quaternion[];hip:THREE.Vector3};
const emoteSnapshots=new WeakMap<HumanRig,PoseSnapshot>();
function blendedEmotePose(rig:HumanRig,pose:RigPoseInput){
  // Only the lobby supplies emote. Evaluate the normal idle pose once, then
  // blend its rotations into the cosmetic pose without changing combat IK.
  animateHumanRigControls(rig,{...pose,emote:null});
  let snapshot=emoteSnapshots.get(rig);
  if(!snapshot){
    const joints=[rig.hips,rig.torso,rig.head,rig.leftArm,rig.rightArm,rig.leftForearm,rig.rightForearm,
      rig.leftLeg,rig.rightLeg,rig.leftShin,rig.rightShin,rig.leftAnkle,rig.rightAnkle];
    snapshot={joints,rotations:joints.map(()=>new THREE.Quaternion()),hip:new THREE.Vector3()};
    emoteSnapshots.set(rig,snapshot);
  }
  snapshot.hip.copy(rig.hips.position);
  snapshot.joints.forEach((joint,i)=>snapshot!.rotations[i].copy(joint.quaternion));
  animateHumanRigControls(rig,pose);
  const weight=THREE.MathUtils.clamp(pose.emoteWeight??1,0,1);
  snapshot.joints.forEach((joint,i)=>{
    // Slerp from the idle rotation avoids wraparound discontinuities.
    joint.quaternion.copy(snapshot!.rotations[i].slerp(joint.quaternion,weight));
  });
  rig.hips.position.copy(snapshot.hip.lerp(rig.hips.position,weight));
}
export function animateHumanRig(rig:HumanRig,pose:RigPoseInput):void{
  if(pose.emote)blendedEmotePose(rig,pose);
  else animateHumanRigControls(rig,pose);
  // Only gallery avatars receive the gentle display-hand silhouette.
  // Existing action, hold anchors and virtual prop geometry do not change.
  if(rig.gallery){
    rig.galleryHandWeight=rig.weaponMount.children.length===0?0:rig.weaponMount.visible
      ?1:pose.emote?1-THREE.MathUtils.clamp(pose.emoteWeight??1,0,1):0;
    if(rig.galleryHandWeight>0){
      for(const side of ['left','right'] as const){
        for(let i=0;i<4;i++){
          const finger=rig.hips.getObjectByName(side+'Grip'+i);
          if(finger)finger.rotation.x=THREE.MathUtils.lerp(-.23-.032*i,-.39-.08*i,rig.galleryHandWeight);
        }
      }
    }
  }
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
  rig.hips.position.x = rig.hips.position.z = 0;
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

  // Original cosmetic choreography. Phase is local to the selected clip,
  // and the wrapper smoothly blends each pose in/out of the normal idle.
  if (emote) {
    const t=pose.emoteElapsed??0;
    const p=THREE.MathUtils.clamp(pose.emotePhase??0,0,1);
    const wave=Math.sin(t*4);
    rig.hips.position.y=.92;
    rig.leftLeg.rotation.set(-.08,0,.11);
    rig.rightLeg.rotation.set(-.08,0,-.11);
    rig.leftShin.rotation.x=.13;
    rig.rightShin.rotation.x=.13;
    rig.leftAnkle.rotation.x=rig.rightAnkle.rotation.x=-.05;
    if (emote === 'arrival') {
      const lift=Math.sin(p*Math.PI)**2;
      rig.hips.position.y=.92+lift*.34;
      rig.torso.rotation.set(.08+Math.sin(p*Math.PI*2)*.13,wave*.16,0);
      rig.leftArm.rotation.set(-2.12,0,.47);
      rig.rightArm.rotation.set(-2.12,0,-.47);
      rig.leftForearm.rotation.x=rig.rightForearm.rotation.x=-.46;
      rig.leftLeg.rotation.x=rig.rightLeg.rotation.x=-.08-lift*.2;
      rig.leftShin.rotation.x=rig.rightShin.rotation.x=.13+lift*.42;
      return;
    }
    if (emote === 'lightning') {
      rig.hips.position.y=.92+.012*wave;
      rig.torso.rotation.set(-.16,wave*.11,.04*Math.sin(t*2));
      rig.leftArm.rotation.set(-2.5,.12,.42);
      rig.rightArm.rotation.set(-2.65,-.1,-.42);
      rig.leftForearm.rotation.x=rig.rightForearm.rotation.x=-.23;
      rig.head.rotation.set(-.28,0,0);
      return;
    }
    if (emote === 'guitar') {
      rig.hips.position.y=.92+Math.abs(Math.sin(t*4))*.026;
      rig.torso.rotation.set(.06,-.22,wave*.07);
      rig.leftArm.rotation.set(-.95,.45,.25);
      rig.leftForearm.rotation.x=-.75;
      rig.rightArm.rotation.set(-.85,-.25,-.2);
      rig.rightForearm.rotation.x=-.95+Math.sin(t*13)*.32;
      rig.head.rotation.set(.08,Math.sin(t*2)*.13,0);
      return;
    }
    if (emote === 'flex') {
      rig.torso.rotation.set(-.1,Math.sin(t*3)*.16,0);
      rig.leftArm.rotation.set(-1.35,0,1.05);
      rig.leftForearm.rotation.x=-1.65;
      rig.rightArm.rotation.set(-1.35,0,-1.05);
      rig.rightForearm.rotation.x=-1.65;
      rig.head.rotation.set(-.05,.1*Math.sin(t*2),0);
      return;
    }
    if (emote === 'spin') {
      const turn=p*p*(3-2*p);
      rig.hips.position.y=.92+Math.sin(p*Math.PI)*.12;
      rig.hips.rotation.y=turn*2*Math.PI;
      rig.torso.rotation.set(-.04,0,.07*Math.sin(p*2*Math.PI));
      rig.leftArm.rotation.set(-1.4,0,.82);
      rig.rightArm.rotation.set(-1.4,0,-.82);
      rig.leftForearm.rotation.x=rig.rightForearm.rotation.x=-.28;
      return;
    }
    if(emote==='heart'){
      rig.torso.rotation.set(.04,.025*wave,.032*wave);
      rig.leftArm.rotation.set(-1.47,.42,.33);
      rig.rightArm.rotation.set(-1.47,-.42,-.33);
      rig.leftForearm.rotation.set(-1.18,-.08,-.32);
      rig.rightForearm.rotation.set(-1.18,.08,.32);
      rig.head.rotation.set(.08,0,.07*Math.sin(t*2));
      return;
    }
    // Salute: distinct upright right-hand gesture, no prop.
    rig.torso.rotation.set(-.035,-.035,0);
    rig.rightArm.rotation.set(-1.88,-.27,-.46);
    rig.rightForearm.rotation.set(-1.32,.03,.22);
    rig.leftArm.rotation.set(.07,0,.12);
    rig.leftForearm.rotation.x=-.12;
    rig.head.rotation.set(-.06,.03,0);
    return;
  }

  // Integrate the smoothed presentation speed, including the settling steps
  // after input release. This keeps starts/stops and cadence transitions fluid.
  const speed = Math.min(1.45, Math.max(0, motion.speed));
  const crouch = motion.crouch;
  rig.stride = (rig.stride + dt * groundCadence(speed,crouch)) % (Math.PI*2);
  const direction=blendGroundDirection(rig.walkForward,rig.walkStrafe,pose.forward??1,pose.strafe??0,dt);
  rig.walkForward=direction.forward;rig.walkStrafe=direction.strafe;
  const gait=groundGait(rig.stride,speed,crouch,direction.forward,direction.strafe);
  const gallery=rig.gallery&&!isJumping&&speed<.015&&!isCrouching&&!isAiming?galleryPosture(time):null;
  const {weight:walk,reach:step,run}=gait,breath=Math.sin(time*1.85);
  rig.hips.position.set(isJumping?0:gait.sway+(gallery?.hipX??0),.898-crouch*.216,0);
  rig.hips.rotation.y = gait.hipYaw+(gallery?.hipYaw??0);
  rig.hips.rotation.z = isJumping?0:gait.hipRoll+(gallery?.hipRoll??0);
  let supportHeight=0;
  for (const [index,s] of ([-1,1] as const).entries()) {
    const leg = s === 1 ? rig.leftLeg : rig.rightLeg;
    const shin = s === 1 ? rig.leftShin : rig.rightShin;
    const ankle = s === 1 ? rig.leftAnkle : rig.rightAnkle;
    const stride=gait.legs[index];
    leg.rotation.set(isJumping ? -.38-s*.46 : stride.hipPitch+s*(gallery?.footPitch??0),0,stride.hipRoll);
    shin.rotation.set(isJumping ? .84 : stride.knee,0,0);
    if (!isJumping) {
      ankle.rotation.set(-leg.rotation.x-shin.rotation.x+stride.toe,s*.12,-leg.rotation.z);
      // Keep the lower ankle supported as the visual pelvis shifts its weight.
      // Use the existing virtual rig's floor reference; no collision change.
      target.set(0,-.119,0).applyQuaternion(ankle.quaternion).add(ankle.position)
        .applyQuaternion(shin.quaternion).add(shin.position)
        .applyQuaternion(leg.quaternion).add(leg.position).applyQuaternion(rig.hips.quaternion);
      supportHeight=Math.max(supportHeight,-target.y);
    }
  }
  if(!isJumping) rig.hips.position.y=supportHeight;
  const a = rig.aim;
  const pitch = (pose.pitch ?? 0) * a;
  const sway = walk * step * (1 - a);
  rig.torso.rotation.set(.04 + .18 * crouch + .13 * speed - .55 * pitch - a * .035 - fireKick * .041 + breath * .01,
    -.09 - .36 * a - .145 * step * walk + breath * .014, sway * .028 - gait.hipRoll*.72);
  if(gallery){
    rig.torso.rotation.x+=gallery.torsoPitch;
    rig.torso.rotation.y+=gallery.torsoYaw;
    rig.torso.rotation.z+=gallery.torsoRoll;
  }
  rig.head.rotation.set(-rig.torso.rotation.x - pitch, .09 + .36 * a + .07 * Math.sin(time * .92)+(gallery?.headYaw??0), -.037+(gallery?.headRoll??0));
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
  if(mount.children.length===0){
    // No prop: relaxed counter-swing rather than posing around empty hands.
    // Emotes and airborne gestures still use their original branches above.
    for(const side of [-1,1]){
      const arm=side===1?rig.leftArm:rig.rightArm;
      const forearm=side===1?rig.leftForearm:rig.rightForearm;
      arm.rotation.set(.07+side*step*walk*(.39+.20*run),0,side*.14);
      forearm.rotation.set(-.18-walk*(.25+.38*run),0,0);
    }
    return;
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
  if (pet.species === 'falcon') {
    // Lightweight, original perched raptor silhouette while the licensed
    // compact skinned model loads, or when the device cannot load GLB assets.
    g.add(createFalconPerch());
    const body=new Surface(10);
    const feather=0x56504a,darkFeather=0x363a3b;
    body.oval(feather,0,.44,.025,.104,.18,.104);
    body.oval(0xbbb0a0,0,.45,.102,.071,.143,.062);
    body.oval(darkFeather,0,.624,.087,.078,.083,.074);
    body.oval(0xd5c7b2,0,.585,.134,.053,.048,.035);
    body.oval(0x9a8055,0,.603,.173,.026,.022,.032);
    body.oval(0x393830,0,.584,.191,.018,.022,.018);
    body.oval(feather,0,.288,-.107,.065,.138,.07);
    for(const side of [-1,1]){
      body.oval(darkFeather,side*.08,.416,-.016,.056,.161,.09);
      body.oval(0x827265,side*.085,.362,-.072,.043,.11,.071);
      body.oval(0x17191a,side*.052,.639,.138,.014,.013,.01);
      body.oval(0xc6a55f,side*.039,.28,.082,.018,.034,.026);
    }
    body.mesh(g,0,.87);
    attachFalconCompanion(g);
    return g;
  }

  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(pet.accentColor),
    emissive: new THREE.Color(pet.accentColor),
    emissiveIntensity: 0.5,
    roughness: 0.3,
  });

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
  else if(pet.species==='cyber_pup')attachRobotCompanion(g);
  return g;
}

export function buildParachute(accentColor: string = '#f59e0b'): THREE.Group {
  return createParachuteVisual(accentColor);
}
