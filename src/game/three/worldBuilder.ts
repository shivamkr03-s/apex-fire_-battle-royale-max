import { sunSites, addCoast, coastRadius, elevation, coastSites } from './coast';
import {terrainBiome} from './terrainBiome';
import {attachLandmarkVisual} from './landmarkVisual';
import { addPalmTree, dressMap, tile } from './landscape';
import * as THREE from 'three';
import type { MapId } from '../catalog';
import type { AttachmentKind, LootRarity } from '../rules';
import type { ProceduralTexturePack } from './materials';
import { buildVehicleMesh, type VehicleInstance } from './vehicleBuilder';

export interface ObstacleBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY: number;
  door?: boolean;
  opened?: boolean;
  destructible?: boolean;
  hp?: number;
  mesh?: THREE.Object3D;
}

export interface LootSpot {
  id: string;
  position: THREE.Vector3;
  kind: 'weapon' | 'medkit' | 'bandage' | 'armor' | 'gloo' | 'ammo' | 'attachment' | 'supply_drop';
  rarity: LootRarity;
  label: string;
  weaponId?: string;
  attachmentKind?: AttachmentKind;
  collected: boolean;
  mesh: THREE.Group;
}

export interface BuiltWorld {
  group: THREE.Group;
  obstacles: ObstacleBox[];
  spawnPointsA: THREE.Vector3[];
  spawnPointsB: THREE.Vector3[];
  lootSpots: LootSpot[];
  vehicles: VehicleInstance[];
  arenaRadius: number;
  safeZoneMaxRadius: number;
  skyColor: number;
  fogColor: number;
  groundHeightAt: (x: number, z: number) => number;
  animatedParts: Array<{ obj: THREE.Object3D; kind: 'water' | 'holo' | 'ember' | 'palm'; basePos?: THREE.Vector3 }>;
}

function addBoxObstacle(
  group: THREE.Group,
  obstacles: ObstacleBox[],
  id: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  registerCollision: boolean = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(tile(new THREE.BoxGeometry(w, h, d), 5), mat);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  if (registerCollision) {
    obstacles.push({
      id,
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      minY: y, maxY: y + h,
      mesh,
    });
    if(id.startsWith('mil_')||id.startsWith('cont_')||id.startsWith('br_cont'))attachLandmarkVisual(group,obstacles[obstacles.length-1]);
  }
  return mesh;
}

function addCrateCluster(
  group: THREE.Group,
  obstacles: ObstacleBox[],
  prefix: string,
  x: number,
  z: number,
  woodMat: THREE.Material,
  metalMat: THREE.Material,
): void {
  addBoxObstacle(group, obstacles, `${prefix}_c1`, x, 0, z, 2.1, 1.5, 2.1, woodMat, true);
  addBoxObstacle(group, obstacles, `${prefix}_c2`, x + 1.9, 0, z + 0.5, 1.4, 1.25, 1.4, metalMat, true);
}

const _lootBoxGeo = new THREE.BoxGeometry(0.64, 0.28, 0.44);
const _lootDropGeo = new THREE.BoxGeometry(1.5, 1.5, 1.5);
const _lootBeaconGeo = new THREE.CylinderGeometry(0.18, 0.18, 16, 8);
const _lootRingGeo = new THREE.RingGeometry(0.45, 0.56, 18);
const _lootMatCache = new Map<string, THREE.MeshStandardMaterial>();
const _lootRingMatCache = new Map<number, THREE.MeshBasicMaterial>();

function getRarityHex(rarity: LootRarity): number {
  if (rarity === 'mythic') return 0xf59e0b;
  if (rarity === 'epic') return 0xa855f7;
  if (rarity === 'rare') return 0x38bdf8;
  return 0xe2e8f0;
}

