import * as THREE from 'three';
import type { CharacterHero, OutfitBundle } from '../catalog';
import { bindOperator, copyOperator } from '../animation/skin';
import { assets } from '../rendering/AssetManager';
import { Surface } from './modeling';

const rubber = 0x18191a, webbing = 0x353432, seam = 0x555452, steel = 0x838488;
const muted = (c: string, amount = 0.55) => new THREE.Color(c).lerp(new THREE.Color(0x272725), amount);
const templates = new Map<string, THREE.Group>();

// A single woven fabric sample shared by all cloth panels. The small
// diagonal weave catches grazing light, with lower-frequency mottling.
function weaveTexture() {
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  let seed = 817;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const thread = ((x + y) % 4 < 2 ? 17 : -17);
    const grain = (seed / 4294967296 - .5) * 37;
    const stain = 11 * Math.sin(x * .245 + Math.sin(y * .147)) * Math.cos(y * .098);
    const v = Math.round(194 + thread + grain + stain);
    pixels.set([v, v, v, 255], (y * size + x) * 4);
  }
  const tex = new THREE.DataTexture(pixels, size, size);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
const weave = weaveTexture();

function joint(parent: THREE.Object3D, name: string, x: number, y: number, z = 0) {
  const part = new THREE.Group();
  part.name = name;
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}

