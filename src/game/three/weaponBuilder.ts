import { Surface } from './modeling';
import * as THREE from 'three';
import type { WeaponDef } from '../catalog';

const templates = new Map<string, THREE.Group>();

export function buildWeaponMesh(weapon: WeaponDef, evoLevel: number = 7): THREE.Group {
  const key = weapon.id + '/' + evoLevel;
  let template = templates.get(key);
  if (!template) {
    template = modelWeapon(weapon, evoLevel);
    template.traverse(obj => {
      if (obj instanceof THREE.Mesh) obj.castShadow = obj.receiveShadow = true;
    });
    templates.set(key, template);
  }
  return template.clone();
}

function modelWeapon(weapon: WeaponDef, evoLevel: number = 7): THREE.Group {
  const group = new THREE.Group();
  group.name = `weapon_${weapon.id}`;

  const primaryMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(weapon.primaryColor).lerp(new THREE.Color(0x242424), .48),
    metalness: 0.72,
    roughness: 0.26,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(weapon.secondaryColor),
    metalness: 0.55,
    roughness: 0.45,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.88,
    roughness: 0.2,
  });
  const glowIntensity = weapon.isEvo ? 0.1 + (evoLevel / 7) * 0.32 : 0.04;
  const glowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(weapon.glowColor),
    emissive: new THREE.Color(weapon.glowColor),
    emissiveIntensity: glowIntensity,
    metalness: 0.3,
    roughness: 0.2,
  });

  if (weapon.silhouette === 'melee') {
    // Grim Scythe
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.35, 10), secondaryMat);
    shaft.rotation.z = Math.PI / 2;
    group.add(shaft);

    const collar = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), glowMat);
    collar.position.set(0.62, 0.02, 0);
    group.add(collar);

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, 0);
    bladeShape.quadraticCurveTo(0.28, 0.24, 0.05, 0.52);
    bladeShape.quadraticCurveTo(-0.08, 0.3, -0.05, 0);
    bladeShape.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 });
    const blade = new THREE.Mesh(bladeGeo, primaryMat);
    blade.position.set(0.58, -0.02, -0.009);
    blade.rotation.z = -0.35;
    group.add(blade);

    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.46, 0.025), glowMat);
    edge.position.set(0.66, 0.22, 0);
    edge.rotation.z = -0.3;
    group.add(edge);
    return group;
  }

  if (weapon.silhouette === 'pistol') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.042), secondaryMat);
    group.add(frame);
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.046), primaryMat);
    slide.position.set(0.01, 0.045, 0);
    group.add(slide);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.14, 0.038), secondaryMat);
    grip.position.set(-0.09, -0.08, 0);
    grip.rotation.z = -0.22;
    group.add(grip);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 10), steelMat);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(0.18, 0.045, 0);
    group.add(barrel);
    // Scoped M500 Seahorse silhouette
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.16, 10), glowMat);
    scope.rotation.z = Math.PI / 2;
    scope.position.set(0.03, 0.095, 0);
    group.add(scope);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.016, 0.05), glowMat);
    core.position.set(0.04, 0.045, 0);
    group.add(core);
    return group;
  }

  const isSniper = weapon.silhouette === 'sniper';
  const isShotgun = weapon.silhouette === 'shotgun';
  const isSmg = weapon.silhouette === 'smg';

  const bodyLen = isSniper ? 0.62 : isSmg ? 0.34 : 0.46;
  const barrelLen = isSniper ? 0.56 : isShotgun ? 0.46 : isSmg ? 0.18 : 0.36;

  // 1. Primary Receiver
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(bodyLen, 0.096, 0.068), primaryMat);
  group.add(receiver);

  // 2. Lower Frame
  const lower = new THREE.Mesh(new THREE.BoxGeometry(bodyLen * 0.85, 0.06, 0.06), secondaryMat);
  lower.position.set(-0.02, -0.06, 0);
  group.add(lower);

  // 3. Barrel & Handguard
  const handguard = new THREE.Mesh(new THREE.BoxGeometry(barrelLen * 0.72, 0.085, 0.062), secondaryMat);
  handguard.position.set(bodyLen * 0.5 + barrelLen * 0.32, 0.005, 0);
  group.add(handguard);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, barrelLen, 12), steelMat);
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(bodyLen * 0.5 + barrelLen * 0.5, 0.015, 0);
  group.add(barrel);

  // 4. Muzzle Brake / Flash Anchor
  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.07, 12), secondaryMat);
  muzzle.rotation.z = Math.PI / 2;
  muzzle.position.set(bodyLen * 0.5 + barrelLen + 0.02, 0.015, 0);
  muzzle.name = 'muzzle';
  group.add(muzzle);

  // 5. Pistol Grip
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.14, 0.048), secondaryMat);
  grip.position.set(-bodyLen * 0.24, -0.11, 0);
  grip.rotation.z = -0.25;
  group.add(grip);

  // 6. Magazine
  if (!isShotgun) {
    const magH = isSmg ? 0.22 : 0.18;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.068, magH, 0.044), secondaryMat);
    mag.position.set(bodyLen * 0.1, -0.12 - magH * 0.2, 0);
    mag.rotation.z = 0.18;
    group.add(mag);
  } else {
    const underTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, barrelLen * 0.85, 10), primaryMat);
    underTube.rotation.z = Math.PI / 2;
    underTube.position.set(bodyLen * 0.5 + barrelLen * 0.42, -0.025, 0);
    group.add(underTube);
  }

  // 7. Stock
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.073, 0.052), secondaryMat);
  stock.position.set(-bodyLen * 0.5 - 0.11, -0.015, 0);
  group.add(stock);

  // 8. Optic / Scope
  if (isSniper) {
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.3, 12), secondaryMat);
    scopeTube.rotation.z = Math.PI / 2;
    scopeTube.position.set(0.04, 0.1, 0);
    group.add(scopeTube);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), glowMat);
    lens.rotation.z = Math.PI / 2;
    lens.position.set(0.19, 0.1, 0);
    group.add(lens);
  } else {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.04), steelMat);
    rail.position.set(0.02, 0.068, 0);
    group.add(rail);
    // Open reflex housing, recessed coated optic and two mounting screws.
    const hood=new Surface(12);
    for(const s of [-1,1]){
      hood.pad(0x24292d,.02,.102,s*.026,.056,.051,.008);
      hood.pad(0x3c4346,.02,.13,s*.02,.056,.019,.008,s*.05);
      hood.oval(0x999281,.017,.083,s*.031,.006,.006,.003);
      hood.oval(0x191a19,.017,.083,s*.034,.003,.003,.001);
    }
    hood.pad(0x24292d,.02,.139,0,.056,.007,.049);
    hood.mesh(group,.65,.25);
    const optic=new THREE.Mesh(new THREE.BoxGeometry(.003,.05,.044),
      new THREE.MeshStandardMaterial({color:0x7ac9b8,transparent:true,opacity:.32,roughness:.12,depthWrite:false}));
    optic.position.set(.02,.104,0);
    group.add(optic);
  }

  // Raised rail teeth, vent cut-outs, grip ribs and a padded butt plate.
  const fittings = new Surface(8);
  for (let i = 0; i < 12; i++) {
    fittings.pad(0x272a2e, -.18 + i * .033, .063, 0, .018, .013, .059);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      fittings.pad(0x101113, bodyLen * .5 + barrelLen * (.04 + i * .102), .012, side * .032, barrelLen * .065, .034, .005);
    }
    fittings.pad(0x131519, -.068, -.023, side * .035, .124, .034, .01);
    fittings.pad(0x7b7870, -.05, -.023, side * .042, .064, .012, .008);
    if (!isShotgun) for (let i = 0; i < 3; i++) fittings.pad(0x414145, bodyLen * .1 + (i - 1) * .019, -.18, side * .023, .006, .119, .005, .18);
  }
  fittings.pad(0x191919, -bodyLen * .5 - .23, -.024, 0, .029, .164, .061);
  fittings.pad(0x1d1e21, -bodyLen * .5 - .103, .03, 0, .193, .046, .064);
  fittings.pad(0x1c1b19, -.047, -.133, 0, .099, .013, .014);
  fittings.pad(0x1c1b19, -.011, -.102, 0, .014, .065, .014, .23);
  fittings.pad(0x1e2223, bodyLen * .5 + barrelLen + .045, .015, 0, .066, .052, .053);
  for (let k = 0; k < 3; k++) fittings.pad(0x111213, bodyLen * .5 + barrelLen + .023 + k * .019, .015, 0, .01, .032, .055);
  for(const side of [-1,1]){
    for(const x of [-.16,-.112,.069,.127]){
      fittings.oval(0x888379,x,.005,side*.039,.007,.007,.004);
      fittings.pad(0x17191b,x,.005,side*.043,.007,.0015,.001,.65);
    }
    fittings.pad(0x494642,-.124,-.037,.041*side,.04,.009,.009,-.51);
    for(let j=0;j<7;j++)fittings.pad(0x191b1d,-.123-j*.003,-.087-j*.014,side*.024,.055,.006,.008,-.17);
  }
  fittings.mesh(group, .59, .44);

  // Skin accent
  const coreStrip = new THREE.Mesh(new THREE.BoxGeometry(bodyLen * 0.9, 0.008, 0.072), glowMat);
  coreStrip.position.set(0.03, 0.02, 0);
  group.add(coreStrip);

  return group;
}
