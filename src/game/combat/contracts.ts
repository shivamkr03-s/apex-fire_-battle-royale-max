/** UI-facing match data contract; type-only imports keep rendering code
 * outside menu/HUD consumers and preserve the existing callback shape. */
import type {GameModeId,MapId,GraphicsPreset,FriendEntry} from '../catalog/types';
import type {BrSquadMode} from '../types';
import type {TrainingPracticeData} from '../trainingPractice';
import type {RenderDiagnostics} from '../rendering/frameDiagnostics';
import type {BarrierSkinId} from '../barrierCollection';
import type {BackpackState,EquippedAttachments,LootRarity,PlanePath,SafeZoneState} from '../rules/types';

export type TeamSide = 'A' | 'B';
export type AiPolicy = 'rusher' | 'flanker' | 'cover' | 'sniper';
export type DropState = 'in_plane' | 'freefall' | 'parachuting' | 'landed';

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
  allies?: FriendEntry[];
  difficulty?: number;
  fieldOfView?: number;
  shake?: number;
  bindings?: Record<string,string>;
  frameLimit?: number;
  resolutionScale?:number;
  onHudUpdate: (snap: CombatHudSnapshot) => void;
  onMatchFinished: (result: { won: boolean; kills: number; headshots:number; damage: number; mode: GameModeId; mapId: MapId }) => void;
}