function headGear(head: THREE.Group, hero: CharacterHero, colors: OutfitBundle['colors'], detailed: boolean) {
  const face = new Surface(detailed ? 24 : 10), metal = new Surface(detailed ? 16 : 8);
  const skin = hero.skinTone, hair = muted(colors.head?.style === 'hair_only' ? colors.head.primary : hero.hairColor, 0.32);
  const style = colors.head?.style;
  const oni = style === 'oni_gold' || style === 'oni_ice';
  const trim = muted(colors.head?.accent ?? colors.top.accent, 0.24);
  const shell = muted(colors.head?.primary ?? colors.top.primary);
  const mask = colors.mask;
  face.profile(skin, [[-.044, .029, .032, .054], [-.03, .057, .063, .028], [.02, .081, .09, .01], [.065, .086, .099], [.118, .082, .095, -.006], [.157, .061, .071, -.009], [.17, .025, .04]]);
  face.profile(skin, [[.021, .018, .014, .104], [.034, .013, .022, .102], [.08, .009, .008, .092]]);
  face.oval(0x8a5346, 0, .003, .096, .026, .004, .004);
  for (const s of [-1, 1]) {
    face.oval(skin, s * .083, .045, 0, .014, .031, .017);
    face.oval(0x493532, s * .034, .061, .09, .021, .008, .006, s * .1);
    face.oval(0xf2dfc6, s * .034, .061, .094, .016, .005, .003);
    if (detailed) {
      face.oval(0x472e25,s*.034,.066,.097,.018,.0018,.002,s*.08);
      face.oval(0x110e0d,s*.033,.061,.099,.003,.003,.001);
      face.oval(0xe4e9df,s*.034,.063,.1,.0014,.0014,.0006);
    }
    face.oval(hero.eyeColor, s * .033, .061, .097, .005, .005, .002);
    face.oval(rubber, s * .035, .076, .094, .026, .005, .006, s * .21);
  }

  if (oni) face.oval(rubber, 0, .029, -.045, .095, .094, .07);
  if (oni || style === 'cap') {
    face.profile(shell, [[.054, .099, .103, -.015], [.082, .11, .123, -.006], [.114, .109, .127, -.004], [.164, .094, .109, -.009], [.194, .061, .077, -.011], [.205, .02, .025]], .85);
    metal.profile(rubber, [[.074, .113, .127], [.083, .115, .131], [.094, .111, .127]], .82);
    if (!oni) face.oval(shell, 0, .084, .107, .096, .011, .083);
    for (const s of [-1, 1]) {
      face.pad(rubber, s * .101, .044, -.009, .045, .112, .09);
      metal.pad(webbing, s * .12, .046, -.01, .02, .078, .064);
      metal.pad(trim, s * .131, .043, -.011, .003, .012, .04);
      if (oni) {
        metal.pad(trim, s * .051, .095, .12, .108, .016, .018, s * .29);
        // Curved forged horns, swept back at their tips
        metal.profile(trim, [[.115, .024, .024, .068, s * .067], [.137, .027, .028, .069, s * .078], [.168, .021, .024, .063, s * .104], [.203, .014, .017, .054, s * .123], [.249, .001, .001, .027, s * .134]]);
        for (let j = 0; j < 3; j++) face.pad(shell, s * (.102 + j * .005), .012 - j * .027, -.052, .024, .039, .126, -s * .18);
      }
    }
    if (oni) {
      metal.pad(trim, 0, .128, .124, .034, .034, .012, .785);
      metal.pad(rubber, 0, .128, .133, .02, .02, .004, .785);
      for (const s of [-1, 1]) {
        metal.pad(webbing, s * .043, .128, .114, .036, .065, .016, -s * .32);
        metal.pad(trim, s * .083, .109, .092, .014, .018, .018);
        metal.pad(webbing, s * .054, .134, -.101, .033, .058, .018, s * .28);
        metal.pad(steel, s * .055, .119, -.112, .008, .009, .007);
        metal.pad(rubber, s * .055, .087, -.113, .062, .026, .021);
      }
    }
  } else {
    face.oval(hair, 0, .123, -.024, .097, .07, .114);
    for (let j = -6; j <= 6; j++) {
      face.oval(hair, j * .012, .143 - .022 * Math.abs(j / 6), .027, .019, .058, .084, hero.hairStyle === 'spiky' ? j * -.09 : -.44);
    }
    if (hero.hairStyle === 'bun') face.oval(hair, 0, .154, -.114, .059, .061, .058);
    if (hero.hairStyle === 'ponytail') face.oval(hair, 0, .034, -.121, .043, .143, .043);
    if (style === 'crown') metal.profile(trim, [[.11, .1, .116], [.13, .1, .118], [.164, .107, .122]]);
  }

  if (mask && mask.style !== 'none' && mask.style !== 'visor') {
    face.profile(muted(mask.primary, .32), [[-.06, .045, .047, .049], [-.04, .074, .073, .042], [.002, .09, .094, .032], [.035, .093, .095, .028], [.049, .064, .073, .043]], .76);
    for (const s of [-1, 1]) {
      for (let j = 0; j < 4; j++) metal.pad(rubber, s * (.009 + j * .011), -.009, .129 - j * .002, .006, .034, .008, -s * .24);
      if (mask.style === 'oni_jaw') {
        metal.profile(trim, [[-.033, .008, .009, .107, s * .042], [-.014, .013, .014, .119, s * .054], [.009, .008, .009, .128, s * .063], [.034, .001, .001, .124, s * .064]]);
        metal.pad(trim, s * .068, .03, .098, .063, .009, .014, s * .48);
      }
    }
  }
  if (oni || mask?.style === 'visor') {
    metal.oval(0x14191c, 0, .061, .086, .102, .034, .041);
    for (const s of [-1, 1]) {
      metal.oval(trim, s * .041, .061, .122, .038, .009, .006, s * .2);
      metal.oval(0xffefbe, s * .035, .064, .128, .02, .002, .002, s * .2);
    }
  }
  face.mesh(head);
  metal.mesh(head, .69, .32);
  joint(head, 'headWorldAnchor', 0, .074, .01);
}

