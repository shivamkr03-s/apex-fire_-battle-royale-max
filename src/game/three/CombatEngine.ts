import {FrameDiagnosticsWindow,softwareRendererHint,legacyTelemetry,type RenderDiagnostics} from '../rendering/frameDiagnostics';
import {setupOutdoorEnvironment,createOutdoorLights,updateOutdoorWeather,SUN_OFFSET,type OutdoorEnvironment} from './outdoorLighting';
import {emptyPractice,type TrainingPracticeData} from '../trainingPractice';
import {updateGrassDetail} from './grassVisual';
import {updatePalmDetail} from './palmVisual';
import {updateLootDetail} from './lootVisual';
import {updateVehicleVisuals,disposeVehicleVisuals} from './vehicleVisual';
import {prepareWoodlandDetail,updateWoodlandDetail,disposeWoodlandDetail} from './forestVisual';
import {FramePacer} from '../rendering/framePacing';
import {clampTouchAxis} from '../touchInput';
import {virtualScope,virtualScopeAttachment,type VirtualScope} from '../virtualScope';
import { adaptRenderQuality, initialQualityState } from '../rendering/AdaptiveQuality';
import {buildWeaponMesh} from './weaponBuilder';
import { Space, groundAt, areAllies, route, squadSize, intercept } from '../physics/space';
import { disposeTree } from '../animation/skin';
import { addSky } from './landscape';
import {scannedCoast,coastScanBudget} from './scannedScenery';
import {loadFacadeWindows} from './facadeScenery';
import {loadStreetscapeFerns,streetscapePlantBudget,type VergePlant} from './tropicalStreetscape';
import * as THREE from 'three';
import {
  CHARACTERS,
  OUTFIT_BUNDLES,
  WEAPONS,
  type GameModeId,
  type GraphicsPreset,
  type MapId,
  type WeaponDef,
} from '../catalog';
import {
  ATTACHMENTS,
  addLootToBackpack,
  applyHealingItem,
  applyWeaponAttachmentStats,
  calculateWeaponDamage,
  canVaultObstacle,
  consumeBackpackItem,
  createBackpack,
  createInitialSafeZone,
  evaluateRoundOutcome,
  generatePlanePath,
  getPlanePositionAt,
  isInsideSafeZone,
  resolveCircleObstacleCollision,
  stepSafeZone,
  type AttachmentKind,
  type BackpackState,
  type EquippedAttachments,
  type LootRarity,
  type PlanePath,
  type SafeZoneState,
} from '../rules';
import type { BrSquadMode } from '../types';
import { soundEngine } from '../audio';
import {
  afterDraw,
  createConfiguredRenderer,
  releaseConfiguredRenderer,
  createTexturePack,
  type ProceduralTexturePack,
} from './materials';
import {
  animateHumanRig,
  attachWeaponToRig,
  buildHumanRig,
  buildParachute,
  type HumanRig,
} from './characterBuilder';
import { buildCombatWorld, createLootMesh, type BuiltWorld, type LootSpot, type ObstacleBox } from './worldBuilder';
import { buildDropPlane, type VehicleInstance } from './vehicleBuilder';
import { animateParachuteVisual, resetParachuteVisual } from './parachuteVisual';
import {attachFieldOperator,detachFieldOperator,fieldVariantFor,selectNearbyOperators} from './fieldOperator';
import {buildFluxWallVisual} from './fluxWallVisual';
import {animateFluxCosmetic} from './fluxCosmeticSculpture';
import {CombatPresentationFx} from './combatPresentationFx';
import type {BarrierSkinId} from '../barrierCollection';
import {aerialDetail,applyAerialDetail,DropCameraRig,type AerialDetail} from './dropPresentation';
import {animateCoastalWater} from './coastalWater';

export type TeamSide = 'A' | 'B';
export type AiPolicy = 'rusher' | 'flanker' | 'cover' | 'sniper';
export type DropState = 'in_plane' | 'freefall' | 'parachuting' | 'landed';

export interface Combatant {
  id: string;
  name: string;
  team: TeamSide;
  isPlayer: boolean;
  policy: AiPolicy;
  characterId: string;
  outfitId: string;
  rig: HumanRig;
  parachute?: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  yaw: number;
  pitch: number;
  hp: number;
  maxHp: number;
  ep: number;
  armor: number;
  maxArmor: number;
  helmetLevel: number;
  vestLevel: number;
  glooWalls: number;
  medkits: number;
  bandages: number;
  alive: boolean;
  knocked: boolean;
  knockedTimer: number;
  respawnAt?: number;
  kills: number;
  damageDealt: number;
  activeSlot: 0 | 1 | 2;
  slots: [WeaponDef, WeaponDef, WeaponDef];
  slotAttachments: [EquippedAttachments, EquippedAttachments, EquippedAttachments];
  ammo: [number, number, number];
  reserve: [number, number, number];
  fireCooldown: number;
  reloadTimer: number;
  fireKick: number;
  skillCooldown: number;
  skillActiveTimer: number;
  isCrouching: boolean;
  isAiming: boolean;
  isGrounded: boolean;
  dropState: DropState;
  isParachuting: boolean;
  aiJumpProgress: number;
  vehicleId: string | null;
  aiThinkTimer: number;
  target?: Combatant;
  reaction?: number;
  lastHeard?: THREE.Vector3;
  healing?: number;
  lastFoot?: number;
  aiTargetPos: THREE.Vector3;
  vaultTimer: number;
  vaultDuration: number;
  vaultStart: THREE.Vector3;
  vaultEnd: THREE.Vector3;
}

export interface DamagePopup {
  id: number;
  value: number;
  isHeadshot: boolean;
  screenX: number;
  screenY: number;
  ttl: number;
}

export interface KillFeedEntry {
  id: number;
  killer: string;
  victim: string;
  weaponName: string;
  isHeadshot: boolean;
  killerTeam: TeamSide;
}

export interface CombatHudSnapshot {
  mode: GameModeId;
  mapId: MapId;
  brSquadMode: BrSquadMode;
  phase: 'plane' | 'freefall' | 'parachuting' | 'buy' | 'active' | 'round_end' | 'match_end';
  round: number;
  scoreA: number;
  scoreB: number;
  roundTimer: number;
  /** Countdown for preparation/intermission; roundTimer remains active-round time. */
  phaseRemaining?: number;
  /** Local-only training observations; absent in other game modes. */
  trainingPractice?: TrainingPracticeData;
  aliveCount: number;
  totalCount: number;
  hp: number;
  maxHp: number;
  ep: number;
  armor: number;
  maxArmor: number;
  vestLevel: number;
  helmetLevel: number;
  glooWalls: number;
  medkits: number;
  bandages: number;
  csMoney: number;
  kills: number;
  damageDealt: number;
  activeSlot: 0 | 1 | 2;
  slots: Array<{
    id: string;
    name: string;
    skinName: string;
    mag: number;
    maxMag: number;
    reserve: number;
    category: string;
    attachments: EquippedAttachments;
  }>;
  backpack: BackpackState;
  nearbyLoot: { id: string; label: string; rarity: LootRarity } | null;
  healChannel: { kind: 'bandage' | 'medkit'; progress: number } | null;
  altitude: number;
  descentSpeed: number;
  planePath: PlanePath | null;
  planeProgress: number;
  autoFire: boolean;
  isReloading: boolean;
  isAiming: boolean;
  isKnocked: boolean;
  inVehicle: boolean;
  vehicleSpeed: number;
  vehicleHealth: number;
  nearbyVehicle: boolean;
  door?: string;
  fuel: number;
  reloadProgress: number;
  damageBearing?: number;
  telemetry: string;
  /** Measured render intervals; absent before enough actual rendered frames. */
  diagnostics?: RenderDiagnostics;
  nearbyReviveName: string | null;
  skillName: string;
  skillCooldown: number;
  skillActive: boolean;
  safeZone: SafeZoneState;
  playerPos: { x: number; z: number; yaw: number };
  teammates: Array<{ id: string; name: string; hp: number; maxHp: number; knocked: boolean; alive: boolean; x: number; z: number }>;
  enemiesMinimap: Array<{ x: number; z: number }>;
  damagePopups: DamagePopup[];
  killFeed: KillFeedEntry[];
  bannerText: string | null;
  winnerTeam: TeamSide | null;
}

export interface CombatEngineConfig {
  barrierSkinId?:BarrierSkinId;
  mode: GameModeId;
  mapId: MapId;
  brSquadMode?: BrSquadMode;
  autoFire?: boolean;
  playerName: string;
  characterId: string;
  outfitId: string;
  primaryWeaponId: string;
  evoLevel: number;
  graphicsPreset: GraphicsPreset;
  sensitivity: number;
  sfxVolume: number;
  allies?: import('../catalog').FriendEntry[];
  difficulty?: number;
  fieldOfView?: number;
  shake?: number;
  bindings?: Record<string,string>;
  frameLimit?: number;
  resolutionScale?:number;
  onHudUpdate: (snap: CombatHudSnapshot) => void;
  onMatchFinished: (result: { won: boolean; kills: number; headshots:number; damage: number; mode: GameModeId; mapId: MapId }) => void;
}

interface Tracer {
  mesh: THREE.Mesh;
  ttl: number;
}

interface Spark {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  ttl: number;
}

const _sharedTracerGeo = new THREE.BoxGeometry(0.036, 0.036, 1);
const _sharedSparkGeo = new THREE.BoxGeometry(0.075, 0.075, 0.075);
const _tracerMatCache = new Map<string, THREE.MeshBasicMaterial>();
const _sparkMatCache = new Map<string, THREE.MeshBasicMaterial>();

function getTracerMat(colorHex: string): THREE.MeshBasicMaterial {
  let m = _tracerMatCache.get(colorHex);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: new THREE.Color(colorHex), transparent: true, opacity: 0.85 });
    _tracerMatCache.set(colorHex, m);
  }
  return m;
}

function getSparkMat(colorHex: string): THREE.MeshBasicMaterial {
  let m = _sparkMatCache.get(colorHex);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: new THREE.Color(colorHex) });
    _sparkMatCache.set(colorHex, m);
  }
  return m;
}

export class CombatEngine {
  private container!: HTMLElement;
  private config: CombatEngineConfig;
  private renderer!: THREE.WebGLRenderer;
  private isSoftwareGl!: boolean;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private tex: ProceduralTexturePack;
  private outdoor!: OutdoorEnvironment;
  private world: BuiltWorld;
  private space: Space;
  private skyTime!: {value:number};
  private wind?: {value:number};
  private shoulder = 1;
  private headshots = 0;
  private stepTime = 0;
  private lastHit?: {angle:number;until:number};
  private overlay = false;
  private lastSample = performance.now();
  private sampleFrames = 0;
  private telemetry = '';
  private diagnosticsWindow=new FrameDiagnosticsWindow();
  private lastDiagnosticsAt=0;private diagnostics?:RenderDiagnostics;
  private maxRatio = 1;
  private qualityState = initialQualityState();
  private aerialVisuals=false;
  private nextLootDetailUpdate=0;
  private detailState:AerialDetail={air:false,coarseTerrain:false,hideDetail:false};
  private dropCamera=new DropCameraRig();
  private preparing=true;
  private activeExternalBots=new Set<Combatant>();
  private nextOperatorUpdate=0;
  private accumulator = 0;
  private get br() {return this.config.mode.startsWith('br_');}
  private friends(a: Combatant,b: Combatant) {
    return areAllies(a,b,this.br,squadSize(this.config.brSquadMode));
  }
  private nearby(c:Combatant,r=4) {
    return this.space.near(c.position.x,c.position.z,r);
  }
  private sight(a:Combatant, b:Combatant) {
    const start=a.position.clone(); start.y+=a.isCrouching?1.1:1.5;
    const end=b.position.clone(); end.y+=b.isCrouching?.92:1.28;
    const d=start.distanceTo(end);
    if (intercept(start,end,this.nearby(a,d))<1) return false;
    for (let k=3;k<d;k+=3) {
      const f=k/d;
      if (this.world.groundHeightAt(start.x+(end.x-start.x)*f,start.z+(end.z-start.z)*f)>start.y+(end.y-start.y)*f) return false;
    }
    return true;
  }
  public setOverlay(open:boolean) {
    this.overlay=open;
    if (open) {
      this.onWindowBlur();
      if (document.pointerLockElement) document.exitPointerLock();
    }
  }
  private byDoor(c:Combatant) {
    return this.world.obstacles.find(o=>o.door && o.mesh && c.position.distanceTo(o.mesh.position)<2.95);
  }
  private landing(c:Combatant,feet:number) {
    const {x,z}=c.position;
    return groundAt(x,z,feet,this.nearby(c),this.world.groundHeightAt(x,z));
  }

  private combatants: Combatant[] = [];
  private player!: Combatant;
  private backpack: BackpackState = createBackpack(10);
  private glooGroup = new THREE.Group();
  private presentationFx:CombatPresentationFx|null=null;
  private glooIdCounter = 0;

  private dropPlane: ReturnType<typeof buildDropPlane> | null = null;
  private planePath: PlanePath | null = null;
  private planeProgress = 0;

  private tracers: Tracer[] = [];
  private sparks: Spark[] = [];
  private safeZoneRingMesh: THREE.Mesh;

  private keys = new Set<string>();
  private touchMove = { x: 0, y: 0 };
  private touchRun=false;
  private touchFire = false;
  private autoFire = false;
  private paused = false;
  private manuallyPaused=false;
  private hudEditing=false;
  private disposed = false;
  private timerHandle: number | null = null;
  private timerKind:'raf'|'timeout'='raf';
  private frameEpoch=0;private framePacer=new FramePacer();private visibilitySuspended=false;
  private lastTime = performance.now();

  private phase: CombatHudSnapshot['phase'] = 'active';
  private round = 1;
  private scoreA = 0;
  private scoreB = 0;
  private csMoney = 800;
  private roundTimer = 95;
  private buyTimer = 12;
  private roundEndTimer = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;
  private winnerTeam: TeamSide | null = null;

  private healChannel: { kind: 'bandage' | 'medkit'; elapsed: number; duration: number; itemId?: string } | null = null;
  private hitstopTimer = 0;
  private trauma = 0;
  private safeZone: SafeZoneState;
  private damagePopups: Array<DamagePopup & { worldPos: THREE.Vector3 }> = [];
  private killFeed: KillFeedEntry[] = [];
  private popupSeq = 1;
  private hudEmitAccum = 0;
  private glooUsedCount = 0;
  private trainingPractice=emptyPractice();
  private matchReported = false;

  private raycaster = new THREE.Raycaster();
  private tmpVec = new THREE.Vector3();
  private tmpVec2 = new THREE.Vector3();
  private tmpBox = new THREE.Box3();
  private tmpSphere = new THREE.Sphere();