export function createLootMesh(kind: LootSpot['kind'], rarity: LootRarity): THREE.Group {
  const g = new THREE.Group();
  const color = kind === 'supply_drop' ? 0xef4444 : getRarityHex(rarity);

  const key = `${kind}:${color}`;
  let mat = _lootMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: kind === 'supply_drop' ? 0.8 : 0.55,
      metalness: 0.45,
      roughness: 0.3,
    });
    _lootMatCache.set(key, mat);
  }

  if (kind === 'supply_drop') {
    const crate = new THREE.Mesh(_lootDropGeo, mat);
    crate.position.y = 0.75;
    g.add(crate);
    let beaconMat = _lootRingMatCache.get(0xfacc15);
    if (!beaconMat) {
      beaconMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.3, depthWrite: false });
      _lootRingMatCache.set(0xfacc15, beaconMat);
    }
    const beacon = new THREE.Mesh(_lootBeaconGeo, beaconMat);
    beacon.position.y = 8.0;
    g.add(beacon);
    return g;
  }

  const box = new THREE.Mesh(_lootBoxGeo, mat);
  box.position.y = 0.25;
  g.add(box);

  let ringMat = _lootRingMatCache.get(color);
  if (!ringMat) {
    ringMat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.72 });
    _lootRingMatCache.set(color, ringMat);
  }
  const ring = new THREE.Mesh(_lootRingGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  g.add(ring);
  return g;
}