function outfitGeometry(hips: THREE.Group, hero: CharacterHero, outfit: OutfitBundle, detailed: boolean) {
  const c = outfit.colors;
  const shirt = muted(c.top.primary, .31), pants = muted(c.bottom.primary, .38);
  const panel = muted(c.top.secondary, .85), trim = muted(c.top.secondary, .34);
  const accent = muted(c.top.accent, .25), boot = muted(c.shoes.primary);
  const jacket = c.top.style === 'kimono' || c.top.style === 'armor';
  const n = detailed ? 18 : 8;
  const cloth = (part: Surface, parent: THREE.Group) => {
    const mesh = part.mesh(parent);
    if (detailed) {
      mesh.material.map = mesh.material.bumpMap = mesh.material.roughnessMap = weave;
      mesh.material.bumpScale = .002;
      mesh.material.roughness = .74;
    }
    return mesh;
  };
  const belt = new Surface(n);
  belt.profile(pants, [[-.105, .137, .1], [-.06, .183, .126], [.018, .18, .119], [.102, .148, .101]], .8);
  belt.pad(rubber, 0, .061, 0, .364, .067, .245);
  belt.pad(steel, 0, .061, .125, .081, .052, .014);
  belt.pad(rubber, 0, .061, .134, .052, .031, .007);
  for (const s of [-1, 1]) {
    belt.pad(webbing, s * .148, .031, .091, .077, .1, .08);
    belt.pad(panel, s * .148, .06, .134, .082, .037, .018);
  }
  cloth(belt, hips);
  const torso = joint(hips, 'torso', 0, .08);
  const vest = new Surface(n), hardware = new Surface(12);
  vest.profile(shirt, [[0, .155, .109], [.045, .17, .116], [.084, .158, .11], [.15, .169, .12], [.265, .204, .14], [.366, .228, .138], [.421, .223, .116], [.468, .157, .093], [.493, .08, .074]], .81);
  vest.profile(rubber, [[.431, .096, .09], [.497, .082, .079], [.568, .064, .068]]);
  for (let i = 0; i < 4; i++) vest.oval(i % 2 ? shirt : webbing, 0, .451 + i * .017, .01, .143 - i * .009, .027, .125 - i * .006, .095 * (i % 2 ? 1 : -1));
  // Contoured plate carrier and rear hydration pack
  vest.profile(webbing, [[.099, .146, .117], [.144, .184, .147], [.306, .193, .158], [.397, .139, .15]], .52);
  vest.pad(shirt, 0, .26, .151, .285, .246, .036);
  vest.pad(rubber, 0, .254, -.163, .302, .378, .123);
  vest.pad(shirt, 0, .264, -.22, .279, .329, .078);
  vest.pad(webbing, 0, .215, -.267, .243, .184, .048);
  vest.pad(panel, 0, .369, -.261, .235, .072, .026);
  for (let i = -1; i <= 1; i++) {
    vest.pad(panel, i * .087, .168, .181, .08, .145, .069);
    vest.pad(rubber, i * .087, .198, .219, .084, .057, .014);
    vest.pad(seam, i * .087, .18, .23, .021, .063, .009);
    vest.pad(rubber, 0, .196 + i * .047, -.293, .241, .02, .009);
  }
  for (const s of [-1, 1]) {
    vest.pad(rubber, s * .137, .381, .121, .057, .193, .055, -s * .23);
    hardware.pad(steel, s * .138, .39, .154, .056, .042, .012, -s * .23);
    hardware.pad(rubber, s * .138, .39, .162, .035, .024, .008, -s * .23);
    vest.pad(rubber, s * .106, .247, -.29, .026, .32, .018);
    hardware.pad(trim, s * .106, .319, -.303, .035, .034, .012);
    if (detailed) {
      for (let i = 0; i < 4; i++) vest.pad(seam, s * .065, .27 + i * .021, .17, .117, .01, .007);
      for (let i = 0; i < 3; i++) vest.pad(panel, s * .165, .14 + i * .053, -.064, .048, .045, .146);
    }
    hardware.pad(trim, s * .021, .35, -.28, .052, .013, .007, s * .55);
    hardware.pad(trim, s * .021, .325, .181, .052, .013, .007, s * .55);
  }
  vest.pad(rubber, .158, .375, -.135, .057, .175, .079);
  hardware.pad(rubber, .159, .512, -.143, .009, .145, .009);
  if (detailed) {
    for (let i = 0; i < 3; i++) {
      vest.oval(shirt, 0, .024 + i * .026, 0, .172, .017, .124, i % 2 ? .078 : -.06);
      vest.pad(rubber, 0, .16 + i * .046, -.302, .034, .017, .005);
    }
    for (const s of [-1, 1]) {
      vest.pad(webbing, s * .122, .219, -.305, .01, .227, .008);
      vest.pad(rubber, s * .085, .073, -.231, .043, .107, .029, s * .18);
      hardware.pad(steel, s * .114, .249, -.309, .012, .019, .007);
      vest.pad(webbing, s * .09, .06, -.122, .053, .08, .045);
      vest.pad(panel, s * .081, .01, -.131, .066, .085, .038);
    }
  }
  if (detailed) {
    for (const s of [-1,1]) {
      for (let j=0; j<13; j++) {
        vest.pad(0x918373,s*.123,.14+j*.011,.172,.003,.006,.003);
        vest.pad(seam,s*.119,.16+j*.011,-.301,.003,.006,.003);
      }
      for(let j=0;j<3;j++) {
        hardware.pad(trim,s*.069,.333+j*.015,-.28,.044,.005,.006,-s*.42);
        hardware.pad(trim,s*.067,.375+j*.015,.16,.044,.005,.006,s*.42);
      }
    }
    vest.pad(rubber,-.145,.205,-.191,.068,.182,.127);
    vest.pad(seam,-.179,.205,-.191,.007,.026,.127);
  }
  cloth(vest, torso);
  hardware.mesh(torso, .6, .39);
  headGear(joint(torso, 'head', 0, .551, .022), hero, c, detailed);

  for (const s of [-1, 1]) {
    const side = s === 1 ? 'left' : 'right';
    const arm = joint(torso, side + 'Arm', s * .228, .4);
    const forearm = joint(arm, side + 'Forearm', 0, -.307);
    const sleeve = new Surface(n), cuff = new Surface(n);
    sleeve.profile(shirt, [[-.341, .043, .041], [-.304, .065, .069], [-.27, .062, .066], [-.236, .076, .079], [-.17, .082, .086], [-.115, .074, .08], [-.042, .093, .096], [.025, .079, .083], [.066, .047, .056], [.076, .012, .021]]);
    sleeve.pad(rubber, s * .075, -.151, 0, .029, .109, .099);
    for (let i = 0; i < (jacket ? 3 : 1); i++) {
      sleeve.pad(panel, s * (.076 + i * .01), -.06 + i * .043, 0, .049, .066, .185, -s * .18);
      sleeve.pad(trim, s * (.1 + i * .01), -.078 + i * .043, 0, .009, .009, .169, -s * .18);
    }
    sleeve.pad(accent, s * .093, -.15, 0, .007, .026, .052);
    if (detailed) {
      for (let i = 0; i < 3; i++) {
        sleeve.oval(i % 2 ? shirt : webbing, 0, -.217 - i * .025, .002, .078 - i * .004, .017, .083 - i * .005, s * (i % 2 ? .14 : -.18));
        sleeve.pad(seam, s * .093, -.123 - i * .012, -.029, .007, .005, .025);
      }
      sleeve.pad(rubber, s * .099, -.153, .004, .012, .038, .057);
      sleeve.pad(trim, s * .107, -.153, .004, .005, .016, .042);
    }
    cloth(sleeve, arm);
    cuff.profile(c.top.style === 'gi' ? hero.skinTone : shirt, [[-.272, .041, .044], [-.232, .044, .048], [-.16, .051, .056], [-.09, .068, .068], [-.054, .068, .07], [0, .064, .064], [.037, .036, .041]]);
    cuff.pad(rubber, s * .046, -.161, 0, .037, .146, .103);
    cuff.pad(panel, s * .064, -.147, 0, .021, .108, .085);
    cuff.pad(webbing, 0, -.236, 0, .111, .047, .102);
    cuff.oval(rubber, 0, -.299, 0, .05, .072, .055);
    for (let i = 0; i < 4; i++) cuff.pad(webbing, 0, -.292 - i * .017, .039, .074, .015, .026);
    cuff.oval(rubber, -s * .039, -.295, .031, .021, .045, .021, s * .48);
    if (detailed) {
      for (let i = 0; i < 4; i++) {
        const y = -.288 - i * .017;
        cuff.oval(0x4c4942, s * .029, y, .042, .014, .009, .015);
        cuff.oval(0x282728, -s * .034, y, .04, .013, .01, .021);
      }
      // Double seams, sleeve reinforcement and a utility strap.
      for (const side of [-1,1]) for (let i=0; i<11; i++) {
        cuff.pad(seam, side*.032, -.092-i*.012, .051-i*.002, .003, .007, .004);
      }
    }
    cloth(cuff, forearm);

    const leg = joint(hips, side + 'Leg', s * .098, -.033);
    const shin = joint(leg, side + 'Shin', 0, -.415);
    const thigh = new Surface(n), calf = new Surface(n);
    thigh.profile(pants, [[-.455, .054, .058], [-.417, .076, .079], [-.391, .072, .081], [-.354, .087, .09], [-.33, .079, .092], [-.293, .092, .097], [-.202, .095, .107], [-.098, .104, .116], [0, .096, .112], [.045, .076, .084]], .88);
    thigh.pad(rubber, 0, -.302, 0, .183, .034, .199);
    thigh.pad(shirt, s * .087, -.192, .006, .061, .167, .156);
    thigh.pad(panel, s * .118, -.148, .007, .021, .059, .162);
    thigh.pad(muted(c.bottom.accent), s * .132, -.169, .007, .008, .029, .036);
    if (c.bottom.style === 'hakama') {
      thigh.pad(shirt, s * .102, -.128, -.058, .047, .264, .168, s * .08);
      thigh.pad(trim, s * .127, -.116, -.053, .009, .229, .009, s * .08);
    }
    if (detailed) {
      for (let k = 0; k < 4; k++) {
        const yy = -.322 - k * .019;
        thigh.oval(k % 2 ? pants : shirt, 0, yy, .074, .076, .012, .021, s * (k % 2 ? .19 : -.26));
      }
      thigh.pad(webbing, s * .061, -.206, .084, .011, .16, .012, s * .06);
      thigh.pad(seam, s * .063, -.205, .09, .003, .145, .005, s * .06);
      thigh.pad(rubber, s * .113, -.122, .049, .025, .019, .025);
    }
    cloth(thigh, leg);
    calf.profile(pants, [[-.344, .051, .051], [-.29, .078, .071], [-.267, .066, .068], [-.231, .077, .073], [-.206, .069, .074], [-.114, .083, .093, -.014], [-.048, .076, .084], [.02, .073, .078], [.045, .057, .056]]);
    calf.pad(rubber, 0, -.057, 0, .161, .037, .18);
    calf.pad(rubber, 0, -.005, .072, .137, .174, .056);
    calf.pad(panel, 0, -.008, .104, .113, .126, .041);
    calf.pad(seam, 0, .023, .127, .073, .009, .005);
    const ankle = joint(shin, side + 'Ankle', 0, -.345);
    const shoe = new Surface(n);
    shoe.profile(boot, [[-.438, .076, .142, .053], [-.399, .078, .142, .053], [-.368, .073, .13, .046], [-.316, .065, .076], [-.235, .075, .078]], .63);
    shoe.pad(rubber, 0, -.43, .056, .163, .046, .304);
    shoe.pad(webbing, 0, -.25, 0, .153, .041, .166);
    if (detailed) {
      for (let i = 0; i < 5; i++) shoe.pad(seam, 0, -.275 - i * .019, .08 + i * .009, .091, .009, .008, i % 2 ? .15 : -.15);
      for (let i = 0; i < 7; i++) shoe.pad(rubber, 0, -.453, -.064 + i * .04, .155, .013, .026);
    }
    shoe.mesh(ankle).position.y = .345;
    if (detailed) {
      for (let i = 0; i < 3; i++) {
        calf.oval(pants, 0, -.154 - i * .03, 0, .081, .019, .084, s * (i % 2 ? .15 : -.18));
        calf.pad(rubber, 0, -.025 - i * .017, .125, .068, .006, .009);
      }
    }
    cloth(calf, shin);
  }
}