  constructor(container: HTMLElement | null, config: CombatEngineConfig) {
    if(!container) {
      // Render-free deterministic test entry. Uses the same world, input and simulation.
      this.config=config;
      this.autoFire=!!config.autoFire;
      this.scene=new THREE.Scene();
      this.camera=new THREE.PerspectiveCamera(64,16/9,.1,1550);
      const tile=(name:string)=>{const map=new THREE.CanvasTexture({} as HTMLCanvasElement);map.name=name;return map;};
      const maps={sandstone:tile('sandstone'),cobble:tile('cobble'),tarmac:tile('tarmac'),water:tile('water'),contactShadow:tile('contactShadow'),wood:tile('wood'),grass:tile('grass'),bumpNoise:tile('bumpNoise')};
      this.tex={...maps,dispose:()=>Object.values(maps).forEach(map=>map.dispose())};
      this.world=buildCombatWorld(config.mapId,this.tex);
      this.scene.add(this.world.group,this.glooGroup);
      this.space=new Space(this.world.obstacles);
      this.safeZone=createInitialSafeZone(this.world.safeZoneMaxRadius);
      this.safeZoneRingMesh=new THREE.Mesh();
      this.setupMatch();
      this.emitHud(true);
      return;
    }
    this.container = container;
    this.config = config;
    this.autoFire = Boolean(config.autoFire);

    const { renderer, isSoftwareGl } = createConfiguredRenderer(container, config.graphicsPreset,config.resolutionScale);
    this.renderer = renderer;
    this.isSoftwareGl = isSoftwareGl;

    this.scene = new THREE.Scene();
    this.tex = createTexturePack(renderer);

    this.world = buildCombatWorld(config.mapId, this.tex);
    this.space=new Space(this.world.obstacles);
    this.wind=this.world.group.getObjectByName('grass')?.userData.wind;
    this.maxRatio=renderer.getPixelRatio();
    this.scene.add(this.world.group);
    this.scene.add(this.glooGroup);
    if(config.graphicsPreset!=='low'&&!isSoftwareGl){this.presentationFx=new CombatPresentationFx();this.scene.add(this.presentationFx.root);}

    this.scene.background = new THREE.Color(this.world.skyColor);
    this.skyTime=addSky(this.scene,config.mapId);
    this.outdoor=setupOutdoorEnvironment(this.scene,config.mapId,config.graphicsPreset,this.isSoftwareGl);

    const w = container.clientWidth || 1280;
    const h = container.clientHeight || 720;
    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.105, config.mapId==='suryagarh'?2900:config.mapId==='ember_coast'?1550:420);

    // Lighting
    const {sun}=createOutdoorLights(this.scene,config.mapId);this.sun=sun;
    if (!isSoftwareGl && config.graphicsPreset !== 'low') {
      sun.castShadow = true;
      const resolution = ['high','ultra'].includes(config.graphicsPreset) ? 2048 : 1024;
      sun.shadow.mapSize.set(resolution, resolution);
      sun.shadow.normalBias = .026;
      sun.shadow.bias = -.00018;
      const d = 48;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.camera.far = 192;
    }

    this.safeZone = createInitialSafeZone(this.world.safeZoneMaxRadius);
    const szGeo = new THREE.CylinderGeometry(1, 1, 28, 48, 1, true);
    const szMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.safeZoneRingMesh = new THREE.Mesh(szGeo, szMat);
    this.safeZoneRingMesh.position.y = 14;
    this.safeZoneRingMesh.scale.set(this.safeZone.currentRadius, 1, this.safeZone.currentRadius);
    this.safeZoneRingMesh.visible=this.br;
    this.scene.add(this.safeZoneRingMesh);