export function buildCombatWorld(mapId: MapId, tex: ProceduralTexturePack): BuiltWorld {
  const group = new THREE.Group();
  const obstacles: ObstacleBox[] = [];
  const lootSpots: LootSpot[] = [];
  const vehicles: VehicleInstance[] = [];
  const animatedParts: BuiltWorld['animatedParts'] = [];

  const woodMat = new THREE.MeshStandardMaterial({ map: tex.wood, bumpMap: tex.bumpNoise, bumpScale: 0.04, roughness: 0.78 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.cobble, bumpMap: tex.cobble, bumpScale: 0.065, roughness: 0.8 });
  const sandMat = new THREE.MeshStandardMaterial({ map: tex.sandstone, bumpMap: tex.sandstone, bumpScale: .044, roughness: 0.93 });
  const grassMat = new THREE.MeshStandardMaterial({ map: tex.grass, bumpMap: tex.grass, bumpScale: .042, roughness: 0.96 });
  const tarmacMat = new THREE.MeshStandardMaterial({ map: tex.tarmac, bumpMap: tex.tarmac, bumpScale: .046, roughness: 0.84 });
  // Apply measured surface maps without changing collision or map geometry.
  if(tex.photo){
    const surfaces=[[sandMat,tex.photo.sandstone],[tarmacMat,tex.photo.tarmac],[grassMat,tex.photo.grass],[stoneMat,tex.photo.cobble]] as const;
    for(const [mat,surface] of surfaces){
      mat.normalMap=surface.normalMap;mat.normalScale.set(.55,.55);mat.roughnessMap=surface.roughnessMap;
      mat.bumpMap=null;mat.roughness=1;
    }
  }
  const ochreMat = new THREE.MeshStandardMaterial({ map: tex.cobble, color: 0xdd9b5c, roughness: 0.65 });
  const metalBlueMat = new THREE.MeshStandardMaterial({ map: tex.cobble, color: 0x547998, metalness: 0.55, roughness: 0.4 });
  const metalRedMat = new THREE.MeshStandardMaterial({ map: tex.cobble, color: 0xb74a36, metalness: 0.55, roughness: 0.4 });
  const whiteDeckMat = new THREE.MeshStandardMaterial({ map: tex.cobble, color: 0xe2e8f0, roughness: 0.45, metalness: 0.2 });
  const tealGlassMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.3,
    transparent: true,
    opacity: 0.7,
  });

  if (mapId === 'coastal_village') {
    // Rim Nam Coastal Village (Bermuda South)
    const arenaRadius = 46;
    const beach = new THREE.Mesh(new THREE.CylinderGeometry(arenaRadius + 14, arenaRadius + 14, 0.5, 48), sandMat);
    beach.position.y = -0.25;
    tile(beach.geometry, 5);
    beach.receiveShadow = true;
    group.add(beach);

    // Crystal tropical ocean along North/West edge
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400),
      new THREE.MeshStandardMaterial({ color: 0x287375, bumpMap: tex.water, bumpScale: .094, roughness: 0.23, metalness: 0.28 }),
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, -0.12, 0);
    group.add(ocean);
    animatedParts.push({ obj: ocean, kind: 'water' });

    // Wooden Stilt Houses on West & East Flanks + Central Dock Pier
    addBoxObstacle(group, obstacles, 'pier_deck', 0, 0, -18, 12, 0.35, 22, woodMat, false);
    addBoxObstacle(group, obstacles, 'house_w1', -20, 0, -8, 9, 4.2, 8, woodMat, true);
    addBoxObstacle(group, obstacles, 'house_w1_roof', -20, 4.2, -8, 10, 0.6, 9, ochreMat, false);
    addBoxObstacle(group, obstacles, 'house_e1', 20, 0, 8, 9, 4.2, 8, woodMat, true);
    addBoxObstacle(group, obstacles, 'house_e1_roof', 20, 4.2, 8, 10, 0.6, 9, ochreMat, false);

    // Mid-lane tactical cover (wide open 4m firing lanes preserved!)
    addCrateCluster(group, obstacles, 'mid_w', -8, -4, woodMat, metalBlueMat);
    addCrateCluster(group, obstacles, 'mid_e', 8, 4, woodMat, metalRedMat);
    addBoxObstacle(group, obstacles, 'mid_wall_c', 0, 0, 0, 4.4, 1.55, 0.9, stoneMat, true);
    addBoxObstacle(group, obstacles, 'mid_wall_n', -6, 0, -14, 3.8, 1.5, 0.8, stoneMat, true);
    addBoxObstacle(group, obstacles, 'mid_wall_s', 6, 0, 14, 3.8, 1.5, 0.8, stoneMat, true);

    // Perimeter cliffs / palm trees
    for (const [px, pz] of [[-28, -22], [28, -20], [-30, 22], [30, 20], [-14, 28], [14, 28]]) {
      addPalmTree(group, px, 0, pz, 1.05);
    }

    // Perimeter low seawall
    for (const [wx, wz, ww, wd] of [[0, 45, 90, 2], [-45, 0, 2, 90], [45, 0, 2, 90], [0, -45, 90, 2]]) {
      addBoxObstacle(group, obstacles, `wall_${wx}_${wz}`, wx, 0, wz, ww, 2.2, wd, stoneMat, true);
    }

    dressMap(group, obstacles, mapId, tex.contactShadow,tex.sandstone);
    return {
      group,
      obstacles,
      spawnPointsA: [new THREE.Vector3(-4, 0, 32), new THREE.Vector3(0, 0, 34), new THREE.Vector3(4, 0, 32), new THREE.Vector3(8, 0, 34)],
      spawnPointsB: [new THREE.Vector3(-4, 0, -32), new THREE.Vector3(0, 0, -34), new THREE.Vector3(4, 0, -32), new THREE.Vector3(-8, 0, -34)],
      lootSpots,
      vehicles,
      arenaRadius: 43,
      safeZoneMaxRadius: 44,
      skyColor: 0x38bdf8,
      fogColor: 0xbae6fd,
      groundHeightAt: () => 0,
      animatedParts,
    };
  }

  if (mapId === 'skydeck_arena') {
    // Solara Skydeck Futuristic Plaza (matched to the video!)
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(48, 48, 0.5, 48), whiteDeckMat);
    floor.position.y = -0.25;
    tile(floor.geometry, 5);
    floor.receiveShadow = true;
    group.add(floor);

    // Central Monument Tree Atrium
    const planter = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 1.3, 16), stoneMat);
    planter.position.y = 0.65;
    planter.castShadow = true;
    group.add(planter);
    obstacles.push({ id: 'center_planter', minX: -4.1, maxX: 4.1, minZ: -4.1, maxZ: 4.1, maxY: 1.3 });

    for (const [px, pz, s] of [[0, 0, 1.45], [-1.8, .74, .91], [1.75, -.88, 1.08]]) {
      addPalmTree(group, px, 1.3, pz, s);
    }

    // Tiered Side Pavilions & Holographic Cover Barriers
    for (const sx of [-18, 18]) {
      addBoxObstacle(group, obstacles, `pavilion_${sx}`, sx, 0, 0, 7, 4.5, 16, whiteDeckMat, true);
      addBoxObstacle(group, obstacles, `pav_trim_${sx}`, sx, 4.55, 0, 7.2, 0.35, 16.2, tealGlassMat, false);
    }

    for (const [bx, bz] of [[-10, 12], [10, 12], [-10, -12], [10, -12], [0, 18], [0, -18]]) {
      const barrier = addBoxObstacle(group, obstacles, `holo_${bx}_${bz}`, bx, 0, bz, 4.2, 1.45, 0.55, tealGlassMat, true);
      animatedParts.push({ obj: barrier, kind: 'holo' });
    }

    for (const [wx, wz, ww, wd] of [[0, 44, 88, 2], [-44, 0, 2, 88], [44, 0, 2, 88], [0, -44, 88, 2]]) {
      addBoxObstacle(group, obstacles, `skywall_${wx}_${wz}`, wx, 0, wz, ww, 2.8, wd, stoneMat, true);
    }

    dressMap(group, obstacles, mapId, tex.contactShadow,tex.sandstone);
    return {
      group,
      obstacles,
      spawnPointsA: [new THREE.Vector3(-6, 0, 32), new THREE.Vector3(-2, 0, 34), new THREE.Vector3(2, 0, 34), new THREE.Vector3(6, 0, 32)],
      spawnPointsB: [new THREE.Vector3(-6, 0, -32), new THREE.Vector3(-2, 0, -34), new THREE.Vector3(2, 0, -34), new THREE.Vector3(6, 0, -32)],
      lootSpots,
      vehicles,
      arenaRadius: 42,
      safeZoneMaxRadius: 42,
      skyColor: 0x0284c7,
      fogColor: 0x7dd3fc,
      groundHeightAt: () => 0,
      animatedParts,
    };
  }

  if (mapId === 'mill_yard') {
    // Mill & Factory Yard (Ochre Warehouses, Shipping Containers & Lone Wolf Cage)
    const yard = new THREE.Mesh(new THREE.BoxGeometry(92, 0.5, 92), tarmacMat);
    yard.position.y = -0.25;
    tile(yard.geometry, 5);
    yard.receiveShadow = true;
    group.add(yard);

    // Flanking Ochre Warehouses
    addBoxObstacle(group, obstacles, 'mill_left', -24, 0, 0, 12, 8.5, 34, ochreMat, true);
    addBoxObstacle(group, obstacles, 'mill_right', 24, 0, 0, 12, 8.5, 34, ochreMat, true);

    // Shipping Containers (Red & Blue)
    addBoxObstacle(group, obstacles, 'cont_1', -8, 0, -8, 3.2, 2.8, 7.5, metalRedMat, true);
    addBoxObstacle(group, obstacles, 'cont_2', 8, 0, 8, 3.2, 2.8, 7.5, metalBlueMat, true);
    addBoxObstacle(group, obstacles, 'cont_3', 8, 0, -14, 6.5, 2.6, 3.0, metalRedMat, true);
    addBoxObstacle(group, obstacles, 'cont_4', -8, 0, 14, 6.5, 2.6, 3.0, metalBlueMat, true);

    // Central Stacked Cover
    addCrateCluster(group, obstacles, 'mill_c', 0, 0, woodMat, stoneMat);

    for (const [wx, wz, ww, wd] of [[0, 42, 86, 2], [-42, 0, 2, 86], [42, 0, 2, 86], [0, -42, 86, 2]]) {
      addBoxObstacle(group, obstacles, `yardwall_${wx}_${wz}`, wx, 0, wz, ww, 3.2, wd, stoneMat, true);
    }

    dressMap(group, obstacles, mapId, tex.contactShadow,tex.sandstone);
    return {
      group,
      obstacles,
      spawnPointsA: [new THREE.Vector3(-4, 0, 28), new THREE.Vector3(0, 0, 30), new THREE.Vector3(4, 0, 28), new THREE.Vector3(7, 0, 30)],
      spawnPointsB: [new THREE.Vector3(-4, 0, -28), new THREE.Vector3(0, 0, -30), new THREE.Vector3(4, 0, -28), new THREE.Vector3(-7, 0, -30)],
      lootSpots,
      vehicles,
      arenaRadius: 40,
      safeZoneMaxRadius: 40,
      skyColor: 0xd97706,
      fogColor: 0xfde68a,
      groundHeightAt: () => 0,
      animatedParts,
    };
  }

  // EMERALD ATOLL — Full 50-Player Battle Royale Island (POIs, Vaultable Cover, Vehicles, Rarity Loot, Safe Zone)
  const sun=mapId==='suryagarh';
  const extended = sun || mapId === 'ember_coast';
  const islandRadius = sun?1250:extended ? coastRadius : 134;
  const makeIslandGround=(segments:number,rings:number)=>{
  const islandBase = new THREE.Mesh(new THREE.RingGeometry(0,islandRadius,segments,rings).rotateX(-Math.PI / 2),grassMat);
  // Vary the dry and green patches at a larger scale than the grass tile.
  const ground = islandBase.geometry;
  const field = ground.attributes.position;
  const colors = [];
  for (let i = 0; i < field.count; i++) {
    const x = field.getX(i), z = field.getZ(i);
    if (extended) field.setY(i,elevation(x,z,sun));
    const biome=terrainBiome(x,z,sun);
    const moisture=THREE.MathUtils.smoothstep(biome.wet,.24,.77);
    const shoulder = 1 - THREE.MathUtils.smoothstep(Math.min(Math.abs(x), Math.abs(z)), 5, 9);
    const c=new THREE.Color(0xc6a479).lerp(new THREE.Color(0x73965e),moisture);
    c.lerp(new THREE.Color(0x65736b),THREE.MathUtils.smoothstep(biome.rock,.63,.87)*.64);
    c.lerp(new THREE.Color(0xc1a782),shoulder*.8);
    colors.push(c.r, c.g, c.b);
  }
  ground.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  grassMat.vertexColors = true;
  ground.computeVertexNormals();
  tile(islandBase.geometry, 7);
  islandBase.receiveShadow = true;
  return islandBase;
  };
  const groundFull=makeIslandGround(extended?512:128,extended?250:48);
  groundFull.userData.flightTerrainFull=extended;group.add(groundFull);
  if(extended){const low=makeIslandGround(192,96);low.userData.flightTerrainLow=true;low.visible=false;group.add(low);}

  // Sandy coastal beach ring
  const beachRing = new THREE.Mesh(new THREE.RingGeometry(islandRadius - 9, islandRadius + 7, 64), sandMat);
  const coastUV = beachRing.geometry.attributes.uv;
  for (let i = 0; i < coastUV.count; i++) coastUV.setXY(i, coastUV.getX(i) * 48, coastUV.getY(i) * 48);
  beachRing.receiveShadow = true;
  beachRing.rotation.x = -Math.PI / 2;
  beachRing.position.y = 0.02;
  group.add(beachRing);

  // Surrounding ocean plane
  const brOcean = new THREE.Mesh(
    new THREE.RingGeometry(islandRadius + 5, islandRadius+700, 128),
    new THREE.MeshStandardMaterial({ color: 0x285e6d, bumpMap: tex.water, bumpScale: .094, roughness: 0.23, metalness: 0.25 }),
  );
  brOcean.rotation.x = -Math.PI / 2;
  brOcean.position.y = -0.15;
  group.add(brOcean);
  animatedParts.push({ obj: brOcean, kind: 'water' });

  // Cross-island tarmac highway roads
  const roadN = new THREE.Mesh(new THREE.BoxGeometry(10, 0.05, 228), tarmacMat);
  roadN.position.y = -.018;
  tile(roadN.geometry, 5);
  roadN.receiveShadow = true;
  group.add(roadN);

  const roadE = new THREE.Mesh(new THREE.BoxGeometry(228, 0.05, 10), tarmacMat);
  roadE.position.y = -.017;
  tile(roadE.geometry, 5);
  roadE.receiveShadow = true;
  group.add(roadE);

  // 1. Central Military Compound, Watchtower & Vaultable Perimeter Walls
  addBoxObstacle(group, obstacles, 'mil_hq', -16, 0, -16, 13, 6.2, 11, stoneMat, true);
  addBoxObstacle(group, obstacles, 'mil_hangar', 18, 0, -18, 15, 5.8, 12, metalBlueMat, true);
  addBoxObstacle(group, obstacles, 'mil_tower', 0, 0, -34, 5, 11.5, 5, ochreMat, true);
  addBoxObstacle(group, obstacles, 'mil_low_1', -4, 0, -10, 5.5, 1.25, 0.75, stoneMat, true);
  addBoxObstacle(group, obstacles, 'mil_low_2', 6, 0, -10, 5.5, 1.25, 0.75, stoneMat, true);

  // 2. South Residential Village + Vaultable Courtyard Walls
  addBoxObstacle(group, obstacles, 'vill_wall_w', -14, 0, 34, 0.75, 1.2, 6, stoneMat, true);
  addBoxObstacle(group, obstacles, 'vill_wall_e', 14, 0, 34, 0.75, 1.2, 6, stoneMat, true);

  // 3. Industrial Container Depot (East) & Radar Ruins (West)
  addBoxObstacle(group, obstacles, 'br_cont1', 46, 0, -8, 3.5, 3, 8, metalRedMat, true);
  addBoxObstacle(group, obstacles, 'br_cont2', 54, 0, 8, 3.5, 3, 8, metalBlueMat, true);
  addBoxObstacle(group, obstacles, 'br_cont3', -48, 0, -6, 3.5, 3, 8, ochreMat, true);
  addBoxObstacle(group, obstacles, 'br_ruin_w', -58, 0, -18, 8, 1.35, 0.8, stoneMat, true);
  addBoxObstacle(group, obstacles, 'br_ruin_n', 0, 0, -62, 10, 4.8, 8, stoneMat, true);

  // 4. Tropical Forest & Crates
  for (const [fx, fz] of [
    [-48, -38], [-64, -24], [-44, 52], [48, -48], [66, -28], [52, 50], [-20, -74], [24, 72], [-74, 14], [74, -14],
    [-86, -42], [84, 34], [-34, -84], [38, -76],
  ]) {
    addPalmTree(group, fx, 0, fz, 1.15);
  }
  addCrateCluster(group, obstacles, 'br_mid1', -12, 14, woodMat, metalRedMat);
  addCrateCluster(group, obstacles, 'br_mid2', 14, 12, woodMat, metalBlueMat);

  // Spawn Drivable Vehicles (Tactical Jeep & Sport Motorcycle)
  const jeepBuilt = buildVehicleMesh('jeep', '#4d7c0f');
  jeepBuilt.group.position.set(10, 0, 26);
  jeepBuilt.group.rotation.y = -Math.PI / 2;
  group.add(jeepBuilt.group);
  vehicles.push({
    id: 'veh_jeep_1',
    type: 'jeep',
    group: jeepBuilt.group,
    wheels: jeepBuilt.wheels,
    position: new THREE.Vector3(10, 0, 26),
    yaw: -Math.PI / 2,
    speed: 0,
    maxSpeed: 26,
    health: 650,
    maxHealth: 650,
    radius: 2.1,
    driverId: null,
  });

  const motoBuilt = buildVehicleMesh('moto', '#ef4444');
  motoBuilt.group.position.set(-12, 0, -24);
  motoBuilt.group.rotation.y = Math.PI / 4;
  group.add(motoBuilt.group);
  vehicles.push({
    id: 'veh_moto_1',
    type: 'moto',
    group: motoBuilt.group,
    wheels: motoBuilt.wheels,
    position: new THREE.Vector3(-12, 0, -24),
    yaw: Math.PI / 4,
    speed: 0,
    maxSpeed: 33,
    health: 340,
    maxHealth: 340,
    radius: 1.3,
    driverId: null,
  });

  // 36 Ground Loot Spots (Rarity Tiers, 5 Weapon Classes, Bandages, Medkits, Attachments, Ammo, Armor, Gloo) + 2 Supply Drops
  const lootDefs: Array<{
    x: number;
    z: number;
    kind: LootSpot['kind'];
    rarity: LootRarity;
    label: string;
    weaponId?: string;
    attachmentKind?: AttachmentKind;
  }> = [
      // Military Compound
      { x: -10, z: -26, kind: 'weapon', rarity: 'mythic', label: 'GROZA-X (AR)', weaponId: 'groza_pop' },
      { x: 10, z: -28, kind: 'weapon', rarity: 'epic', label: 'AWM-Y (Sniper)', weaponId: 'awm_duke' },
      { x: -6, z: -12, kind: 'armor', rarity: 'epic', label: 'Armor Lv.3 + Helmet' },
      { x: 8, z: -12, kind: 'attachment', rarity: 'epic', label: '4x Precision Scope', attachmentKind: 'scope_4x' },
      { x: 0, z: -22, kind: 'medkit', rarity: 'rare', label: 'Medkit' },
      { x: -24, z: -16, kind: 'ammo', rarity: 'common', label: 'Rifle / SMG Ammo x60' },
      // Mid-Island Crossroads
      { x: -10, z: 8, kind: 'weapon', rarity: 'mythic', label: 'M4A1 Infernal (AR)', weaponId: 'm4a1_draco' },
      { x: 12, z: -8, kind: 'weapon', rarity: 'epic', label: 'WOODPECKER (Marksman)', weaponId: 'woodpecker_prowler' },
      { x: 0, z: 18, kind: 'bandage', rarity: 'common', label: 'Bandages x3' },
      { x: -6, z: 4, kind: 'attachment', rarity: 'rare', label: 'Extended Mag', attachmentKind: 'ext_mag' },
      { x: 6, z: 4, kind: 'attachment', rarity: 'epic', label: 'Angled Foregrip', attachmentKind: 'foregrip' },
      { x: 0, z: -4, kind: 'supply_drop', rarity: 'mythic', label: 'AIRDROP: AK47 Blue Draco', weaponId: 'ak47_blue_draco' },
      // South Village
      { x: -24, z: 14, kind: 'weapon', rarity: 'epic', label: 'MP40 Chromasonic (SMG)', weaponId: 'mp40_chromasonic' },
      { x: 24, z: 14, kind: 'weapon', rarity: 'epic', label: 'M1014 Scorpio (Shotgun)', weaponId: 'm1014_scorpio' },
      { x: -14, z: 28, kind: 'weapon', rarity: 'rare', label: 'M500 Prime (Pistol)', weaponId: 'm500_seahorse' },
      { x: 16, z: 30, kind: 'bandage', rarity: 'common', label: 'Bandages x3' },
      { x: -18, z: 42, kind: 'medkit', rarity: 'rare', label: 'Medkit' },
      { x: 18, z: 42, kind: 'gloo', rarity: 'rare', label: 'Gloo Walls x3' },
      { x: 0, z: 36, kind: 'armor', rarity: 'rare', label: 'Tactical Vest Lv.2' },
      { x: 34, z: 26, kind: 'attachment', rarity: 'rare', label: '2x Tactical Scope', attachmentKind: 'scope_2x' },
      // East Containers
      { x: 42, z: -18, kind: 'weapon', rarity: 'rare', label: 'P90 Gilded (SMG)', weaponId: 'p90_gilded' },
      { x: 54, z: -2, kind: 'weapon', rarity: 'epic', label: 'M1887 Fury (Shotgun)', weaponId: 'm1887_fury' },
      { x: 46, z: 16, kind: 'armor', rarity: 'epic', label: 'Armor Lv.3 + Helmet' },
      { x: 60, z: 18, kind: 'medkit', rarity: 'rare', label: 'Medkit' },
      { x: 38, z: 6, kind: 'ammo', rarity: 'common', label: 'Ammo Pack x60' },
      // West Ruins & Forest
      { x: -42, z: -18, kind: 'weapon', rarity: 'epic', label: 'XM8 Guardian (AR)', weaponId: 'xm8_guardian' },
      { x: -56, z: -8, kind: 'weapon', rarity: 'rare', label: 'AN94 Howler (AR)', weaponId: 'an94_howler' },
      { x: -52, z: 12, kind: 'bandage', rarity: 'common', label: 'Bandages x3' },
      { x: -38, z: 24, kind: 'gloo', rarity: 'rare', label: 'Gloo Walls x3' },
      { x: -64, z: -30, kind: 'attachment', rarity: 'epic', label: '4x Precision Scope', attachmentKind: 'scope_4x' },
      // Outer Northern / Southern Sectors
      { x: -12, z: -58, kind: 'weapon', rarity: 'epic', label: 'SCAR Megalodon (AR)', weaponId: 'scar_megalodon' },
      { x: 16, z: -58, kind: 'armor', rarity: 'mythic', label: 'Bastion Armor Lv.4' },
      { x: 0, z: -76, kind: 'supply_drop', rarity: 'mythic', label: 'AIRDROP: M60 Dreambreaker', weaponId: 'm60_dreambreaker' },
      { x: -26, z: 66, kind: 'weapon', rarity: 'rare', label: 'USP-2 Dual (Pistol)', weaponId: 'usp2_tactical' },
      { x: 26, z: 66, kind: 'medkit', rarity: 'rare', label: 'Medkit' },
      { x: 0, z: 74, kind: 'ammo', rarity: 'common', label: 'Ammo Pack x60' },
    ];
  dressMap(group, obstacles, mapId, tex.contactShadow,tex.sandstone);
  let cache=0;
  const rifles=['m4a1_draco','mp40_chromasonic','awm_duke','m1014_scorpio','groza_pop'];
  addCoast(group,obstacles,extended,(x,z,gun)=>{
    const weaponId=rifles[cache++%rifles.length];
    lootDefs.push(gun?{x,z,kind:'weapon',rarity:'epic',label:weaponId.replaceAll('_',' '),weaponId}:
      {x,z,kind:cache%3===0?'armor':'medkit',rarity:'rare',label:cache%3===0?'Armor':'Medkit'});
  },sun,tex.photo?new THREE.MeshStandardMaterial({
    map:tex.photo.concrete.map,normalMap:tex.photo.concrete.normalMap,roughnessMap:tex.photo.concrete.roughnessMap,
    normalScale:new THREE.Vector2(.45,.45),roughness:1
  }):undefined,tex.foliage,tarmacMat,woodMat);
  if(extended) (sun?sunSites:coastSites).forEach(([,x,z],i)=>{
    if (!sun && (i===3 || i===7)) return;
    const type=i%2?'jeep':'moto';
    const v=buildVehicleMesh(type);
    const position=new THREE.Vector3(x+9,0,z+3);
    v.group.position.copy(position);
    group.add(v.group);
    vehicles.push({ ...v,position,type,id:'coast'+i,yaw:0,speed:0,maxSpeed:type==='jeep'?32:37,health:480,maxHealth:480,radius:type==='jeep'?1.8:1,driverId:null });
  });
  lootDefs.forEach((ld, idx) => {
    const mesh = createLootMesh(ld.kind, ld.rarity);
    mesh.position.set(ld.x, 0, ld.z);
    group.add(mesh);
    lootSpots.push({
      id: `loot_${idx}`,
      position: new THREE.Vector3(ld.x, 0, ld.z),
      kind: ld.kind,
      rarity: ld.rarity,
      label: ld.label,
      weaponId: ld.weaponId,
      attachmentKind: ld.attachmentKind,
      collected: false,
      mesh,
    });
  });

  return {
    group,
    obstacles,
    spawnPointsA: [new THREE.Vector3(0, 0, 56), new THREE.Vector3(-5, 0, 58), new THREE.Vector3(5, 0, 58), new THREE.Vector3(0, 0, 62)],
    spawnPointsB: [
      new THREE.Vector3(-35, 0, -35),
      new THREE.Vector3(35, 0, -35),
      new THREE.Vector3(-42, 0, 12),
      new THREE.Vector3(42, 0, 18),
      new THREE.Vector3(0, 0, -52),
      new THREE.Vector3(-25, 0, -60),
      new THREE.Vector3(25, 0, -60),
      new THREE.Vector3(54, 0, 32),
    ],
    lootSpots,
    vehicles,
    arenaRadius: extended ? islandRadius-3 : 126,
    safeZoneMaxRadius: extended ? islandRadius-10 : 120,
    skyColor: 0x38bdf8,
    fogColor: 0xbae6fd,
    groundHeightAt: extended ? (x,z)=>elevation(x,z,sun) : () => 0,
    animatedParts,
  };
}