export function sculptOperator(hero: CharacterHero, outfit: OutfitBundle, detailed: boolean) {
  const rest = new THREE.Group();
  rest.position.y = .92;
  outfitGeometry(rest, hero, outfit, detailed);
  const model = bindOperator(rest);
  const width = hero.id === 'titan' ? 1.13 : hero.id === 'kira' ? .9 : 1;
  if (width !== 1) model.traverse(n => {
    if (n instanceof THREE.SkinnedMesh) n.geometry.scale(width, 1, 1);
    if (n instanceof THREE.Bone) n.position.x *= width;
  });
  model.updateMatrixWorld(true);
  model.traverse(n => { if (n instanceof THREE.SkinnedMesh) n.skeleton.calculateInverses(); });
  return model;
}

export function loadOperator(hero: string, outfit: string, detailed = true) {
  if (hero !== 'phantom' || outfit !== 'golden_oni' || typeof document === 'undefined' || (location.protocol === 'file:' || window.__apexOffline) && !window.__apexModels) return;
  const key = [hero,outfit,detailed].join('/');
  const url = '/assets/characters/phantom-' + (detailed ? 'studio' : 'field') + '.glb';
  return assets.operator(window.__apexModels?.[detailed?'studio':'field'] ?? url, weave).then(model => { if (model) templates.set(key,model); });
}

export function createBody(hero: CharacterHero, outfit: OutfitBundle, detailed: boolean) {
  const key = [hero.id, outfit.id, detailed].join('/');
  let template = templates.get(key);
  if (!template) {
    template = sculptOperator(hero, outfit, detailed);
    templates.set(key, template);
  }
  const hips = copyOperator(template);
  hips.animations = template.animations;
  return hips;
}