    this.setupMatch();
    this.attachEvents();
    this.updateAerialVisuals();
    this.updateCamera(1/60);
    updateVehicleVisuals(this.world.vehicles,this.player.position,this.config.graphicsPreset,this.detailState.hideDetail,this.isSoftwareGl,this.player.vehicleId);
    // Load the local texture atlas and shader variants before starting the
    // flight clock. First-frame compile stalls no longer count as plane travel.
    const prepare=async()=>{
      await Promise.race([Promise.all([this.tex.ready??Promise.resolve(),this.dropPlane?.ready??Promise.resolve(false),this.outdoor.ready]),new Promise<void>(r=>setTimeout(r,2200))]);
      if(this.dropPlane)void this.dropPlane.ready.then(loaded=>{if(loaded&&!this.disposed)this.renderer.domElement.dataset.transportVisual='cc0-pbr';});
      if(this.disposed)return;
      prepareWoodlandDetail(this.world.group,config.graphicsPreset,this.isSoftwareGl);
      if(config.graphicsPreset!=='low'){
        const coastal=['emerald_island','ember_coast','suryagarh','coastal_village'].includes(config.mapId);
        if(coastal&&!this.isSoftwareGl){
          const scan=scannedCoast(this.world.arenaRadius,coastScanBudget(config.graphicsPreset));
          void scan.then(mesh=>{
            if(this.disposed){disposeTree(mesh);return;}
            mesh.visible=!this.detailState.hideDetail;this.world.group.add(mesh);
            this.renderer.domElement.dataset.scannedCoastDetail=String(mesh.userData.cliffCount);
          }).catch(()=>{});
        }
        const streetscape=this.world.group.getObjectByName('tropical-pedestrian-streetscape');
        const fernBudget=streetscapePlantBudget(config.graphicsPreset,this.isSoftwareGl);
        if(streetscape&&fernBudget){
          const plants=streetscape.userData.fernPlacements as VergePlant[];
          void loadStreetscapeFerns(plants,fernBudget).then(batch=>{
            if(!batch)return;
            if(this.disposed){disposeTree(batch);return;}
            batch.visible=!this.detailState.hideDetail;
            streetscape.add(batch);
            this.renderer.domElement.dataset.streetscapeFerns=String(batch.userData.fernCount);
          }).catch(()=>{});
        }
        void loadFacadeWindows(this.world.obstacles).then(group=>{
          if(!group)return;
          if(this.disposed){disposeTree(group);return;}
          group.visible=!this.detailState.hideDetail;this.world.group.add(group);this.renderer.domElement.dataset.facadeWindows=String(group.userData.windowCount);
        }).catch(()=>{});
      }
      try{await Promise.race([this.renderer.compileAsync(this.scene,this.camera),new Promise<void>(r=>setTimeout(r,2200))]);}catch{}
      if(this.disposed)return;
      this.renderer.render(this.scene,this.camera);
      this.preparing=false;
      this.visibilitySuspended=document.hidden;this.resetFrameClock();
      this.emitHud(true);
      this.loop();
    };
    void prepare();
  }

  private flightRatio(){
    return this.config.resolutionScale||this.config.graphicsPreset==='ultra'?this.maxRatio:Math.min(this.maxRatio,.85);
  }
  private updateAerialVisuals(){
    const p=this.player;
    const altitude=p.position.y-this.world.groundHeightAt(p.position.x,p.position.z);
    const next=aerialDetail(this.br?p.dropState:'landed',altitude,this.detailState);
    if(this.config.mapId!=='suryagarh'&&this.config.mapId!=='ember_coast')next.coarseTerrain=false;
    const before=this.detailState;
    applyAerialDetail(this.world.group,next,before);
    if(next.coarseTerrain!==before.coarseTerrain)this.renderer.domElement.dataset.terrainLod=next.coarseTerrain?'flight':'full';
    if(next.hideDetail!==before.hideDetail){
      this.renderer.shadowMap.autoUpdate=!next.hideDetail;
      this.renderer.shadowMap.needsUpdate=!next.hideDetail;
      this.renderer.domElement.dataset.aerialDetail=next.hideDetail?'reduced':'full';
    }
    this.detailState=next;
    if(next.air===this.aerialVisuals)return;
    this.aerialVisuals=next.air;
    if(next.air&&this.renderer.getPixelRatio()>this.flightRatio())this.renderer.setPixelRatio(this.flightRatio());
    this.qualityState=initialQualityState();
  }
  private sun!: THREE.DirectionalLight;

  private setupMatch(): void {
    this.dropCamera.reset();
    this.round = 1;
    this.scoreA = 0;
    this.scoreB = 0;
    this.csMoney = 1200;
    this.winnerTeam = null;
    this.matchReported = false;
    this.healChannel = null;
    this.backpack = createBackpack(10);
    this.spawnRoundCombatants();
  }

  private isClashMode(): boolean {
    return (
      this.config.mode === 'cs_ranked' ||
      this.config.mode === 'cs_casual' ||
      this.config.mode === 'lone_wolf' ||
      this.config.mode === 'custom'
    );
  }

  private clearCombatants(): void {
    this.presentationFx?.clear();
    for (const c of this.combatants) {
      detachFieldOperator(c.rig);
      disposeTree(c.rig.root);
      this.scene.remove(c.rig.root);
      if (c.parachute) this.scene.remove(c.parachute);
    }
    this.combatants = [];
    this.activeExternalBots.clear();this.nextOperatorUpdate=0;
    if (this.dropPlane) {
      this.scene.remove(this.dropPlane.group);
      this.dropPlane = null;
    }
    while (this.glooGroup.children.length > 0) {
      const wall=this.glooGroup.children[0];this.glooGroup.remove(wall);disposeTree(wall);
    }
    this.world.obstacles = this.world.obstacles.filter((o) => !o.destructible);
    this.space=new Space(this.world.obstacles);
    this.healChannel=null;
  }

  private spawnRoundCombatants(): void {
    this.clearCombatants();

    const isBR = this.br;
    const isTraining = this.config.mode === 'training';
    const isLoneWolf = this.config.mode === 'lone_wolf';
    const count = squadSize(this.config.brSquadMode);

    const teamASize = isLoneWolf ? 1 : isTraining ? 1 : isBR ? count : 4;
    const teamBSize = isLoneWolf ? 1 : isTraining ? 5 : isBR ? 50 - teamASize : 4;

    const primaryWep = WEAPONS.find((w) => w.id === this.config.primaryWeaponId) || WEAPONS[0];
    const pistol = WEAPONS.find((w) => w.id === 'm500_seahorse') || WEAPONS[13];
    const usp = WEAPONS.find((w) => w.id === 'usp2_tactical') || pistol;
    const melee = WEAPONS.find((w) => w.id === 'scythe_grim') || WEAPONS[15];

    const startingPrimary = isBR
      ? usp
      : this.isClashMode() && this.round === 1 && !isLoneWolf
        ? usp
        : primaryWep;

    if (isBR) {
      this.planePath = generatePlanePath(this.world.arenaRadius);
      this.planeProgress = 0.06;
      this.dropPlane = buildDropPlane(this.config.graphicsPreset!=='low');
      const startPos = getPlanePositionAt(this.planePath, this.planeProgress);
      this.dropPlane.group.position.set(startPos.x, startPos.y, startPos.z);
      this.dropPlane.group.rotation.y = startPos.yaw;
      this.scene.add(this.dropPlane.group);
    } else {
      this.planePath = null;
      this.planeProgress = 0;
    }

    const createUnit = (
      id: string,
      name: string,
      team: TeamSide,
      isPlayer: boolean,
      policy: AiPolicy,
      charId: string,
      outfitId: string,
      spawnPos: THREE.Vector3,
      startWep: WeaponDef,
      aiJumpProgress: number,
    ): Combatant => {
      const hero = CHARACTERS.find((c) => c.id === charId) || CHARACTERS[0];
      const outfit = OUTFIT_BUNDLES.find((o) => o.id === outfitId) || OUTFIT_BUNDLES[0];
      const rig = buildHumanRig(hero, outfit, startWep, isPlayer ? this.config.evoLevel : 5, {
        contactShadowTex: this.tex.contactShadow,
        detailed: false,realistic:isPlayer,
      });

      const pos = spawnPos.clone();
      if (isBR && this.planePath) {
        const pp = getPlanePositionAt(this.planePath, this.planeProgress);
        pos.set(pp.x, pp.y, pp.z);
        rig.root.visible = false;
      }
      rig.root.position.copy(pos);
      this.scene.add(rig.root);

      let parachute: THREE.Group | undefined;
      if (isBR) {
        parachute = buildParachute(team === 'A' ? '#f59e0b' : '#ef4444');
        parachute.position.copy(pos);
        parachute.visible = false;
        this.scene.add(parachute);
      }

      return {
        id,
        name,
        team,
        isPlayer,
        policy,
        characterId: charId,
        outfitId,
        rig,
        parachute,
        position: pos,
        velocity: new THREE.Vector3(),
        yaw: isBR&&this.planePath?getPlanePositionAt(this.planePath,this.planeProgress).yaw:team === 'A' ? Math.PI : 0,
        pitch: 0,
        hp: 200,
        maxHp: 200,
        ep: isPlayer ? 50 : 0,
        armor: isBR ? 0 : 120,
        maxArmor: 200,
        helmetLevel: isBR ? 0 : 2,
        vestLevel: isBR ? 0 : 2,
        glooWalls: isTraining ? 9 : isBR ? 1 : 2,
        medkits: isBR ? 1 : 2,
        bandages: isBR ? 2 : 0,
        alive: true,
        knocked: false,
        knockedTimer: 0,
        kills: 0,
        damageDealt: 0,
        activeSlot: 0,
        slots: [startWep, pistol, melee],
        slotAttachments: [{}, {}, {}],
        ammo: [startWep.magSize, pistol.magSize, 1],
        reserve: [startWep.reserveAmmo, pistol.reserveAmmo, 1],
        fireCooldown: 0,
        reloadTimer: 0,
        fireKick: 0,
        skillCooldown: 0,
        skillActiveTimer: 0,
        isCrouching: false,
        isAiming: false,
        isGrounded: !isBR,
        dropState: isBR ? 'in_plane' : 'landed',
        isParachuting: false,
        aiJumpProgress,
        vehicleId: null,
        aiThinkTimer: Math.random() * 0.4,
        aiTargetPos: pos.clone(),
        vaultTimer: 0,
        vaultDuration: 0.36,
        vaultStart: new THREE.Vector3(),
        vaultEnd: new THREE.Vector3(),
      };
    };

    const prevKills = this.player ? this.player.kills : 0;
    const prevDmg = this.player ? this.player.damageDealt : 0;
    const prevSlot0 = this.player && this.round > 1 ? this.player.slots[0] : startingPrimary;
    const prevArmor = this.player && this.round > 1 ? Math.max(120, this.player.armor) : 120;

    this.player = createUnit(
      'player',
      this.config.playerName,
      'A',
      true,
      'rusher',
      this.config.characterId,
      this.config.outfitId,
      this.world.spawnPointsA[0],
      prevSlot0,
      0.5,
    );
    this.player.kills = prevKills;
    this.player.damageDealt = prevDmg;
    this.player.armor = isBR ? 0 : prevArmor;
    this.combatants.push(this.player);

    if (isBR) {
      // Populate starter BR backpack items (Bandages, Medkit, Flux Wall)
      this.backpack = addLootToBackpack(this.backpack, {
        id: 'bp_bandage',
        kind: 'bandage',
        name: 'Field Bandage',
        rarity: 'common',
        count: 2,
        maxStack: 5,
      }).next;
      this.backpack = addLootToBackpack(this.backpack, {
        id: 'bp_medkit',
        kind: 'medkit',
        name: 'Combat Medkit',
        rarity: 'rare',
        count: 1,
        maxStack: 3,
      }).next;
    }

    const allyNames = ['RiyA | FF !!', 'Rex | KINGDOM', 'KARAN | FF'];
    const allyChars = ['kira', 'ryder', 'titan'];
    const allyOutfits = ['field_operator', 'coast_ranger', 'field_operator'];
    const policies: AiPolicy[] = ['flanker', 'rusher', 'cover', 'sniper'];

    for (let i = 1; i < teamASize; i++) {
      const sp = this.world.spawnPointsA[i % this.world.spawnPointsA.length];
      this.combatants.push(
        createUnit(
          `ally_${i}`,
          'BOT · '+(this.config.allies?.[i-1]?.name ?? allyNames[i - 1]),
          'A',
          false,
          policies[i % policies.length],
          this.config.allies?.[i-1]?.characterId ?? allyChars[i - 1],
          this.config.allies?.[i-1]?.outfitId ?? allyOutfits[i - 1],
          sp,
          isBR ? usp : this.round === 1 ? pistol : WEAPONS[(i * 2) % 8],
          0.35 + i * 0.1,
        ),
      );
    }

    const enemyNames = [
      'ShadowViper', 'ApexReaper', 'DesertFang', 'BlazeOni',
      'KryptonFF', 'VenomSniper', 'NovaStriker', 'CrimsonWolf',
      'PhantomAce', 'CyberHawk', 'TitaniumX', 'RogueLynx',
      'IronSpecter', 'KobraZero', 'SolarKnight', 'DriftPulse',
    ];
    for (let i = 0; i < teamBSize; i++) {
      const sp = this.world.spawnPointsB[i % this.world.spawnPointsB.length];
      const hero = CHARACTERS[(i + 1) % CHARACTERS.length];
      const outfit = (i%4!==3?OUTFIT_BUNDLES.find(o=>o.id===(i%4===0?'coast_ranger':'field_operator')):undefined) ?? OUTFIT_BUNDLES[(i + 3) % OUTFIT_BUNDLES.length];
      const wep = isTraining
        ? WEAPONS[0]
        : isBR
          ? WEAPONS[i % 14]
          : this.isClashMode() && this.round === 1
            ? pistol
            : WEAPONS[i % 11];
      this.combatants.push(
        createUnit(
          `enemy_${i}`,
          `BOT · ${enemyNames[i % enemyNames.length]}${teamBSize > 16 ? ` #${i + 1}` : ''}`,
          'B',
          false,
          policies[i % policies.length],
          hero.id,
          outfit.id,
          sp,
          wep,
          0.12 + (i / Math.max(1, teamBSize)) * 0.72,
        ),
      );
    }

    if (isBR) {
      this.phase = 'plane';
      this.roundTimer = (this.config.mapId==='ember_coast'||this.config.mapId==='suryagarh')?600:260;
      this.showBanner('BOARDING FLIGHT · PRESS [SPACE] TO JUMP', 3.5);
    } else if (this.isClashMode() && !isLoneWolf) {
      this.phase = 'buy';
      this.buyTimer = 10;
      this.roundTimer = 95;
      this.showBanner(`ROUND ${this.round} · BUY PHASE`, 2.5);
    } else {
      this.phase = 'active';
      this.roundTimer = isTraining ? 999 : 90;
      this.showBanner(isLoneWolf ? 'LONE WOLF 1v1 DUEL' : 'TRAINING GROUND', 2.2);
    }
  }

  private showBanner(text: string, sec: number): void {
    this.bannerText = text;
    this.bannerTimer = sec;
  }

  private attachEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('resize', this.onResize);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
  }

  private onContextMenu = (e: Event) => e.preventDefault();

  private onWindowBlur = () => {
    this.keys.clear();
    this.touchFire = false;
    this.touchRun=false;
    this.player.isAiming = false;
    this.setTouchMove(0,0);
  };

  private onVisibilityChange = () => {
    this.visibilitySuspended=document.hidden;
    if(this.visibilitySuspended)this.onWindowBlur();
    this.resetFrameClock();
    if(!this.preparing&&!this.disposed){this.cancelFrame();this.scheduleFrame();}
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container?.clientWidth || 1280;
    const h = this.container?.clientHeight || 720;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if(this.paused&&!this.preparing)this.renderer.render(this.scene,this.camera);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if(e.code==='F9'&&!e.repeat){e.preventDefault();this.capture();return;}
    if(e.code==='F8' && !e.repeat){e.preventDefault();this.saveFrame();return;}
    if (this.paused) return;
    if(this.overlay || e.repeat || this.phase==='match_end')return;
    const code = this.config.bindings?.[e.code] ?? e.code;
    this.keys.add(code);

    if (code === 'Digit1') this.switchWeaponSlot(0);
    else if (code === 'Digit2') this.switchWeaponSlot(1);
    else if (code === 'Digit3') this.switchWeaponSlot(2);
    else if (code === 'KeyR') this.startReload(this.player);
    else if (code === 'KeyQ' || code === 'KeyG') this.deployGlooWall(this.player);
    else if (code === 'Digit4' || code === 'KeyH') this.startHealing(this.player, 'medkit');
    else if (code === 'KeyV') this.startHealing(this.player, 'bandage');
    else if (code === 'KeyC' || code === 'ControlLeft') this.player.isCrouching = !this.player.isCrouching;
    else if (code === 'KeyX') this.shoulder *= -1;
    else if (code === 'KeyE') this.activateCharacterSkill(this.player);
    else if (code === 'KeyF') this.handleInteract();
    else if (code === 'Space') {
      e.preventDefault();
      this.triggerJump();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(this.config.bindings?.[e.code] ?? e.code);
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.paused || this.overlay || this.phase==='match_end') return;
    if (e.button === 0) {
      if (document.pointerLockElement !== this.renderer.domElement && this.phase === 'active') {
        this.renderer.domElement.requestPointerLock?.()?.catch(()=>{});
      }
      this.keys.add('MouseLeft');
    } else if (e.button === 2) {
      this.player.isAiming = true;
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.keys.delete('MouseLeft');
    else if (e.button === 2) this.player.isAiming = false;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.paused) return;
    const locked = document.pointerLockElement === this.renderer.domElement;
    if (locked || this.keys.has('MouseLeft') || this.player.isAiming) {
      const sens = 0.0022 * this.config.sensitivity;
      const beforeYaw=this.player.yaw;
      this.player.yaw -= e.movementX * sens;
      this.observeTrainingTurn(beforeYaw);
      this.player.pitch = Math.max(-0.72, Math.min(0.68, this.player.pitch - e.movementY * sens));
    }
  };

  // External Controls (Touch HUD, Backpack & Settings)
  private recording?:MediaRecorder;
  private capture(){
    if(this.recording?.state==='recording'){this.recording.stop();return}
    if(!window.MediaRecorder||!this.renderer.domElement.captureStream){
      this.showBanner('Recording unavailable in this browser',2);return;
    }
    const stream=this.renderer.domElement.captureStream(30);
    try{
      const recorder=this.recording=new MediaRecorder(stream,{videoBitsPerSecond:8000000});
      const parts:Blob[]=[];
      recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};
      recorder.onstop=()=>{
        stream.getTracks().forEach(t=>t.stop());
        if(!parts.length)return;
        const link=document.createElement('a');
        link.href=URL.createObjectURL(new Blob(parts,{type:recorder.mimeType}));
        link.download='Apex-'+Date.now()+(recorder.mimeType.includes('mp4')?'.mp4':'.webm');
        link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000);
      };
      recorder.start(500);
      this.showBanner('Recording 20s · F9 to finish',2);
      setTimeout(()=>{if(recorder.state==='recording')recorder.stop()},20000);
    }catch{stream.getTracks().forEach(t=>t.stop());this.showBanner('Recording unavailable',2)}
  }
  public saveFrame() {
    if(!this.renderer || this.disposed)return;
    this.renderer.render(this.scene,this.camera);
    this.renderer.domElement.toBlob(blob=>{
      if(!blob)return;
      const link=document.createElement('a');
      link.download='Apex-Fire-'+this.config.mapId+'-'+Date.now()+'.png';
      link.href=URL.createObjectURL(blob);
      link.click();
      window.setTimeout(()=>URL.revokeObjectURL(link.href),5000);
    },'image/png');
  }

  public setPaused(p:boolean):void{this.manuallyPaused=p;this.applyPauseState();}
  /** Local-only editor freeze independent of the manual pause menu. */
  public setHudEditing(p:boolean):void{this.hudEditing=p;this.applyPauseState();}
  private applyPauseState():void{
    const p=this.manuallyPaused||this.hudEditing;
    if(this.paused===p)return;this.paused=p;
    if(p)this.onWindowBlur();
    if(p&&typeof document!=='undefined'&&document.pointerLockElement)document.exitPointerLock?.();
    this.resetFrameClock();
    if(this.renderer&&!this.preparing&&!this.disposed){
      this.cancelFrame();
      // Present the final frozen scene, then stop GPU submissions while paused.
      if(p&&!this.visibilitySuspended)this.renderer.render(this.scene,this.camera);
      this.scheduleFrame();
    }
  }

  public setAutoFire(enabled: boolean): void {
    this.autoFire = enabled;
    this.emitHud(true);
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMove.x=clampTouchAxis(x);
    this.touchMove.y=clampTouchAxis(y);
  }

  /** Local movement preference, equivalent to holding the existing run key;
   * never produces input direction or changes the original speed rules. */
  public setTouchRun(enabled:boolean):boolean{
    this.touchRun=enabled&&!this.paused&&!this.overlay&&this.phase==='active'&&this.player.alive&&!this.player.knocked&&!this.player.vehicleId;
    return this.touchRun;
  }

  public setTouchLook(dx: number, dy: number): void {
    if(this.paused||this.overlay||!this.player.alive||!Number.isFinite(dx)||!Number.isFinite(dy))return;
    const sens = 0.004 * this.config.sensitivity;
    const beforeYaw=this.player.yaw;
    this.player.yaw -= dx * sens;
    this.observeTrainingTurn(beforeYaw);
    this.player.pitch = Math.max(-0.72, Math.min(0.68, this.player.pitch - dy * sens));
  }

  private observeTrainingTurn(before:number):void{
    if(this.config.mode==='training'&&this.phase==='active'&&!this.paused&&!this.overlay&&this.player.alive){
      const degrees=Math.abs(this.player.yaw-before)*180/Math.PI;if(Number.isFinite(degrees))this.trainingPractice.cameraDegrees+=degrees;
    }
  }
  private observeTrainingJump():void{
    if(this.config.mode==='training'&&this.phase==='active'&&!this.paused&&!this.overlay&&this.player.alive)this.trainingPractice.jumps++;
  }

  public setTouchFire(firing: boolean): void {
    this.touchFire = firing&&!this.paused&&!this.overlay;
  }

  public toggleAim(): void {
    const p=this.player;
    if(this.paused||this.overlay||this.phase!=='active'||!p.alive||p.knocked||p.vehicleId||p.slots[p.activeSlot].category==='melee')return;
    p.isAiming=!p.isAiming;this.emitHud(true);
  }

  // Practice-only convenience: select existing virtual scope equipment in the
  // training sandbox. Ranked/casual games still use normal item acquisition.
  public selectPracticeScope(mode:VirtualScope):boolean{
    const p=this.player;
    if(this.config.mode!=='training'||this.phase!=='active'||this.paused||this.overlay||!p.alive||p.knocked||p.vehicleId||p.slots[p.activeSlot].category==='melee'||!['open','2x','4x'].includes(mode))return false;
    const a=virtualScopeAttachment(mode);
    if(a)p.slotAttachments[p.activeSlot].scope=a;
    else delete p.slotAttachments[p.activeSlot].scope;
    this.emitHud(true);return true;
  }

  public triggerJump(): void {
    const p = this.player;
    if (!p.alive || p.knocked || p.vehicleId) return;

    if (p.dropState === 'in_plane') {
      this.ejectFromPlane(p);
      return;
    }
    if (p.dropState === 'freefall') {
      this.openParachute(p);
      return;
    }

    if (p.isGrounded && !p.isParachuting && p.vaultTimer <= 0) {
      const vaultCheck = canVaultObstacle(p.position.x, p.position.z, p.yaw, this.nearby(p), p.isGrounded && p.position.y<.35);
      if (vaultCheck.canVault) {
        p.vaultTimer = p.vaultDuration;
        p.vaultStart.copy(p.position);
        p.vaultEnd.set(vaultCheck.targetX, vaultCheck.targetY, vaultCheck.targetZ);
        p.isGrounded = false;
        this.observeTrainingJump();
        soundEngine.playFootstep();
        return;
      }
      p.velocity.y = 7.4;
      p.isGrounded = false;
      this.observeTrainingJump();
    }
  }

  public deployParachute(): void {
    if (this.player.dropState === 'freefall') {
      this.openParachute(this.player);
    }
  }

  private ejectFromPlane(c: Combatant): void {
    if (c.dropState !== 'in_plane') return;
    c.dropState = 'freefall';
    c.isParachuting = false;
    c.isGrounded = false;
    c.rig.root.visible = true;
    if (this.planePath) {
      const pp = getPlanePositionAt(this.planePath, this.planeProgress);
      c.position.set(pp.x + (Math.random() - 0.5) * 3, pp.y - 3, pp.z + (Math.random() - 0.5) * 3);
      c.yaw = pp.yaw + (c.isPlayer ? 0 : (Math.random() - 0.5) * 1.4);
    }
    if (c.isPlayer) {
      this.phase = 'freefall';
      this.showBanner('FREE-FALL · PRESS [SPACE] TO OPEN PARACHUTE', 2.4);
      soundEngine.playEquip();
    }
  }

  private openParachute(c: Combatant): void {
    if (c.dropState !== 'freefall') return;
    c.dropState = 'parachuting';
    c.isParachuting = true;
    if (c.parachute) { resetParachuteVisual(c.parachute); c.parachute.visible = true; }
    if (c.isPlayer) {
      this.phase = 'parachuting';
      this.showBanner('PARACHUTE DEPLOYED · STEER TO POI', 2.0);
      soundEngine.playEquip();
    }
  }

  public triggerCrouch(): void {
    this.player.isCrouching = !this.player.isCrouching;
  }

  public triggerReload(): void {
    this.startReload(this.player);
  }

  public triggerGlooWall(): void {
    this.deployGlooWall(this.player);
  }

  public triggerSkill(): void {
    this.activateCharacterSkill(this.player);
  }

  public triggerInteract(): void {
    this.handleInteract();
  }

  public triggerMedkit(): void {
    this.startHealing(this.player, 'medkit');
  }

  public triggerBandage(): void {
    this.startHealing(this.player, 'bandage');
  }

  public collectNearbyLoot(): void {
    const spot = this.findNearbyLootSpot(this.player);
    if (spot) {
      this.pickupLoot(this.player, spot);
      this.emitHud(true);
    }
  }

  public useBackpackItem(itemId: string): void {
    const item = this.backpack.items.find((i) => i.id === itemId);
    if (!item || !this.player.alive || this.player.knocked) return;

    if (item.kind === 'bandage' || item.kind === 'medkit') {
      this.startHealing(this.player, item.kind, item.id);
    } else if (item.kind === 'attachment' && item.attachmentKind) {
      const def = ATTACHMENTS[item.attachmentKind];
      if (!def) return;
      this.player.slotAttachments[this.player.activeSlot][def.slot] = def.id;
      this.backpack = consumeBackpackItem(this.backpack, item.id, 1).next;
      this.showBanner(`EQUIPPED ${def.name.toUpperCase()}`, 1.4);
      soundEngine.playEquip();
      this.emitHud(true);
    } else if (item.kind === 'weapon' && item.weaponId) {
      const wep = WEAPONS.find((w) => w.id === item.weaponId);
      if (!wep) return;
      const targetSlot: 0 | 1 = wep.category === 'pistol' ? 1 : 0;
      const old=this.player.slots[targetSlot];
      this.player.slots[targetSlot]=wep;
      this.player.ammo[targetSlot]=wep.magSize;
      this.player.reserve[targetSlot]=wep.reserveAmmo;
      this.switchWeaponSlot(targetSlot);
      this.backpack=consumeBackpackItem(this.backpack,item.id,1).next;
      this.backpack=addLootToBackpack(this.backpack,{...item,name:old.name,weaponId:old.id}).next;
      soundEngine.playEquip();
      this.emitHud(true);
    }
  }

  private spawnPickup(pos:THREE.Vector3,kind:LootSpot['kind'],label:string,weaponId?:string,attachmentKind?:AttachmentKind) {
    const mesh=createLootMesh(kind,'rare');
    mesh.position.copy(pos);
    this.world.group.add(mesh);
    this.world.lootSpots.push({id:'dropped'+this.popupSeq++,position:pos.clone(),kind,rarity:'rare',label,weaponId,attachmentKind,collected:false,mesh});
  }

  public dropBackpackItem(itemId: string): void {
    const it=this.backpack.items.find(item=>item.id===itemId);
    if(!it || this.player.dropState!=='landed' || this.healChannel || !this.player.alive)return;
    const pos=this.player.position.clone();
    const point=pos.clone().add(new THREE.Vector3(Math.sin(this.player.yaw),0,Math.cos(this.player.yaw)).multiplyScalar(2.35));
    if(intercept(pos,point,this.nearby(this.player))<1)return;
    point.y=this.world.groundHeightAt(point.x,point.z);
    this.spawnPickup(point,it.kind,it.name,it.weaponId,it.attachmentKind);
    const res = consumeBackpackItem(this.backpack, itemId, 1);
    this.backpack = res.next;
    this.syncPlayerSupplyCounts();
    this.emitHud(true);
  }

  private syncPlayerSupplyCounts(): void {
    let med = 0;
    let band = 0;
    for (const it of this.backpack.items) {
      if (it.kind === 'medkit') med += it.count;
      if (it.kind === 'bandage') band += it.count;
    }
    if (this.br) {
      this.player.medkits = med;
      this.player.bandages = band;
    }
  }

  public switchWeaponSlot(slot: 0 | 1 | 2): void {
    if (!this.player.alive || this.player.knocked) return;
    this.player.activeSlot = slot;
    this.player.isAiming=false;
    this.player.reloadTimer = 0;
    attachWeaponToRig(this.player.rig, this.player.slots[slot], this.config.evoLevel);
    soundEngine.playEquip();
  }

  public skipBuyPhase(): void {
    if (this.phase === 'buy') {
      this.phase = 'active';
      this.buyTimer = 0;
      this.showBanner('FIGHT!', 1.4);
    }
  }

  public buyCsItem(kind: 'weapon' | 'vest' | 'gloo' | 'medkit', weaponId?: string): boolean {
    if (this.phase !== 'buy') return false;
    if (kind === 'weapon' && weaponId) {
      const wep = WEAPONS.find((w) => w.id === weaponId);
      if (!wep || this.csMoney < wep.price) return false;
      this.csMoney -= wep.price;
      const targetSlot: 0 | 1 = wep.category === 'pistol' ? 1 : 0;
      this.player.slots[targetSlot] = wep;
      this.player.ammo[targetSlot] = wep.magSize;
      this.player.reserve[targetSlot] = wep.reserveAmmo;
      this.player.activeSlot = targetSlot;
      attachWeaponToRig(this.player.rig, wep, this.config.evoLevel);
      soundEngine.playEquip();
      this.emitHud(true);
      return true;
    }
    if (kind === 'vest' && this.csMoney >= 400) {
      this.csMoney -= 400;
      this.player.vestLevel = 3;
      this.player.helmetLevel = 3;
      this.player.armor = 200;
      soundEngine.playEquip();
      this.emitHud(true);
      return true;
    }
    if (kind === 'gloo' && this.csMoney >= 300) {
      this.csMoney -= 300;
      this.player.glooWalls = Math.min(5, this.player.glooWalls + 2);
      soundEngine.playEquip();
      this.emitHud(true);
      return true;
    }
    if (kind === 'medkit' && this.csMoney >= 200) {
      this.csMoney -= 200;
      this.player.medkits = Math.min(5, this.player.medkits + 2);
      soundEngine.playEquip();
      this.emitHud(true);
      return true;
    }
    return false;
  }

  private getEffectiveWeaponStats(c: Combatant, slot: 0 | 1 | 2) {
    return applyWeaponAttachmentStats(c.slots[slot], c.slotAttachments[slot]);
  }

  private startReload(c: Combatant): void {
    const slot = c.activeSlot;
    const wep = c.slots[slot];
    if (wep.category === 'melee') return;
    const stats = this.getEffectiveWeaponStats(c, slot);
    if (c.reloadTimer > 0 || c.ammo[slot] >= stats.magSize || c.reserve[slot] <= 0) return;
    c.reloadTimer = wep.reloadTime/(c.characterId==='ryder'&&c.skillActiveTimer>0?1.15:1);
    if (c.isPlayer) soundEngine.playReload();
  }

  private startHealing(c: Combatant, kind: 'bandage' | 'medkit', explicitItemId?: string): void {
    if (!c.alive || c.knocked || c.dropState !== 'landed') return;
    if(c.isPlayer && c.hp>=c.maxHp){this.showBanner('Already at full health',1.25);return}
    if(c.isPlayer&&kind==='bandage'&&c.hp>=Math.round(c.maxHp*.75)){this.showBanner('Bandage limit reached · Use a medkit',1.5);return}
    if (kind === 'bandage') {
      if (c.bandages <= 0 || c.hp >= Math.round(c.maxHp * 0.75)) return;
    } else {
      if (c.medkits <= 0 || c.hp >= c.maxHp) return;
    }

    if (!c.isPlayer) {
      // Bots apply healing step directly with cooldown
      if (kind === 'bandage') c.bandages -= 1;
      else c.medkits -= 1;
      c.hp = applyHealingItem(c.hp, c.maxHp, kind).nextHp;
      return;
    }

    if (this.healChannel) return;
    const duration = kind === 'bandage' ? 1.8 : 2.8;
    const found = explicitItemId || this.backpack.items.find((i) => i.kind === kind)?.id;
    this.healChannel = { kind, elapsed: 0, duration, itemId: found };
    soundEngine.playEquip();
    this.emitHud(true);
  }

  private activateCharacterSkill(c: Combatant): void {
    const hero = CHARACTERS.find((h) => h.id === c.characterId);
    if (!c.alive || c.knocked || c.dropState!=='landed' || !hero || hero.skillType === 'Passive' || c.skillCooldown > 0) return;
    c.skillCooldown = hero.cooldownSec;
    c.skillActiveTimer = 6;
    if(hero.id==='kira'){
      c.ep=Math.min(200,c.ep+25);
      c.skillActiveTimer=.48;
    }
    if(hero.id==='titan') {
      c.glooWalls++;
      this.deployGlooWall(c);
    }
    if (c.isPlayer) {
      soundEngine.playEquip();
      this.showBanner(`${hero.skillName.toUpperCase()} ACTIVATED`, 1.8);
    }
  }

  private deployGlooWall(c: Combatant): void {
    if (!c.alive || c.knocked || c.glooWalls <= 0 || c.dropState !== 'landed') return;
    if(c.vehicleId)return;

    const dirX = Math.sin(c.yaw);
    const dirZ = Math.cos(c.yaw);
    const wx = c.position.x + dirX * 2.7;
    const wz = c.position.z + dirZ * 2.7;

    const sideways=Math.abs(dirX)>Math.abs(dirZ);
    const w=sideways?.43:1.86, d=sideways?1.86:.43;
    const y=this.world.groundHeightAt(wx,wz);
    const blocks=this.space.near(wx,wz,2.1);
    const blocked=Math.hypot(wx,wz)>this.world.arenaRadius-2 ||
      blocks.some(o=>o.maxX>wx-w&&o.minX<wx+w&&o.maxZ>wz-d&&o.minZ<wz+d&&o.maxY>y+.1&&(o.minY??0)<y+2.3)||
      intercept(c.position,{x:wx,y,z:wz},this.nearby(c,4))<1 ||
      this.combatants.some(a=>a.alive&&Math.abs(a.position.x-wx)<w+.4&&Math.abs(a.position.z-wz)<d+.4&&Math.abs(a.position.y-y)<2.3);
    if(blocked){if(c.isPlayer)this.showBanner('Clear space needed for cover',1);return}
    c.glooWalls--;
    if(c.isPlayer)this.glooUsedCount++;
    // Cosmetic-only choice for the local player. All existing cover rules remain unchanged.
    const glooParent=buildFluxWallVisual(c.team,c.isPlayer?this.config.barrierSkinId:undefined,this.config.graphicsPreset!=='low'&&!this.isSoftwareGl);
    glooParent.position.set(wx,0,wz);
    glooParent.rotation.y=c.yaw;

    this.glooGroup.add(glooParent);

    const ob: ObstacleBox = {
      id: `gloo_${++this.glooIdCounter}`,
      minX: wx - 1.75,
      maxX: wx + 1.75,
      minZ: wz - 0.85,
      maxZ: wz + 0.85,
      maxY: 2.35,
      destructible: true,
      hp: 320,
      mesh: glooParent,
    };
    // Snap the shield and its collider to the same axis on uneven ground.
    glooParent.rotation.y=Math.round(c.yaw/(Math.PI/2))*Math.PI/2;
    glooParent.position.y=this.world.groundHeightAt(wx,wz);
    Object.assign(ob,{minX:wx-w,maxX:wx+w,minZ:wz-d,maxZ:wz+d,minY:glooParent.position.y,maxY:glooParent.position.y+2.3,hp:c.characterId==='titan'&&c.skillActiveTimer>0?448:320});
    this.world.obstacles.push(ob);
    this.space.insert(ob);
    this.presentationFx?.deploy(glooParent.position,glooParent.rotation.y,c.team);
    if (c.isPlayer) soundEngine.playGlooWall();
  }

  // In-game dismount finds open ground instead of shifting a player into
  // a wall, off the island, or onto the moving vehicle's previous position.
  private dismount(c:Combatant,forced=false):boolean {
    const v=this.world.vehicles.find(w=>w.id===c.vehicleId);
    if(!v){c.vehicleId=null;return true;}
    const distance=v.radius+.85;
    let exit:THREE.Vector3|undefined;
    for(const offset of [Math.PI/2,-Math.PI/2,Math.PI,0,Math.PI*.75,-Math.PI*.75,Math.PI*.25,-Math.PI*.25]){
      const x=v.position.x+Math.sin(v.yaw+offset)*distance,z=v.position.z+Math.cos(v.yaw+offset)*distance;
      const terrain=this.world.groundHeightAt(x,z),near=this.space.near(x,z,distance+1);
      const res=resolveCircleObstacleCollision(x,z,.48,near,this.world.arenaRadius-1.5,terrain+.105);
      if(Math.hypot(res.x-x,res.z-z)>.015)continue;
      if(intercept({x:v.position.x,y:v.position.y+.9,z:v.position.z},{x,y:terrain+.9,z},near,.45)<1)continue;
      if(this.world.vehicles.some(other=>other!==v&&Math.hypot(other.position.x-x,other.position.z-z)<other.radius+.5))continue;
      exit=new THREE.Vector3(x,terrain,z);break;
    }
    if(!exit&&!forced){this.showBanner('NO ROOM TO EXIT',1.4);return false;}
    v.driverId=null;c.vehicleId=null;
    c.position.copy(exit??v.position);c.velocity.set(0,0,0);c.isGrounded=true;
    if(!exit)this.resolveWorldCollision(c);
    return true;
  }

  private handleInteract(): void {
    if(!this.player.alive || this.player.knocked || this.player.dropState!=='landed')return;
    const door=this.byDoor(this.player);
    if(door && !this.player.vehicleId) {
      if(door.opened && Math.abs(this.player.position.z-door.mesh!.position.z)<.65)return;
      door.opened=!door.opened;
      door.mesh!.visible=!door.opened;
      soundEngine.playEquip();
      return;
    }
    // 1. Exit or Enter Vehicle
    if (this.player.vehicleId) {
      this.dismount(this.player);
      return;
    }

    const nearVeh = this.findNearbyVehicle(this.player);
    if (nearVeh) {
      nearVeh.driverId = this.player.id;
      this.player.vehicleId = nearVeh.id;
      this.player.position.copy(nearVeh.position);
      this.player.yaw=nearVeh.yaw;this.player.velocity.set(0,0,0);
      return;
    }

    // 2. Revive Knocked Teammate
    const knockedMate = this.findNearbyKnockedTeammate(this.player);
    if (knockedMate) {
      knockedMate.knocked = false;
      knockedMate.hp = 85;
      knockedMate.knockedTimer = 0;
      this.showBanner(`REVIVED ${knockedMate.name}`, 1.8);
      soundEngine.playEquip();
      return;
    }

    // 3. Collect Nearby Loot
    const loot = this.findNearbyLootSpot(this.player);
    if (loot) {
      this.pickupLoot(this.player, loot);
    }
  }

  private findNearbyVehicle(c: Combatant): VehicleInstance | null {
    for (const v of this.world.vehicles) {
      if (v.health > 0 && !v.driverId && v.position.distanceTo(c.position) < 4.2) return v;
    }
    return null;
  }

  private findNearbyKnockedTeammate(c: Combatant): Combatant | null {
    for (const other of this.combatants) {
      if (other.id !== c.id && this.friends(other,c) && other.alive && other.knocked) {
        if (other.position.distanceTo(c.position) < 3.4) return other;
      }
    }
    return null;
  }

  private findNearbyLootSpot(c: Combatant): LootSpot | null {
    if (c.dropState !== 'landed') return null;
    let best: LootSpot | null = null;
    let bestD = 2.6;
    for (const loot of this.world.lootSpots) {
      if (loot.collected) continue;
      const d = loot.position.distanceTo(c.position);
      if (d < bestD) {
        bestD = d;
        best = loot;
      }
    }
    return best;
  }

  private pickupLoot(c: Combatant, loot: LootSpot): void {
    if(c.isPlayer) {
      const isWeapon=loot.kind==='weapon'||loot.kind==='supply_drop';
      const needsSlot=isWeapon ? c.slots[0].id!=='usp2_tactical' && c.slots[0].id!==loot.weaponId :
        loot.kind==='attachment' && loot.attachmentKind && c.slotAttachments[c.activeSlot][ATTACHMENTS[loot.attachmentKind].slot];
      const heal=loot.kind==='medkit'||loot.kind==='bandage';
      const count=loot.kind==='bandage'&&!loot.id.startsWith('dropped')?3:1;
      const capacity=this.backpack.items.reduce((n,i)=>n+(i.kind===loot.kind ? i.maxStack-i.count:0),0);
      if((needsSlot || (heal && capacity<count)) && this.backpack.items.length>=this.backpack.maxSlots) {
        this.showBanner('Backpack full',1);
        return;
      }
    }
    loot.collected = true;
    loot.mesh.visible = false;
    if (c.isPlayer) soundEngine.playEquip();

    if (loot.kind === 'weapon' || loot.kind === 'supply_drop') {
      const wep = WEAPONS.find((w) => w.id === loot.weaponId) || WEAPONS[0];
      if (c.isPlayer) {
        // Put old primary weapon in backpack if it's not starter USP, or equip immediately
        const prevPrimary = c.slots[0];
        if (prevPrimary.id !== 'usp2_tactical' && prevPrimary.id !== wep.id) {
          this.backpack = addLootToBackpack(this.backpack, {
            id: `wep_${prevPrimary.id}_${Date.now()}`,
            kind: 'weapon',
            name: `${prevPrimary.name} ${prevPrimary.skinName}`,
            rarity: prevPrimary.rarity === 'artifact' ? 'mythic' : prevPrimary.rarity,
            count: 1,
            maxStack: 1,
            weaponId: prevPrimary.id,
          }).next;
        }
        c.slots[0] = wep;
        c.ammo[0] = this.getEffectiveWeaponStats(c, 0).magSize;
        c.reserve[0] = wep.reserveAmmo;
        c.activeSlot = 0;
        attachWeaponToRig(c.rig, wep, this.config.evoLevel);
        this.showBanner(`EQUIPPED ${wep.name} ${wep.skinName.toUpperCase()}`, 1.8);
      } else {
        c.slots[0] = wep;
        c.ammo[0] = wep.magSize;
        c.reserve[0] = wep.reserveAmmo;
        attachWeaponToRig(c.rig, wep, 4);
      }
      return;
    }

    if (loot.kind === 'attachment' && loot.attachmentKind) {
      const def = ATTACHMENTS[loot.attachmentKind];
      if (!def) return;
      if (c.isPlayer) {
        if (!c.slotAttachments[c.activeSlot][def.slot]) {
          c.slotAttachments[c.activeSlot][def.slot] = def.id;
          this.showBanner(`ATTACHED ${def.name.toUpperCase()}`, 1.6);
        } else {
          this.backpack = addLootToBackpack(this.backpack, {
            id: `att_${def.id}_${Date.now()}`,
            kind: 'attachment',
            name: def.name,
            rarity: def.rarity,
            count: 1,
            maxStack: 1,
            attachmentKind: def.id,
          }).next;
          this.showBanner(`STORED ${def.name.toUpperCase()} IN BAG`, 1.4);
        }
      } else {
        c.slotAttachments[0][def.slot] = def.id;
      }
      return;
    }

    if (loot.kind === 'armor') {
      const lv = loot.rarity === 'mythic' ? 4 : loot.rarity === 'epic' ? 3 : 2;
      c.vestLevel = Math.max(c.vestLevel, lv);
      c.helmetLevel = Math.max(c.helmetLevel, lv);
      c.armor = Math.max(c.armor, lv === 4 ? 200 : lv === 3 ? 160 : 120);
      if (c.isPlayer) this.showBanner(`ARMOR LV.${lv} EQUIPPED`, 1.5);
      return;
    }

    if (loot.kind === 'ammo') {
      c.reserve[0] += 60;
      c.reserve[1] += 30;
      if (c.isPlayer) this.showBanner('+60 AMMO COLLECTED', 1.3);
      return;
    }

    if (loot.kind === 'gloo') {
      c.glooWalls = Math.min(8, c.glooWalls + 3);
      if (c.isPlayer) this.showBanner('+3 BARRIER WALLS', 1.3);
      return;
    }

    if (loot.kind === 'bandage') {
      const amount=loot.id.startsWith('dropped')?1:3;
      c.bandages += amount;
      if (c.isPlayer) {
        this.backpack = addLootToBackpack(this.backpack, {
          id: 'bp_bandage',
          kind: 'bandage',
          name: 'Field Bandage',
          rarity: 'common',
          count: amount,
          maxStack: 5,
        }).next;
        this.syncPlayerSupplyCounts();
        this.showBanner('+'+amount+' BANDAGES', 1.3);
      }
      return;
    }

    if (loot.kind === 'medkit') {
      c.medkits += 1;
      if (c.isPlayer) {
        this.backpack = addLootToBackpack(this.backpack, {
          id: 'bp_medkit',
          kind: 'medkit',
          name: 'Combat Medkit',
          rarity: 'rare',
          count: 1,
          maxStack: 3,
        }).next;
        this.syncPlayerSupplyCounts();
        this.showBanner('+1 MEDKIT LOOTED', 1.3);
      }
    }
  }

  // Converge the muzzle ray on the first surface under the crosshair. The
  // subsequent hit test still starts at the player, so cover stops the shot.
  private aimRay(shooter:Combatant, range:number, origin:THREE.Vector3, forward:THREE.Vector3){
    if(!shooter.isPlayer || this.camera.position.distanceToSquared(origin)>32)return;
    const cameraRay=new THREE.Ray(this.camera.position.clone(),this.camera.getWorldDirection(new THREE.Vector3()));
    const point=cameraRay.at(range+4,new THREE.Vector3());
    let closest=intercept(cameraRay.origin,point,this.nearby(shooter,range+5))*(range+4);
    const sphere=new THREE.Sphere(),hit=new THREE.Vector3();
    for(const target of this.combatants){
      if(!target.alive||target.dropState!=='landed'||this.friends(target,shooter))continue;
      for(const head of [true,false]){
        sphere.center.copy(target.position);
        sphere.center.y+=head?(target.isCrouching?1.18:1.56):(target.isCrouching?.68:.95);
        sphere.radius=head?.25:.54;
        if(cameraRay.intersectSphere(sphere,hit))closest=Math.min(closest,cameraRay.origin.distanceTo(hit));
      }
    }
    const vector=cameraRay.at(closest+.02,point).sub(origin).normalize();
    if(vector.dot(forward)>.6)forward.copy(vector);
  }

  private hasAutoFireTarget(shooter: Combatant): boolean {
    if (!shooter.alive || shooter.knocked || shooter.dropState !== 'landed' || shooter.vehicleId) return false;
    const wep = shooter.slots[shooter.activeSlot];
    const originY = shooter.position.y + (shooter.isCrouching ? 1.1 : 1.52);
    const dirX = Math.sin(shooter.yaw) * Math.cos(shooter.pitch);
    const dirY = Math.sin(shooter.pitch);
    const dirZ = Math.cos(shooter.yaw) * Math.cos(shooter.pitch);

    const origin = this.tmpVec.set(shooter.position.x, originY, shooter.position.z);
    const dir = this.tmpVec2.set(dirX, dirY, dirZ).normalize();
    this.aimRay(shooter,wep.range,origin,dir);
    this.raycaster.set(origin, dir);

    for (const target of this.combatants) {
      if (!target.alive || this.friends(target,shooter) || target.dropState !== 'landed') continue;
      const dist = target.position.distanceTo(shooter.position);
      if (dist > wep.range || !this.sight(shooter,target)) continue;
      this.tmpSphere.center.set(target.position.x, target.position.y + 1.08, target.position.z);
      this.tmpSphere.radius = 0.65;
      if (this.raycaster.ray.intersectsSphere(this.tmpSphere)) {
        return true;
      }
    }
    return false;
  }

  private fireWeapon(shooter: Combatant): void {
    if (!shooter.alive || shooter.knocked || shooter.reloadTimer > 0 || shooter.fireCooldown > 0) return;
    if (shooter.dropState !== 'landed') return;
    if (this.phase === 'buy' || this.phase === 'round_end' || this.phase === 'match_end') return;

    if (shooter.isPlayer && this.healChannel) {
      this.healChannel = null; // Shooting cancels heal channel
    }

    const slot = shooter.activeSlot;
    const wep = shooter.slots[slot];
    if (wep.category !== 'melee' && shooter.ammo[slot] <= 0) {
      this.startReload(shooter);
      return;
    }

    const rateMult = shooter.characterId==='phantom' && shooter.skillActiveTimer > 0 ? 1.1 : 1;
    shooter.fireCooldown = 1 / (wep.fireRate * rateMult);
    shooter.fireKick = 1.0;

    if (wep.category !== 'melee') {
      shooter.ammo[slot] -= 1;
      if (shooter.ammo[slot] === 0 && shooter.reserve[slot] > 0) {
        this.startReload(shooter);
      }
    }

    if (shooter.isPlayer) {
      soundEngine.playGunshot(wep.category);
      this.trauma = Math.min(0.65, this.trauma + (wep.category === 'shotgun' || wep.category === 'sniper' ? 0.25 : 0.08));
    }

    const stats = this.getEffectiveWeaponStats(shooter, slot);
    const origin = new THREE.Vector3(
      shooter.position.x,
      shooter.position.y + (shooter.isCrouching ? 1.1 : 1.52),
      shooter.position.z,
    );
    const forward = new THREE.Vector3(
      Math.sin(shooter.yaw) * Math.cos(shooter.pitch),
      Math.sin(shooter.pitch),
      Math.cos(shooter.yaw) * Math.cos(shooter.pitch),
    ).normalize();

    this.aimRay(shooter,wep.range,origin,forward);
    const pellets = wep.category === 'shotgun' ? 5 : 1;
    const spreadMult = shooter.isAiming ? (shooter.characterId==='sora'?.3024:.42) : 1.0;
    if (!shooter.isPlayer) {
      const x=shooter.position.x-this.player.position.x,z=shooter.position.z-this.player.position.z,d=Math.hypot(x,z);
      if(d<95) soundEngine.playGunshot(wep.category,d,(-x*Math.cos(this.player.yaw)+z*Math.sin(this.player.yaw))/Math.max(d,.01),!this.sight(shooter,this.player));
    }
    for (const c of this.combatants) if(!c.isPlayer && !this.friends(c,shooter) && c.position.distanceTo(shooter.position)<48)
      c.lastHeard=shooter.position.clone().add(new THREE.Vector3(Math.random()*7-3.5,0,Math.random()*7-3.5));

    for (let p = 0; p < pellets; p++) {
      const dir = forward.clone();
      dir.x += (Math.random() - 0.5) * stats.spread * spreadMult;
      dir.y += (Math.random() - 0.5) * stats.spread * spreadMult;
      dir.z += (Math.random() - 0.5) * stats.spread * spreadMult;
      dir.normalize();

      this.resolveBulletRay(shooter, wep, origin, dir, pellets);
    }
  }

  private resolveBulletRay(
    shooter: Combatant,
    wep: WeaponDef,
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    pellets: number,
  ): void {
    let bestDist = wep.range;
    const hitPoint = origin.clone().addScaledVector(dir, wep.range);
    let hitCombatant: Combatant | null = null;
    let isHeadshot = false;
    let hitFlux: ObstacleBox | null = null;

    this.raycaster.set(origin, dir);

    if((this.config.mapId==='ember_coast'||this.config.mapId==='suryagarh')) {
      for(let d=1;d<bestDist;d+=1.5) {
        if(this.world.groundHeightAt(origin.x+d*dir.x,origin.z+d*dir.z)>origin.y+d*dir.y) {
          bestDist=d;hitPoint.copy(origin).addScaledVector(dir,d);break;
        }
      }
    }
    for (const ob of this.nearby(shooter,bestDist)) {
      this.tmpBox.min.set(ob.minX, ob.minY??0, ob.minZ);
      this.tmpBox.max.set(ob.maxX, ob.maxY, ob.maxZ);
      const pt = this.raycaster.ray.intersectBox(this.tmpBox, this.tmpVec);
      if (pt) {
        const d = origin.distanceTo(pt);
        if (d < bestDist) {
          bestDist = d;
          hitPoint.copy(pt);
          hitFlux = ob.destructible ? ob : null;
        }
      }
    }

    for (const target of this.combatants) {
      if (!target.alive || this.friends(target,shooter) || target.dropState !== 'landed') continue;

      this.tmpSphere.center.set(target.position.x, target.position.y + (target.isCrouching ? 1.18 : 1.56), target.position.z);
      this.tmpSphere.radius = 0.25;
      const hPt = this.raycaster.ray.intersectSphere(this.tmpSphere, this.tmpVec);
      if (hPt) {
        const d = origin.distanceTo(hPt);
        if (d < bestDist) {
          bestDist = d;
          hitPoint.copy(hPt);
          hitCombatant = target;
          isHeadshot = true;
          hitFlux = null;
          continue;
        }
      }

      this.tmpSphere.center.set(target.position.x, target.position.y + (target.isCrouching ? 0.68 : 0.95), target.position.z);
      this.tmpSphere.radius = 0.54;
      const bPt = this.raycaster.ray.intersectSphere(this.tmpSphere, this.tmpVec2);
      if (bPt) {
        const d = origin.distanceTo(bPt);
        if (d < bestDist) {
          bestDist = d;
          hitPoint.copy(bPt);
          hitCombatant = target;
          isHeadshot = false;
          hitFlux = null;
        }
      }
    }

    const nearPlayer = shooter.isPlayer || origin.distanceTo(this.player.position) < 68;
    if (nearPlayer && wep.category !== 'melee') {
      this.spawnTracer(origin.clone().addScaledVector(dir, 0.7), hitPoint, wep.glowColor);
      this.spawnSparks(hitPoint, hitCombatant ? '#ef4444' : '#fde047', 3);
    }

    if (hitFlux && hitFlux.hp !== undefined) {
      hitFlux.hp -= wep.damage / pellets;
      if (hitFlux.hp <= 0 && hitFlux.mesh) {
        this.glooGroup.remove(hitFlux.mesh);disposeTree(hitFlux.mesh);
        this.world.obstacles = this.world.obstacles.filter((o) => o.id !== hitFlux!.id);
      }
      return;
    }

    if (hitCombatant) {
      const dmgRaw = calculateWeaponDamage(
        wep,
        bestDist,
        isHeadshot,
        hitCombatant.vestLevel,
        hitCombatant.helmetLevel,
        shooter.isPlayer ? this.config.evoLevel : 4,
      );
      const finalDmg = Math.max(4, Math.round(dmgRaw / pellets));
      this.applyDamage(shooter, hitCombatant, finalDmg, isHeadshot, wep.name, hitPoint);
    }
  }

  private applyDamage(
    attacker: Combatant | null,
    victim: Combatant,
    damage: number,
    isHeadshot: boolean,
    weaponName: string,
    hitPos: THREE.Vector3,
  ): void {
    if (!victim.alive) return;

    if (attacker && victim.isPlayer) {
      this.lastHit={angle:Math.atan2(attacker.position.x-victim.position.x,attacker.position.z-victim.position.z),until:this.stepTime+.8};
      this.healChannel=null;
    }
    if (attacker && victim.armor > 0) {
      const absorb = Math.min(victim.armor, Math.round(damage * 0.42));
      victim.armor -= absorb;
      victim.hp -= Math.max(1, damage - absorb);
    } else {
      victim.hp -= damage;
    }

    if (attacker) {
      attacker.damageDealt += damage;
      if (attacker.isPlayer) {
        this.presentationFx?.hit(hitPos);
        soundEngine.playHitmarker(isHeadshot);
        if (isHeadshot) this.hitstopTimer = 0.04;
        this.damagePopups.push({
          id: this.popupSeq++,
          value: damage,
          isHeadshot,
          screenX: 50,
          screenY: 45,
          ttl: 0.75,
          worldPos: hitPos.clone().add(new THREE.Vector3(0, 0.35, 0)),
        });
      }
    }

    if (victim.hp <= 0) {
      if(victim.vehicleId)this.dismount(victim,true);
      const hasAlliesAlive = this.combatants.some((c) => c.id !== victim.id && this.friends(c,victim) && c.alive && !c.knocked);
      if (!victim.knocked && hasAlliesAlive && this.config.mode !== 'lone_wolf' && this.config.mode !== 'training') {
        if(attacker?.characterId==='ryder') {
          attacker.hp=Math.min(attacker.maxHp,attacker.hp+35);
          attacker.skillActiveTimer=6;
        }
        victim.knocked = true;
        victim.hp = 100;
        victim.knockedTimer = 18;
      } else {
        if (this.br && victim.dropState==='landed') this.spawnPickup(victim.position,'weapon',victim.slots[0].name,victim.slots[0].id);
        if (attacker?.isPlayer && isHeadshot) this.headshots++;
        victim.alive = false;
        victim.knocked = false;
        victim.hp = 0;
        victim.rig.root.visible = false;
        if (victim.parachute) victim.parachute.visible = false;
        if (attacker) {
          attacker.kills += 1;
          if (attacker.isPlayer) {
            this.csMoney += 400;
            this.showBanner(isHeadshot ? `HEADSHOT ELIMINATION!` : `ELIMINATED ${victim.name}`, 1.6);
          }
        }
        this.killFeed.unshift({
          id: this.popupSeq++,
          killer: attacker ? attacker.name : 'SAFE ZONE',
          victim: victim.name,
          weaponName,
          isHeadshot,
          killerTeam: attacker ? attacker.team : 'B',
        });
        if (this.killFeed.length > 5) this.killFeed.pop();

        if (this.config.mode === 'training') {
          victim.respawnAt = this.stepTime + 2.5;
          if(victim.isPlayer){
            this.onWindowBlur();
            this.showBanner('TRAINING · RESPAWNING', 2.5);
          }
        }
      }
    }
  }

  private spawnTracer(from: THREE.Vector3, to: THREE.Vector3, colorHex: string): void {
    const dist = from.distanceTo(to);
    if (dist < 0.2 || this.tracers.length > 30) return;
    const mesh = new THREE.Mesh(_sharedTracerGeo, getTracerMat(colorHex));
    mesh.scale.set(1, 1, dist);
    mesh.position.lerpVectors(from, to, 0.5);
    mesh.lookAt(to);
    this.scene.add(mesh);
    this.tracers.push({ mesh, ttl: 0.08 });
  }

  private spawnSparks(pos: THREE.Vector3, colorHex: string, count: number): void {
    if (this.sparks.length > 48) return;
    const mat = getSparkMat(colorHex);
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(_sharedSparkGeo, mat);
      mesh.position.copy(pos);
      this.scene.add(mesh);
      this.sparks.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 6, 1.5 + Math.random() * 4, (Math.random() - 0.5) * 6),
        ttl: 0.25,
      });
    }
  }

  private resetFrameClock(){
    this.lastTime=this.lastSample=performance.now();this.sampleFrames=0;this.accumulator=0;
    this.framePacer.reset();this.qualityState=initialQualityState();
    this.diagnosticsWindow.reset();this.lastDiagnosticsAt=0;this.telemetry='';this.diagnostics=undefined;
  }
  private cancelFrame(){
    this.frameEpoch++;
    if(this.timerHandle!==null){if(this.timerKind==='raf')cancelAnimationFrame(this.timerHandle);else clearTimeout(this.timerHandle);this.timerHandle=null;}
  }
  private scheduleFrame(){
    if(this.disposed||this.preparing)return;
    const epoch=this.frameEpoch,run=()=>{if(epoch===this.frameEpoch)this.loop();};
    if(this.paused||this.visibilitySuspended){this.timerKind='timeout';this.timerHandle=window.setTimeout(run,200);}
    else{this.timerKind='raf';this.timerHandle=requestAnimationFrame(run);}
  }

  private loop = () => {
    if (this.disposed || this.preparing) return;
    this.timerHandle=null;
    if(this.paused||this.visibilitySuspended){this.scheduleFrame();return;}
    const now = performance.now();
    if(!this.framePacer.shouldRender(now,this.config.frameLimit)){this.scheduleFrame();return;}
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.18);
    this.sampleFrames++;
    if(now-this.lastSample>=1000){
      const ms=(now-this.lastSample)/this.sampleFrames;
      const result=adaptRenderQuality(this.qualityState,this.renderer.getPixelRatio(),this.aerialVisuals?this.flightRatio():this.maxRatio,ms,this.config.frameLimit||60,!this.config.resolutionScale && this.config.graphicsPreset!=='ultra' && !this.paused && !this.overlay);
      this.qualityState=result.state;
      if(result.changed) this.renderer.setPixelRatio(result.ratio);
      this.lastSample=now; this.sampleFrames=0;
    }

    if (!this.paused) {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.accumulator+=dt;
        while(this.accumulator>=1/60) {
          this.stepTime+=1/60;
          this.stepSimulation(1/60,this.stepTime);
          this.accumulator-=1/60;
        }
        this.skyTime.value=this.stepTime;
        if(this.config.mapId==='suryagarh')updateOutdoorWeather(this.scene,this.sun,this.config.mapId,this.stepTime);
        if(this.wind)this.wind.value=this.stepTime;
      }
      this.updateAerialVisuals();
      this.updateCamera(dt);
      if(this.stepTime>=this.nextLootDetailUpdate){
        this.nextLootDetailUpdate=this.stepTime+.25;
        updateLootDetail(this.world.lootSpots,this.player.position,this.config.graphicsPreset,this.detailState.hideDetail,this.isSoftwareGl);
      }
      updateVehicleVisuals(this.world.vehicles,this.player.position,this.config.graphicsPreset,this.detailState.hideDetail,this.isSoftwareGl,this.player.vehicleId);
      updateGrassDetail(this.world.group,this.player.position.x,this.player.position.z,this.config.graphicsPreset,this.detailState.hideDetail,this.isSoftwareGl);
      updatePalmDetail(this.world.group,this.player.position.x,this.player.position.z,this.config.graphicsPreset,this.detailState.hideDetail,this.isSoftwareGl);
      updateWoodlandDetail(this.world.group,this.player.position.x,this.player.position.z,this.config.graphicsPreset,this.detailState.hideDetail,this.isSoftwareGl);
      this.tex.water.offset.set(this.stepTime*.017,this.stepTime*.029);
      for(const part of this.world.animatedParts)if(part.kind==='water')animateCoastalWater(part.obj,this.stepTime);
      if(this.config.graphicsPreset!=='low'&&!this.isSoftwareGl)for(const wall of this.glooGroup.children)animateFluxCosmetic(wall,this.stepTime);
      this.presentationFx?.update(dt);
      if (this.sun.castShadow) {
        const {x,z} = this.player.position;
        const cx = Math.round(x/8)*8, cz = Math.round(z/8)*8;
        this.sun.position.set(cx+SUN_OFFSET.x,SUN_OFFSET.y,cz+SUN_OFFSET.z);
        this.sun.target.position.set(cx,0,cz);
      }
    }

    this.renderer.render(this.scene, this.camera);
    // Record only actual submitted-render intervals after the render call, not simulated frames or skipped/capped ticks.
    this.recordRenderDiagnostics(performance.now());

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.09) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }

    if (this.isSoftwareGl) {
      const epoch=this.frameEpoch;this.timerKind='timeout';this.timerHandle=afterDraw(this.renderer,()=>{if(epoch===this.frameEpoch)this.loop();});
    }else this.scheduleFrame();
  };

  private recordRenderDiagnostics(now:number){
    this.diagnosticsWindow.record(now);
    if(now-this.lastDiagnosticsAt<1000)return;
    this.lastDiagnosticsAt=now;
    const frames=this.diagnosticsWindow.sample(this.config.frameLimit??0);
    if(!frames)return;
    const {render,memory}=this.renderer.info,canvas=this.renderer.domElement;
    const heap=(performance as Performance&{memory?:{usedJSHeapSize:number}}).memory?.usedJSHeapSize;
    const adapter=canvas.dataset.gpuAdapter??'WebGL adapter name unavailable';
    const preset=this.config.graphicsPreset;
    this.diagnostics={frames,adapter,softwareHint:softwareRendererHint(adapter),preset,frameLimit:this.config.frameLimit??0,
      pixelRatio:this.renderer.getPixelRatio(),bufferWidth:canvas.width,bufferHeight:canvas.height,drawCalls:render.calls,triangles:render.triangles,
      textures:memory.textures,actors:this.combatants.filter(c=>c.alive).length,
      ...(typeof heap==='number'&&Number.isFinite(heap)?{jsHeapMb:Math.round(heap/1048576)}:{}),
      automaticResolution:!this.config.resolutionScale&&preset!=='ultra'};
    this.telemetry=legacyTelemetry(this.diagnostics);
  }

  public advanceSimulation(frames: number) {
    if(this.renderer)throw  new Error('Use the frame loop for live games');
    for (let i=0;i<frames && !this.matchReported && !this.paused;i++){
      this.stepTime+=1/60;
      this.stepSimulation(1/60,this.stepTime);
      if(i%6===0)this.updateCamera(1/10);
    }
    this.emitHud(true);
    return {scene:this.scene,camera:this.camera,time:this.stepTime};
  }

  private updateNearbyOperatorVisuals(time:number){
    if(!this.renderer||time<this.nextOperatorUpdate)return;
    this.nextOperatorUpdate=time+.5;
    const preset=this.config.graphicsPreset;
    const budget=this.player.dropState!=='landed'||this.isSoftwareGl||preset==='low'?0:preset==='medium'?1:preset==='ultra'?4:3;
    const candidates=budget?this.combatants.filter(c=>!c.isPlayer&&c.alive&&c.dropState==='landed'&&!c.vehicleId&&fieldVariantFor(c.characterId,c.outfitId)):[];
    const selected=new Set(selectNearbyOperators(candidates.map(c=>({id:c.id,distance:c.position.distanceTo(this.player.position),active:this.activeExternalBots.has(c)})),budget));
    for(const c of this.activeExternalBots)if(!selected.has(c.id)){detachFieldOperator(c.rig);this.activeExternalBots.delete(c);}
    for(const c of candidates)if(selected.has(c.id)&&!this.activeExternalBots.has(c)){
      const variant=fieldVariantFor(c.characterId,c.outfitId);if(!variant)continue;
      attachFieldOperator(c.rig,variant);this.activeExternalBots.add(c);
    }
    this.renderer.domElement.dataset.nearbyRealisticOperators=String(this.activeExternalBots.size);
  }

  private stepSimulation(dt: number, time: number): void {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }

    // Update tracers & sparks
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].ttl -= dt;
      if (this.tracers[i].ttl <= 0) {
        this.scene.remove(this.tracers[i].mesh);
        this.tracers.splice(i, 1);
      }
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.ttl -= dt;
      sp.vel.y -= 14 * dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      if (sp.ttl <= 0) {
        this.scene.remove(sp.mesh);
        this.sparks.splice(i, 1);
      }
    }

    // Project floating damage popups
    const w = this.container?.clientWidth || 1280;
    const h = this.container?.clientHeight || 720;
    for (let i = this.damagePopups.length - 1; i >= 0; i--) {
      const p = this.damagePopups[i];
      p.ttl -= dt;
      p.worldPos.y += dt * 0.9;
      const proj = p.worldPos.clone().project(this.camera);
      p.screenX = ((proj.x + 1) * 0.5) * 100;
      p.screenY = ((-proj.y + 1) * 0.5) * 100;
      if (p.ttl <= 0 || w <= 0 || h <= 0) {
        this.damagePopups.splice(i, 1);
      }
    }

    // Step Transport Plane in BR
    if (this.dropPlane && this.planePath && this.planeProgress < 1.15) {
      this.planeProgress += dt / this.planePath.durationSec;
      const pp = getPlanePositionAt(this.planePath, Math.min(1, this.planeProgress));
      this.dropPlane.group.position.set(pp.x, pp.y, pp.z);
      this.dropPlane.group.rotation.y = pp.yaw;
      for (const prop of this.dropPlane.propellers) {
        prop.rotation.z += dt * 28;
      }
      if (this.player.dropState === 'in_plane' && this.planeProgress >= 0.9) {
        this.ejectFromPlane(this.player);
      }
      if (this.planeProgress >= 1.12) {
        this.dropPlane.group.visible = false;
      }
    }

    if (this.phase === 'buy') {
      this.buyTimer -= dt;
      if (this.buyTimer <= 0) {
        this.phase = 'active';
        this.showBanner('ROUND START!', 1.5);
      }
    } else if (this.phase === 'plane' || this.phase === 'freefall' || this.phase === 'parachuting') {
      if (this.player.dropState === 'landed') {
        this.phase = 'active';
        this.showBanner('LANDED · LOOT WEAPONS & GEAR!', 2.2);
      }
    } else if (this.phase === 'active') {
      this.roundTimer = Math.max(0, this.roundTimer - dt);
    } else if (this.phase === 'round_end') {
      this.roundEndTimer -= dt;
      if (this.roundEndTimer <= 0) {
        this.round += 1;
        this.spawnRoundCombatants();
      }
      return;
    } else if (this.phase === 'match_end') {
      return;
    }

    // Step Safe Zone continuously in BR once drop starts
    if (this.br && this.phase !== 'plane') {
      this.safeZone = stepSafeZone(this.safeZone, dt);
      this.safeZoneRingMesh.scale.set(this.safeZone.currentRadius, 1, this.safeZone.currentRadius);
      this.safeZoneRingMesh.position.set(this.safeZone.centerX, 14, this.safeZone.centerZ);
    }

    // Timed Heal Channel for Player
    if (this.healChannel && this.player.alive && !this.player.knocked) {
      this.healChannel.elapsed += dt;
      if (this.healChannel.elapsed >= this.healChannel.duration) {
        const { kind, itemId } = this.healChannel;
        this.healChannel = null;
        if (kind === 'bandage' && this.player.bandages > 0) {
          this.player.bandages -= 1;
          this.player.hp = applyHealingItem(this.player.hp, this.player.maxHp, 'bandage').nextHp;
        } else if (kind === 'medkit' && this.player.medkits > 0) {
          this.player.medkits -= 1;
          this.player.hp = applyHealingItem(this.player.hp, this.player.maxHp, 'medkit').nextHp;
        }
        if (itemId) {
          this.backpack = consumeBackpackItem(this.backpack, itemId, 1).next;
          this.syncPlayerSupplyCounts();
        }
        soundEngine.playEquip();
      }
    } else if (this.healChannel) {
      this.healChannel = null;
    }

    // Respawns use simulation time so pause freezes the countdown.
    for (const c of this.combatants) {
      if (!c.alive && c.respawnAt!==undefined && time>=c.respawnAt) {
        c.respawnAt=undefined;
        c.alive=true; c.hp=c.maxHp; c.armor=120; c.ep=0;
        c.isGrounded=true; c.velocity.set(0,0,0);
        c.position.copy(c.isPlayer?this.world.spawnPointsA[0]:
          this.world.spawnPointsB[Number(c.id.slice(6))%this.world.spawnPointsB.length]);
        c.yaw=c.isPlayer?Math.PI:0; c.pitch=0;
        c.reloadTimer=0; c.fireCooldown=0; c.vaultTimer=0;
        c.ammo=c.slots.map(w=>w.magSize) as typeof c.ammo;
        c.reserve=c.slots.map(w=>w.reserveAmmo) as typeof c.reserve;
        c.rig.root.visible=true;
      }
      if (!c.alive) continue;

      if (c.fireCooldown > 0) c.fireCooldown -= dt;
      if (c.fireKick > 0) c.fireKick = Math.max(0, c.fireKick - dt * 6);
      if (c.skillCooldown > 0) c.skillCooldown = Math.max(0, c.skillCooldown - dt);
      if (c.skillActiveTimer > 0) c.skillActiveTimer = Math.max(0, c.skillActiveTimer - dt);

      if (c.reloadTimer > 0) {
        c.reloadTimer -= dt;
        if (c.reloadTimer <= 0) {
          const s = c.activeSlot;
          const stats = this.getEffectiveWeaponStats(c, s);
          const need = stats.magSize - c.ammo[s];
          const take = Math.min(need, c.reserve[s]);
          c.ammo[s] += take;
          c.reserve[s] -= take;
        }
      }

      if (c.knocked) {
        c.knockedTimer -= dt;
        if (c.knockedTimer <= 0) {
          this.applyDamage(null, c, 999, false, 'Bleedout', c.position);
          continue;
        }
      }

      // Safe zone damage in BR once landed
      if (this.br && c.dropState === 'landed') {
        if (!isInsideSafeZone(c.position.x, c.position.z, this.safeZone)) {
          this.applyDamage(null, c, this.safeZone.damagePerSecond * dt, false, 'Safe Zone', c.position);
        }
      }

      if (c.ep > 0 && c.hp < c.maxHp && !c.knocked) {
        const heal = Math.min(c.ep, 4 * dt, c.maxHp - c.hp);
        c.ep -= heal;
        c.hp += heal;
      }

      if(!c.alive) continue;
      if (c.isPlayer) {
        if(this.config.mode==='training'&&this.phase==='active'&&!this.paused&&!this.overlay){
          const x=c.position.x,z=c.position.z,walking=!c.vehicleId;
          this.stepPlayer(c,dt);
          this.trainingPractice.activeSeconds+=dt;
          if(walking&&!c.vehicleId){const d=Math.hypot(c.position.x-x,c.position.z-z);if(Number.isFinite(d))this.trainingPractice.walkedMeters+=d;}
        }else this.stepPlayer(c, dt);
      } else {
        this.stepAi(c, dt);
      }

      // Sync visual rig
      c.rig.root.position.copy(c.position);
      c.rig.root.rotation.y = c.yaw;
      const distToCam = c.position.distanceTo(this.camera.position);
      const visibleActor = c.alive && c.dropState !== 'in_plane' && !c.vehicleId && distToCam < 110;
      c.rig.root.visible = visibleActor;
      if(c.isPlayer){
        const current=c.rig.torso.getObjectByName('slungPrimary');
        const primary=c.slots[0];
        const sling=visibleActor&&c.dropState==='landed'&&c.activeSlot!==0&&primary.silhouette!=='pistol';
        if(current&&(!sling||current.userData.id!==primary.id)){
          current.removeFromParent();disposeTree(current);
        }
        if(sling&&(!current||current.userData.id!==primary.id)){
          const model=buildWeaponMesh(primary,this.config.evoLevel);
          model.name='slungPrimary';model.userData.id=primary.id;
          model.scale.setScalar(.84);
          model.position.set(-.05,.24,-.246);
          model.rotation.z=1.09;
          c.rig.torso.add(model);
        }
      }

      if (c.parachute) {
        c.parachute.visible = c.dropState === 'parachuting' && distToCam < 125;
        c.parachute.position.copy(c.position);
        c.parachute.rotation.y = c.yaw;

      }

      // Distance LOD for 50-player rig animation performance
      if (visibleActor && (c.isPlayer || distToCam < (this.isSoftwareGl ? 46 : 68))) {
        const horizSpeed = Math.hypot(c.velocity.x, c.velocity.z) / 5.5;
        animateHumanRig(c.rig, {
          time,
          moveSpeed: c.vehicleId ? 0 : horizSpeed,
          isAiming: c.isAiming,
          isCrouching: c.isCrouching,
          isJumping: !c.isGrounded && c.dropState === 'landed' && c.vaultTimer <= 0,
          isKnocked: c.knocked,
          isParachuting: c.dropState === 'parachuting',
          isFreeFalling: c.dropState === 'freefall',
          isVaulting: c.vaultTimer > 0,
          pitch: c.pitch,
          reload: Math.max(0,c.reloadTimer) / c.slots[c.activeSlot].reloadTime,
          heal: c.isPlayer && this.healChannel ? this.healChannel.elapsed / this.healChannel.duration : 0,
          forward: (Math.sin(c.yaw)*c.velocity.x + Math.cos(c.yaw)*c.velocity.z) / Math.max(.01,horizSpeed*5.5),
          strafe: (Math.cos(c.yaw)*c.velocity.x - Math.sin(c.yaw)*c.velocity.z) / Math.max(.01,horizSpeed*5.5),
          fireKick: c.fireKick,
        });
      }
      if(c.parachute?.visible){
        let grips:readonly [THREE.Vector3,THREE.Vector3]|undefined;
        if(c.isPlayer){
          const root=c.rig.root;
          const right=root.worldToLocal(c.rig.rightForearm.localToWorld(new THREE.Vector3(0,-.299,0)));
          const left=root.worldToLocal(c.rig.leftForearm.localToWorld(new THREE.Vector3(0,-.299,0)));
          grips=[right,left];
        }
        animateParachuteVisual(c.parachute,dt,time,(c.velocity.x*Math.cos(c.yaw)-c.velocity.z*Math.sin(c.yaw))/16,grips);
      }
    }

    this.updateNearbyOperatorVisuals(time);

    // Step Vehicles
    for (const v of this.world.vehicles) {
      if(v.health<=0&&v.driverId){const driver=this.combatants.find(c=>c.id===v.driverId);if(driver)this.dismount(driver,true);else v.driverId=null;}
      if (!v.driverId) {
        v.speed *= Math.exp(-5*dt);
      }
      if (Math.abs(v.speed) > 0.1) {
        const speed=v.speed;
        v.position.x += Math.sin(v.yaw) * v.speed * dt;
        v.position.z += Math.cos(v.yaw) * v.speed * dt;
        const result=resolveCircleObstacleCollision(v.position.x,v.position.z,v.radius,this.space.near(v.position.x,v.position.z,5),this.world.arenaRadius,v.position.y);
        if(Math.hypot(result.x-v.position.x,result.z-v.position.z)>.01){
          v.speed*=-.23;
          v.health=Math.max(0,v.health-Math.max(0,Math.abs(speed)-5)*4);
        }
        v.position.set(result.x,this.world.groundHeightAt(result.x,result.z),result.z);
        v.fuel=Math.max(0,(v.fuel??100)-Math.abs(speed)*dt*.022);
        if(!v.health&&v.driverId){const driver=this.combatants.find(c=>c.id===v.driverId);if(driver)this.dismount(driver,true);else v.driverId=null;}
        const slope=(a:number)=>this.world.groundHeightAt(v.position.x+Math.sin(a)*1.5,v.position.z+Math.cos(a)*1.5)
          -this.world.groundHeightAt(v.position.x-Math.sin(a)*1.5,v.position.z-Math.cos(a)*1.5);
        v.group.rotation.order='YXZ';
        v.group.rotation.x=THREE.MathUtils.damp(v.group.rotation.x,-Math.atan2(slope(v.yaw),3),9,dt);
        v.group.rotation.z=THREE.MathUtils.damp(v.group.rotation.z,Math.atan2(slope(v.yaw+Math.PI/2),3),9,dt);
        for (const wh of v.wheels) {
          wh.rotation.x += v.speed * dt * 2.1;
        }
      }
      v.group.position.copy(v.position);
      v.group.rotation.y = v.yaw;
      if(v.driverId===this.player.id&&this.player.vehicleId===v.id){
        this.player.position.copy(v.position);this.player.yaw=v.yaw;
      }
    }

    // Loot Rotation + Auto-Loot basic supplies for player
    if (this.br || this.config.mode === 'training') {
      const pCamDist = 42;
      for (const loot of this.world.lootSpots) {
        if (loot.collected) continue;
        const range=loot.position.distanceTo(this.player.position);
        loot.mesh.visible=range<(loot.kind==='supply_drop'?320:68);
        if (range < pCamDist) {
          loot.mesh.rotation.y += dt * 1.4;
        }
        if (this.player.dropState === 'landed' && range < 2.1 && intercept(this.player.position,loot.position,this.nearby(this.player))===1) {
          if (loot.kind === 'ammo' || loot.kind === 'bandage' || loot.kind === 'medkit' || loot.kind === 'gloo' || loot.kind === 'armor' || this.player.slots[0].id === 'usp2_tactical') {
            this.pickupLoot(this.player, loot);
          }
        }
      }
    }

    this.checkMatchState();
  }

  private stepPlayer(p: Combatant, dt: number): void {
    // Riding Plane
    if (p.dropState === 'in_plane' && this.planePath) {
      const pp = getPlanePositionAt(this.planePath, Math.min(1, this.planeProgress));
      p.position.set(pp.x, pp.y, pp.z);
      p.yaw = pp.yaw;
      return;
    }

    // Vehicle driving
    if (p.vehicleId) {
      const v = this.world.vehicles.find((vh) => vh.id === p.vehicleId);
      if (v) {
        const throttle = clampTouchAxis((this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0) - this.touchMove.y);
        const steer = clampTouchAxis((this.keys.has('KeyA') ? 1 : 0) - (this.keys.has('KeyD') ? 1 : 0) - this.touchMove.x);
        v.speed=(v.fuel??100)>0?Math.max(-10, Math.min(v.maxSpeed, v.speed + throttle * 18 * dt)):v.speed*Math.exp(-2*dt);
        if(Math.abs(throttle)<.01) v.speed*=Math.exp(-1.22*dt);
        if (Math.abs(v.speed) > 0.5) {
          v.yaw += steer * 2.1 * dt * Math.sign(v.speed);
        }
        p.position.copy(v.position);
        p.yaw = v.yaw;
        return;
      }
    }

    // Free-Fall & Parachute Descent
    if (p.dropState === 'freefall' || p.dropState === 'parachuting') {
      const fwdX = Math.sin(p.yaw);
      const fwdZ = Math.cos(p.yaw);
      const moveZ = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0) - this.touchMove.y;
      const moveX = (this.keys.has('KeyA') ? 1 : 0) - (this.keys.has('KeyD') ? 1 : 0) - this.touchMove.x;

      const isChute = p.dropState === 'parachuting';
      const horizSpeed = isChute ? 16 : 24;
      const fallSpeed = isChute ? 13.5 : 22.5;

      const vx = (fwdX * (isChute ? Math.max(0.35, moveZ) : moveZ) + Math.cos(p.yaw) * moveX) * horizSpeed;
      const vz = (fwdZ * (isChute ? Math.max(0.35, moveZ) : moveZ) - Math.sin(p.yaw) * moveX) * horizSpeed;
      p.velocity.set(vx, -fallSpeed, vz);
      p.position.x += vx * dt;
      p.position.z += vz * dt;
      p.position.y -= fallSpeed * dt;

      const lim = this.world.arenaRadius - 3;
      p.position.x = Math.max(-lim, Math.min(lim, p.position.x));
      p.position.z = Math.max(-lim, Math.min(lim, p.position.z));

      const landing=this.landing(p,p.position.y+1);
      if (!isChute && p.position.y <= landing+18) {
        this.openParachute(p);
      } else if (p.position.y <= landing) {
        p.position.y = landing;
        p.velocity.set(0, 0, 0);
        p.dropState = 'landed';
        p.isParachuting = false;
        p.isGrounded = true;
      }
      return;
    }

    // Active Vaulting Trajectory
    if (p.vaultTimer > 0) {
      p.vaultTimer = Math.max(0, p.vaultTimer - dt);
      const t = 1 - p.vaultTimer / p.vaultDuration;
      p.position.lerpVectors(p.vaultStart, p.vaultEnd, t);
      p.position.y += Math.sin(t * Math.PI) * 1.15;
      if (p.vaultTimer <= 0) {
        p.position.y = p.vaultEnd.y;
        p.isGrounded = true;
      }
      return;
    }

    // Standard Ground Locomotion
    let inFwd = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0);
    let inSide = (this.keys.has('KeyA') ? 1 : 0) - (this.keys.has('KeyD') ? 1 : 0);
    if (Math.abs(this.touchMove.x) > 0.05 || Math.abs(this.touchMove.y) > 0.05) {
      inSide = -this.touchMove.x;
      inFwd = -this.touchMove.y;
    }

    const len = Math.hypot(inFwd, inSide);
    if (len > 1) {
      inFwd /= len;
      inSide /= len;
    }

    const sprinting =
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchRun || this.touchMove.y<-.93) && !p.isAiming && !p.isCrouching && inFwd > 0.2;
    const baseSpeed = p.knocked ? 1.8 : p.isCrouching ? 3.2 : sprinting ? 7.8 : 5.6;
    const skillMult = p.skillActiveTimer > 0 ? p.characterId==='kira'?2.8:p.characterId==='phantom'?1.22:1 : 1;
    const wepMult = p.slots[p.activeSlot].moveSpeedMult;
    const speed = this.phase === 'buy' ? 0 : baseSpeed * skillMult * wepMult;

    const sinY = Math.sin(p.yaw);
    const cosY = Math.cos(p.yaw);
    const vx = (sinY * inFwd + cosY * inSide) * speed;
    const vz = (cosY * inFwd - sinY * inSide) * speed;

    p.velocity.x = THREE.MathUtils.damp(p.velocity.x,vx,23,dt);
    p.velocity.z = THREE.MathUtils.damp(p.velocity.z,vz,23,dt);
    p.position.x += p.velocity.x * dt;
    p.position.z += p.velocity.z * dt;
    if(len>.1 && p.isGrounded && (p.lastFoot??0)<this.stepTime && this.phase==='active') {
      soundEngine.playFootstep();
      p.lastFoot=this.stepTime+(sprinting?.26:.38);
    }

    if (!p.isGrounded) {
      p.velocity.y -= 20 * dt;
      p.position.y += p.velocity.y * dt;
      const h=this.landing(p,p.position.y+.12);
      if (p.position.y <= h && p.velocity.y<0) {
        p.position.y = h;
        p.velocity.y = 0;
        p.isGrounded = true;
      }
    }

    this.resolveWorldCollision(p);

    // Manual or Auto-Fire
    const manualFiring = this.keys.has('MouseLeft') || this.touchFire;
    if (manualFiring || (this.autoFire && this.hasAutoFireTarget(p))) {
      this.fireWeapon(p);
    }
  }

  private stepAi(c: Combatant, dt: number): void {
    // AI Plane Drop & Parachuting
    if (c.dropState === 'in_plane') {
      if (this.planeProgress >= c.aiJumpProgress) {
        this.ejectFromPlane(c);
      } else if (this.planePath) {
        const pp = getPlanePositionAt(this.planePath, Math.min(1, this.planeProgress));
        c.position.set(pp.x, pp.y, pp.z);
      }
      return;
    }

    if (c.dropState === 'freefall' || c.dropState === 'parachuting') {
      const isChute = c.dropState === 'parachuting';
      const fallSpeed = isChute ? 12.5 : 21;
      const glideSpeed = isChute ? 10.5 : 15;
      c.position.x += Math.sin(c.yaw) * glideSpeed * dt;
      c.position.z += Math.cos(c.yaw) * glideSpeed * dt;
      c.position.y -= fallSpeed * dt;

      const lim = this.world.arenaRadius - 4;
      c.position.x = Math.max(-lim, Math.min(lim, c.position.x));
      c.position.z = Math.max(-lim, Math.min(lim, c.position.z));

      const landing=this.landing(c,c.position.y+1);
      if (!isChute && c.position.y <= landing+20) {
        this.openParachute(c);
      } else if (c.position.y <= landing) {
        c.position.y = landing;
        c.dropState = 'landed';
        c.isParachuting = false;
        c.isGrounded = true;
      }
      return;
    }

    if (this.phase === 'buy') {
      c.velocity.set(0, 0, 0);
      return;
    }

    const time=this.stepTime;
    const difficulty=this.config.difficulty??1;
    if(c.knocked){c.velocity.set(0,0,0);return;}
    if(c.healing) {
      c.healing-=dt;
      if (c.healing>0) return;
      this.startHealing(c,'medkit');
      c.healing=0;
    }
    c.aiThinkTimer-=dt;
    if(c.aiThinkTimer<=0) {
      c.aiThinkTimer=.25+Math.random()*.23;
      const visibleRadius=45+difficulty*12;
      let dist=visibleRadius;
      let foe: Combatant|undefined;
      let mate: Combatant|undefined;
      for(const b of this.combatants) {
        if(!b.alive || b.dropState!=='landed' || b===c)continue;
        const d=c.position.distanceTo(b.position);
        if(this.friends(c,b)){
          if(b.knocked && d<25 && this.sight(c,b))mate=b;
          continue;
        }
        if(d>=dist)continue;
        const angle=Math.atan2(b.position.x-c.position.x,b.position.z-c.position.z);
        if (d>11 && Math.cos(angle-c.yaw)<-.24 && (b.fireCooldown<=0 && !c.lastHeard))continue;
        if(this.sight(c,b)){foe=b;dist=d;}
      }
      if(foe!==c.target)c.reaction=time+.68-difficulty*.15+Math.random()*.28;
      c.target=foe;
      const outside=this.br && !isInsideSafeZone(c.position.x,c.position.z,this.safeZone);
      const loot=this.br ? this.findNearbyLootSpot(c) : null;
      if(loot && !foe)this.pickupLoot(c,loot);
      if(c.hp<85 && c.medkits && !foe && !outside) {
        c.healing=2.8;c.velocity.set(0,0,0);return;
      }
      const goal=c.aiTargetPos;
      if (outside) {
        goal.set(this.safeZone.endCenterX,0,this.safeZone.endCenterZ);
      } else if(mate && (!foe || dist>18)) {
        if (c.position.distanceTo(mate.position)<2.6){
          mate.knocked=false;mate.hp=85;mate.knockedTimer=0;
        }
        goal.copy(mate.position);
      } else if(foe) {
        const desired=c.policy==='sniper'?27:c.policy==='rusher'?7:c.policy==='cover'?17:12;
        const a=Math.atan2(foe.position.x-c.position.x,foe.position.z-c.position.z);
        const flank=c.policy==='flanker'?Math.sin(time*.82)*7:0;
        goal.copy(foe.position);
        goal.x+=Math.cos(a)*flank-Math.sin(a)*desired;
        goal.z-=Math.sin(a)*flank+Math.cos(a)*desired;
        if(c.hp<100||c.policy==='cover'){
          let nearest=10;
          for(const ob of this.nearby(c,9)){
            if(ob.maxY<c.position.y+1.25||(ob.minY??0)>c.position.y+.4)continue;
            const x=(ob.minX+ob.maxX)/2,z=(ob.minZ+ob.maxZ)/2;
            const reach=Math.hypot(x-c.position.x,z-c.position.z);
            if(reach>=nearest)continue;
            const dx=x-foe.position.x,dz=z-foe.position.z;
            const side=Math.abs(dx)>Math.abs(dz);
            const tx=x+(side?Math.sign(dx)*((ob.maxX-ob.minX)/2+.85):0);
            const tz=z+(!side?Math.sign(dz)*((ob.maxZ-ob.minZ)/2+.85):0);
            if(Math.hypot(tx-c.position.x,tz-c.position.z)>11)continue;
            nearest=reach;goal.set(tx,c.position.y,tz);
          }
        }
        if(c.policy==='cover' && c.hp<85 && c.glooWalls && Math.random()<.3)this.deployGlooWall(c);
      } else if(c.lastHeard) {
        goal.copy(c.lastHeard);
        if(goal.distanceTo(c.position)<4)c.lastHeard=undefined;
      } else if(c.team==='A' && this.player.alive && c.position.distanceTo(this.player.position)>17) {
        goal.copy(this.player.position);
      } else {
        const a=Number(c.id.split('_')[1])*2.4+time*.035;
        const r=this.br?this.safeZone.targetRadius*.51:8;
        goal.set((this.br?this.safeZone.endCenterX:0)+Math.cos(a)*r,0,(this.br?this.safeZone.endCenterZ:0)+Math.sin(a)*r);
      }
      const path=route(c.position,goal,this.nearby(c,12));
      goal.set(path.x,c.position.y,path.z);
    }
    const enemy=c.target?.alive?c.target:undefined;
    const dx=c.aiTargetPos.x-c.position.x,dz=c.aiTargetPos.z-c.position.z;
    const distance=Math.hypot(dx,dz);
    const speed=distance<.42?0:(this.br?6.3:4.2)/distance;
    c.velocity.x=dx*speed;c.velocity.z=dz*speed;
    c.position.x+=c.velocity.x*dt;c.position.z+=c.velocity.z*dt;
    this.resolveWorldCollision(c);
    const aim=enemy?.position ?? c.aiTargetPos;
    const angle=Math.atan2(aim.x-c.position.x,aim.z-c.position.z);
    const diff=angle-c.yaw;
    c.yaw+=THREE.MathUtils.clamp(Math.atan2(Math.sin(diff),Math.cos(diff)),-dt*4.3,dt*4.3);
    c.isAiming=!!enemy && time>(c.reaction??0) && Math.cos(diff)>.998;
    if(enemy && c.isAiming && c.fireCooldown<=0 && this.sight(c,enemy)){
      const d=enemy.position.distanceTo(c.position);
      if(d>c.slots[c.activeSlot].range || (this.config.mode==='training'&&d>18))return;
      const error=(.19-difficulty*.035)*Math.min(1,d*.09+.3);
      const original=c.yaw;
      c.yaw+=(Math.random()-.5)*error;
      c.pitch=Math.atan2(enemy.position.y-c.position.y-(enemy.isCrouching?.75:.32),d)+(Math.random()-.5)*error*.58;
      this.fireWeapon(c);
      c.yaw=original;
    }
  }

  private resolveWorldCollision(c: Combatant): void {
    const res = resolveCircleObstacleCollision(
      c.position.x,
      c.position.z,
      0.48,
      this.nearby(c),
      this.world.arenaRadius - 1.5,
      c.position.y+.105,
    );
    c.position.x = res.x;
    c.position.z = res.z;
    const floor = this.landing(c,c.position.y);
    if(c.isGrounded && c.position.y-floor>.31) c.isGrounded=false;
    if(!c.isPlayer && !c.isGrounded) {
      c.velocity.y-=20/60;
      c.position.y+=c.velocity.y/60;
      if(c.position.y<=floor) {c.isGrounded=true;c.velocity.y=0;}
    }
    if(c.isGrounded)c.position.y=floor;
  }

  private checkMatchState(): void {
    if (this.config.mode === 'training') return;

    const aliveA = this.combatants.filter((c) => c.team === 'A' && c.alive).length;
    const aliveB = this.combatants.filter((c) => c.team === 'B' && c.alive).length;

    if (this.br) {
      const best=this.combatants.filter(c=>c.alive && !c.knocked).sort((a,b)=>b.hp-a.hp || b.kills-a.kills)[0];
      if (!this.player.alive || aliveB === 0 || this.roundTimer<=0) {
        const won = this.player.alive && (aliveB === 0 || best?.team==='A');
        this.finishMatch(won ? 'A' : 'B');
      }
      return;
    }

    const targetRounds = this.config.mode === 'lone_wolf' ? 5 : 4;
    const vitality=(t:TeamSide)=>this.combatants.reduce((n,c)=>n+(c.team===t && c.alive && !c.knocked?c.hp:0),0);
    const a=vitality('A'), b=vitality('B');
    const timeout=this.roundTimer<=0;
    const out = evaluateRoundOutcome(a && (!timeout || a>b) ? aliveA:0,b && (!timeout || b>=a)?aliveB:0, this.scoreA, this.scoreB, targetRounds);

    if (out.roundEnded && out.roundWinner) {
      this.scoreA = out.nextScoreA;
      this.scoreB = out.nextScoreB;
      this.csMoney += out.cashRewardA;

      if (out.matchWinner) {
        this.finishMatch(out.matchWinner);
      } else {
        this.phase = 'round_end';
        this.roundEndTimer = 2.6;
        this.showBanner(out.roundWinner === 'A' ? 'ROUND VICTORY!' : 'ROUND DEFEAT', 2.5);
      }
    }
  }

  private finishMatch(winner: TeamSide): void {
    if (this.matchReported) return;
    this.matchReported = true;
    if(typeof document!=='undefined' && document.pointerLockElement) document.exitPointerLock();
    this.phase = 'match_end';
    this.winnerTeam = winner;
    const won = winner === 'A';
    this.showBanner(won ? 'VICTORY!' : 'BETTER LUCK NEXT TIME', 6.0);
    this.emitHud(true);
    this.config.onMatchFinished({
      won,
      kills: this.player.kills,
      headshots:this.headshots,
      damage: this.player.damageDealt,
      mode: this.config.mode,
      mapId: this.config.mapId,
    });
  }

  private updateCamera(dt: number): void {
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    const shake = this.trauma * this.trauma * .22*(this.config.shake??1);
    const sx = (Math.random() - 0.5) * shake;
    const sy = (Math.random() - 0.5) * shake;

    const p = this.player;
    if(p.dropState!=='landed'){
      const plane=p.dropState==='in_plane'&&this.dropPlane?this.dropPlane.group:null;
      const anchor=plane?.position??p.position,yaw=plane?.rotation.y??p.yaw;
      const frame=this.dropCamera.step(p.dropState,anchor,yaw,p.pitch,this.camera.aspect,dt);
      this.camera.fov+= (frame.fov-this.camera.fov)*Math.min(1,dt*12);
      this.camera.updateProjectionMatrix();
      if(!plane&&p.position.y-this.world.groundHeightAt(p.position.x,p.position.z)<9){
        const center=p.position.clone();center.y+=1.4;
        const fraction=intercept(center,frame.position,this.nearby(p,20),.19);
        frame.position.lerp(center,1-Math.max(0,fraction-.015));
      }
      frame.position.y=Math.max(this.world.groundHeightAt(frame.position.x,frame.position.z)+.26,frame.position.y);
      this.camera.position.copy(frame.position);
      this.camera.lookAt(frame.target);
      return;
    }
    this.dropCamera.reset();
    const activeStats=this.getEffectiveWeaponStats(p,p.activeSlot);
    const scoped=p.isAiming&&!p.vehicleId&&p.alive&&!p.knocked&&virtualScope(p.slots[p.activeSlot].category,p.slotAttachments[p.activeSlot].scope)!=='open';
    const targetFov=p.isAiming?activeStats.adsFov:p.vehicleId?68:(this.config.fieldOfView??64);
    this.camera.fov+=(targetFov-this.camera.fov)*Math.min(1,dt*10);
    this.camera.updateProjectionMatrix();
    // Magnified mode is an original first-person game camera presentation.
    // It does not modify shot handling, collisions, or physical simulation.
    if(scoped){
      const y=p.position.y+(p.isCrouching?1.1:1.52);
      this.camera.position.set(p.position.x,Math.max(y,this.world.groundHeightAt(p.position.x,p.position.z)+.26),p.position.z);
      this.camera.lookAt(p.position.x+Math.sin(p.yaw)*24,this.camera.position.y+Math.tan(p.pitch)*24,p.position.z+Math.cos(p.yaw)*24);
      p.rig.root.visible=false;return;
    }
    const dist=p.vehicleId?6.8:p.isAiming?2.15:3.5;
    const camHeight = p.vehicleId ? 2.6 : p.isCrouching ? 1.35 : 1.78;
    const shoulder = p.vehicleId ? 0 : this.shoulder*(p.isAiming ? .8 : 1.02);

    const lookTarget = new THREE.Vector3(
      p.position.x - Math.cos(p.yaw) * shoulder * 0.6,
      p.position.y + camHeight - 0.2,
      p.position.z + Math.sin(p.yaw) * shoulder * 0.6,
    );

    const desiredPos = new THREE.Vector3(
      lookTarget.x - Math.sin(p.yaw) * dist,
      lookTarget.y + 0.55 - Math.sin(p.pitch) * dist * 0.65,
      lookTarget.z - Math.cos(p.yaw) * dist,
    );

    {
      const anchor=p.position.clone();
      anchor.y+=camHeight-.2;
      const near=this.nearby(p,10);
      const fraction=intercept(anchor,desiredPos,near,.19);
      desiredPos.lerp(anchor,1-Math.max(0,fraction-.015));
      if(!p.vehicleId && desiredPos.distanceTo(anchor)<.64)p.rig.root.visible=false;
    }
    desiredPos.y=Math.max(this.world.groundHeightAt(desiredPos.x,desiredPos.z)+.26,desiredPos.y);
    this.camera.position.set(desiredPos.x+sx,desiredPos.y+sy,desiredPos.z);
    const aimAhead = new THREE.Vector3(
      p.position.x + Math.sin(p.yaw)*24,
      p.position.y + (p.isCrouching?1.1:1.52) + Math.tan(p.pitch)*24,
      p.position.z + Math.cos(p.yaw)*24,
    );
    this.camera.lookAt(aimAhead);
  }

  private emitHud(force: boolean): void {
    if (this.disposed && !force) return;
    const p = this.player;
    const hero = CHARACTERS.find((h) => h.id === p.characterId) || CHARACTERS[0];
    const nearVeh = this.findNearbyVehicle(p);
    const activeVeh = p.vehicleId ? this.world.vehicles.find((v) => v.id === p.vehicleId) : null;
    const nearRev = this.findNearbyKnockedTeammate(p);
    const nearLoot = this.findNearbyLootSpot(p);
    const door=this.byDoor(p);

    const snap: CombatHudSnapshot = {
      mode: this.config.mode,
      mapId: this.config.mapId,
      brSquadMode: this.config.brSquadMode ?? 'solo',
      phase: this.phase,
      round: this.round,
      scoreA: this.scoreA,
      scoreB: this.scoreB,
      roundTimer: Math.ceil(this.roundTimer),
      phaseRemaining: this.phase==='buy'?Math.max(0,Math.ceil(this.buyTimer)):this.phase==='round_end'?Math.max(0,Math.ceil(this.roundEndTimer)):undefined,
      trainingPractice:this.config.mode==='training'?{...this.trainingPractice}:undefined,
      aliveCount: this.combatants.filter((c) => c.alive).length,
      totalCount: this.combatants.length,
      hp: Math.round(p.hp),
      maxHp: p.maxHp,
      ep: Math.round(p.ep),
      armor: Math.round(p.armor),
      maxArmor: p.maxArmor,
      vestLevel: p.vestLevel,
      helmetLevel: p.helmetLevel,
      glooWalls: p.glooWalls,
      medkits: p.medkits,
      bandages: p.bandages,
      csMoney: this.csMoney,
      kills: p.kills,
      damageDealt: Math.round(p.damageDealt),
      activeSlot: p.activeSlot,
      slots: p.slots.map((s, idx) => ({
        id: s.id,
        name: s.name,
        skinName: s.skinName,
        mag: p.ammo[idx],
        maxMag: this.getEffectiveWeaponStats(p, idx as 0 | 1 | 2).magSize,
        reserve: p.reserve[idx],
        category: s.category,
        attachments: { ...p.slotAttachments[idx] },
      })),
      backpack: {
        maxSlots: this.backpack.maxSlots,
        items: this.backpack.items.map((it) => ({ ...it })),
      },
      nearbyLoot: nearLoot ? { id: nearLoot.id, label: nearLoot.label, rarity: nearLoot.rarity } : null,
      healChannel: this.healChannel
        ? { kind: this.healChannel.kind, progress: Math.min(1, this.healChannel.elapsed / this.healChannel.duration) }
        : null,
      altitude: Math.max(0,Math.round(p.position.y-this.world.groundHeightAt(p.position.x,p.position.z))),
      descentSpeed:p.dropState==='freefall'||p.dropState==='parachuting'?Math.max(0,Math.round(-p.velocity.y*10)/10):0,
      planePath: this.planePath,
      planeProgress: this.planeProgress,
      autoFire: this.autoFire,
      isReloading: p.reloadTimer > 0,
      isAiming: p.isAiming,
      isKnocked: p.knocked,
      inVehicle: Boolean(p.vehicleId),
      vehicleSpeed: activeVeh ? Math.abs(Math.round(activeVeh.speed * 3.6)) : 0,
      vehicleHealth: activeVeh ? Math.round(activeVeh.health) : 0,
      door:door ? (door.opened?'Close door':'Open door') : undefined,
      reloadProgress: p.reloadTimer>0?1-p.reloadTimer/p.slots[p.activeSlot].reloadTime:0,
      damageBearing: this.lastHit && this.lastHit.until>this.stepTime ? p.yaw-this.lastHit.angle : undefined,
      telemetry:this.telemetry,diagnostics:this.diagnostics,
      fuel:Math.ceil(activeVeh?.fuel??100),
      nearbyVehicle: Boolean(nearVeh),
      nearbyReviveName: nearRev ? nearRev.name : null,
      skillName: hero.skillName,
      skillCooldown: Math.ceil(p.skillCooldown),
      skillActive: p.skillActiveTimer > 0,
      safeZone: this.safeZone,
      playerPos: { x: p.position.x, z: p.position.z, yaw: p.yaw },
      teammates: this.combatants
        .filter((c) => c.team === 'A' && !c.isPlayer)
        .map((c) => ({
          id: c.id,
          name: c.name,
          hp: Math.round(c.hp),
          maxHp: c.maxHp,
          knocked: c.knocked,
          alive: c.alive,
          x: c.position.x,
          z: c.position.z,
        })),
      enemiesMinimap: this.combatants
        .filter(c=>!this.br && c.team==='B' && c.alive && c.dropState==='landed' && this.sight(p,c))
        .map((c) => ({ x: c.position.x, z: c.position.z })),
      damagePopups: this.damagePopups.map((d) => ({
        id: d.id,
        value: d.value,
        isHeadshot: d.isHeadshot,
        screenX: d.screenX,
        screenY: d.screenY,
        ttl: d.ttl,
      })),
      killFeed: [...this.killFeed],
      bannerText: this.bannerText,
      winnerTeam: this.winnerTeam,
    };
    this.config.onHudUpdate(snap);
  }

  public getStatsSummary() {
    return { glooUsed: this.glooUsedCount, kills: this.player.kills, damage: Math.round(this.player.damageDealt), survivalSec:Math.round(this.stepTime) };
  }

  public dispose(): void {
    if(this.recording?.state==='recording')this.recording.stop();
    this.disposed = true;
    this.presentationFx?.dispose();this.presentationFx=null;
    disposeWoodlandDetail(this.world.group);
    disposeVehicleVisuals(this.world.vehicles);
    for(const c of this.combatants)detachFieldOperator(c.rig);this.activeExternalBots.clear();
    if(!this.renderer){disposeTree(this.scene);this.tex.dispose();return;}
    this.cancelFrame();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('resize', this.onResize);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    disposeTree(this.scene);
    this.tex.dispose();
    this.outdoor.dispose();
    releaseConfiguredRenderer(this.renderer);
  }
}
