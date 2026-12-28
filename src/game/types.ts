import type { ControlScheme, GameModeId, GraphicsPreset, MapId } from './catalog';
import type {BarrierSkinId} from './barrierCollection';

export interface MissionItem {
  id: string;
  title: string;
  progress: number;
  target: number;
  rewardGold: number;
  rewardXp: number;
  claimed: boolean;
}

export interface MatchRecord {
  id: string;
  mode: string;
  map: string;
  won: boolean;
  kills: number;
  damage: number;
  headshots: number;
  timestamp: string;
  survivalSec?: number;
  // Recorded only on new completed local matches. Older records retain
  // their original data and make no claim about historical rewards/RP.
  xpGained?: number;
  goldGained?: number;
  rankPointsBefore?: number;
  rankPointsAfter?: number;
}

export interface CustomRoom {
  id: string;
  name: string;
  host: string;
  mode: GameModeId;
  map: MapId;
  players: number;
  maxPlayers: number;
  rounds: number;
  infiniteAmmo: boolean;
  hp: number;
}

export interface PlayerProfileState {
  daily?: string;
  dailyMissionsDate?: string;
  dailyMissions?: MissionItem[];
  uid: string;
  name: string;
  guild: string;
  language: string;
  level: number;
  xp: number;
  xpToNext: number;
  likes: number;
  primeLevel: number;
  veteranYears: number;
  gold: number;
  diamonds: number;
  weeklyDaysLeft: number;
  monthlyDaysLeft: number;
  weeklyUntil?: number;
  monthlyUntil?: number;
  brRankPoints: number;
  csRankPoints: number;
  equippedCharacterId: string;
  equippedOutfitId: string;
  equippedWeaponId: string;
  equippedPetId: string;
  equippedBarrierSkinId?:BarrierSkinId;
  equippedEmotes: string[];
  showcaseOutfits: string[];
  evoLevels: Record<string, number>;
  stats: {
    matches: number;
    wins: number;
    kills: number;
    headshots: number;
    totalDamage: number;
  };
  missions: MissionItem[];
  matchHistory: MatchRecord[];
}

export type BrSquadMode = 'solo' | 'duo' | 'squad';

export interface HudControlPos {
  dx: number;
  dy: number;
  scale: number;
  opacity?: number;
}

export type HudControlKey = 'joystick' | 'fire' | 'scope' | 'jump' | 'crouch' | 'reload' | 'bag' | 'barrier' | 'medkit' | 'bandage' | 'skill' | 'map' | 'run' | 'slots' | 'vitals';

export type HudLayoutConfig = Record<HudControlKey, HudControlPos>;
export type HudLayoutSlots = [HudLayoutConfig|null,HudLayoutConfig|null,HudLayoutConfig|null];

export interface SettingsState {
  graphicsPreset: GraphicsPreset;
  controlScheme: ControlScheme;
  sensitivity: number;
  joystickMode?:'fixed'|'dynamic';
  vehicleControlMode?:'stick'|'split';
  joystickDeadZone?:number;
  joystickResponse?:'precision'|'linear'|'quick';
  touchLookScale?:number;
  invertTouchLookY?:boolean;
  masterVolume?:number;
  audioMuted?:boolean;
  sfxVolume: number;
  bgmVolume: number;
  difficulty?:number;
  fieldOfView?:number;
  shake?:number;
  telemetry?:boolean;
  matchCaptions?:boolean;
  opacity?:number;
  bindings?:Record<string,string>;
  frameLimit?:number;
  resolutionScale?:number;
  autoFire: boolean;
  hudLayout: HudLayoutConfig;
  hudLayoutSlots?: HudLayoutSlots;
}

