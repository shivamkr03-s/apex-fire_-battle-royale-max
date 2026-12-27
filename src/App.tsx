import { readProfile, persist, reward, record } from './game/profile';
import { NetworkPanel } from './components/NetworkPanel';
import { loadOperator } from './game/three/operator';
import {preloadFieldOperator,fieldVariantFor} from './game/three/fieldOperator';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  EMOTES,
  FRIENDS_SEED,
  MAPS_INFO,GAME_MODES,
  type EmoteDef,
  type FriendEntry,
  type GameModeId,
  type MapId,
} from './game/catalog';
import { soundEngine } from './game/audio';
import { LobbyScene } from './game/three/LobbyScene';
import { CombatEngine, type CombatHudSnapshot } from './game/three/CombatEngine';
import type { BrSquadMode, HudLayoutConfig, PlayerProfileState, SettingsState } from './game/types';
import { TitleSplash } from './components/TitleSplash';
import { LobbyHUD, type ActiveLobbyModal } from './components/LobbyHUD';
import { VaultModal } from './components/VaultModal';
import { ArmoryModal } from './components/ArmoryModal';
import { StoreModal } from './components/StoreModal';
import { ProfileModal } from './components/ProfileModal';
import { ModeSelectModal } from './components/ModeSelectModal';
import { SettingsModal } from './components/SettingsModal';
import { CombatHUD } from './components/CombatHUD';

type AppScreenState = 'title' | 'lobby' | 'playing' | 'paused' | 'gameover';

export const DEFAULT_HUD_LAYOUT: HudLayoutConfig = {
  joystick: { dx: 0, dy: 0, scale: 1 },
  fire: { dx: 0, dy: 0, scale: 1 },
  scope: { dx: 0, dy: 0, scale: 1 },
  jump: { dx: 0, dy: 0, scale: 1 },
  crouch: { dx: 0, dy: 0, scale: 1 },
  reload: { dx: 0, dy: 0, scale: 1 },
};

const SETTINGS_STORAGE_KEY = 'apex_fire_settings_v1';

function loadSavedSettings(): SettingsState {
  const defaults: SettingsState = {
    graphicsPreset: navigator.hardwareConcurrency<=4?'low':navigator.maxTouchPoints>0?'medium':'high',
    controlScheme: 'auto',
    sensitivity: 1.0,
    sfxVolume: 0.7,
    bgmVolume: 0.5,
    autoFire: false,
    hudLayout: DEFAULT_HUD_LAYOUT,
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      ...defaults,
      ...parsed,
      hudLayout: { ...DEFAULT_HUD_LAYOUT, ...(parsed.hudLayout || {}) },
    };
  } catch {
    return defaults;
  }
}

export default function App() {
  const autostart =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1';

  const [screen, setScreen] = useState<AppScreenState>(autostart ? 'lobby' : 'title');
  const [profile, setProfile] = useState<PlayerProfileState>(readProfile);
  const [friends, setFriends] = useState<FriendEntry[]>(FRIENDS_SEED);
  const [squadMembers, setSquadMembers] = useState<FriendEntry[]>([]);
  const [last]=useState(()=>{
    try{
      const [mode,map]=(localStorage.getItem('apex.route')||'').split('/') as [GameModeId,MapId];
      if(GAME_MODES.some(m=>m.id===mode&&mode!=='custom')&&Object.hasOwn(MAPS_INFO,map)) return {mode,map};
    }catch{}
    return {mode:'br_ranked' as const,map:'suryagarh' as const};
  });
  const [selectedMode,setSelectedMode]=useState<GameModeId>(last.mode);
  const [selectedMap,setSelectedMap]=useState<MapId>(last.map);
  useEffect(()=>{try{localStorage.setItem('apex.route',selectedMode+'/'+selectedMap)}catch{}},[selectedMode,selectedMap]);
  const [brSquadMode, setBrSquadMode] = useState<BrSquadMode>('solo');
  const [activeModal, setActiveModal] = useState<ActiveLobbyModal>(null);
  const [settings, setSettings] = useState<SettingsState>(loadSavedSettings);

  const [combatHud, setCombatHud] = useState<CombatHudSnapshot | null>(null);
  const [matchNonce, setMatchNonce] = useState(0);

  const updateSettings = useCallback((next: SettingsState) => {
    setSettings(next);
    soundEngine.setVolumes(1, next.sfxVolume, next.bgmVolume);
    combatEngineRef.current?.setAutoFire(next.autoFire);
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }, []);

  const lobbyMountRef = useRef<HTMLDivElement | null>(null);
  const lobbySceneRef = useRef<LobbyScene | null>(null);
  const combatMountRef = useRef<HTMLDivElement | null>(null);
  const combatEngineRef = useRef<CombatEngine | null>(null);

  // Apply saved audio sliders even when an embedded/mobile session auto-starts.
  // The engine waits for a real pointer or keyboard gesture to unlock audio.
  useEffect(() => {
    soundEngine.setVolumes(1, settings.sfxVolume, settings.bgmVolume);
  }, [settings.sfxVolume, settings.bgmVolume]);

  useEffect(() => {
    soundEngine.setAmbience(screen === 'lobby' ? 'lobby' : screen === 'playing' ? 'match' : 'quiet');
    return () => soundEngine.setAmbience('quiet');
  }, [screen]);

  // Sync document.body.dataset.state for testability & state clarity
  useEffect(() => {
    document.body.dataset.state = screen;
  }, [screen]);

  useEffect(()=>{
    let legacy=false;
    try { legacy=location.protocol!=='file:' && !window.__apexOffline && !localStorage.getItem('apex_fire_offline_v2'); } catch { /* a private preview can run in memory */ }
    if(legacy)fetch('/api/profile').then(r=>r.json()).then(d=>{
      if(d?.profile?.uid && !localStorage.getItem('apex_fire_offline_v2')) setProfile(persist(d.profile));
    }).catch(()=>{});
    if(profile.equippedCharacterId==='phantom'&&profile.equippedOutfitId==='golden_oni')void loadOperator('phantom','golden_oni',false);
    const variant=fieldVariantFor(profile.equippedCharacterId,profile.equippedOutfitId);
    if(variant)void preloadFieldOperator(variant);
  },[]);
  const updateProfile=(change:(prev:PlayerProfileState)=>PlayerProfileState)=>setProfile(prev=>persist(change(prev)));

  const enterLobby = useCallback(() => {
    soundEngine.setVolumes(1, settings.sfxVolume, settings.bgmVolume);
    soundEngine.playUiClick();
    setScreen('lobby');
  }, [settings.sfxVolume, settings.bgmVolume]);

  // Title Screen Enter/Space keyboard start
  useEffect(() => {
    if (screen !== 'title') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        enterLobby();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, enterLobby]);

  // Esc / P pause shortcut during combat
  useEffect(() => {
    if (screen !== 'playing' && screen !== 'paused') return;
    const onKey = (e: KeyboardEvent) => {
      if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) {
        e.preventDefault();
        setScreen((prev) => {
          const nextPaused = prev === 'playing';
          combatEngineRef.current?.setPaused(nextPaused);
          return nextPaused ? 'paused' : 'playing';
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen]);

  // Mount Lobby 3D Golden Temple Oasis Scene when in Title or Lobby
  const inLobbyOrTitle = screen === 'title' || (screen === 'lobby' && activeModal!=='online');
  useEffect(() => {
    if (!inLobbyOrTitle) return;
    const el = lobbyMountRef.current;
    if (!el) return;

    const scene = new LobbyScene(el, {
      characterId: profile.equippedCharacterId,
      outfitId: profile.equippedOutfitId,
      weaponId: profile.equippedWeaponId,
      evoLevel: profile.evoLevels[profile.equippedWeaponId] ?? 7,
      petId: profile.equippedPetId,
      squadMembers,
      graphicsPreset: settings.graphicsPreset,
      resolutionScale:settings.resolutionScale,
    }, screen === 'title');
    lobbySceneRef.current = scene;

    return () => {
      scene.dispose();
      lobbySceneRef.current = null;
    };
  }, [inLobbyOrTitle, settings.graphicsPreset,settings.resolutionScale]);

  useEffect(() => {
    lobbySceneRef.current?.setTitle(screen === 'title');
    lobbySceneRef.current?.setSuspended(activeModal === 'vault' || activeModal === 'modes' || activeModal === 'armory');
  }, [screen,activeModal,settings.graphicsPreset,settings.resolutionScale]);

  // Update Lobby 3D hero/outfit/weapon/squad without recreating WebGL context
  useEffect(() => {
    lobbySceneRef.current?.updateDisplay({
      characterId: profile.equippedCharacterId,
      outfitId: profile.equippedOutfitId,
      weaponId: profile.equippedWeaponId,
      evoLevel: profile.evoLevels[profile.equippedWeaponId] ?? 7,
      petId: profile.equippedPetId,
      squadMembers,
      graphicsPreset: settings.graphicsPreset,
    });
  }, [
    profile.equippedCharacterId,
    profile.equippedOutfitId,
    profile.equippedWeaponId,
    profile.equippedPetId,
    profile.evoLevels,
    squadMembers,
    settings.graphicsPreset,
  ]);

  // Mount CombatEngine when in playing / paused / gameover
  const inMatch = screen === 'playing' || screen === 'paused' || screen === 'gameover';
  useEffect(() => {
    if (!inMatch) return;
    const el = combatMountRef.current;
    if (!el) return;

    const engine = new CombatEngine(el, {
      ...settings, allies:squadMembers,
      mode: selectedMode,
      mapId: selectedMap,
      brSquadMode,
      autoFire: settings.autoFire,
      playerName: profile.name,
      characterId: profile.equippedCharacterId,
      outfitId: profile.equippedOutfitId,
      primaryWeaponId: profile.equippedWeaponId,
      evoLevel: profile.evoLevels[profile.equippedWeaponId] ?? 7,
      graphicsPreset: settings.graphicsPreset,
      sensitivity: settings.sensitivity,
      sfxVolume: settings.sfxVolume,
      onHudUpdate: (snap) => setCombatHud(snap),
      onMatchFinished: (result) => {
        setScreen('gameover');
        soundEngine.playBooyahFanfare(result.won);
        const summary = combatEngineRef.current?.getStatsSummary();
        updateProfile(prev=>record(prev,{...result, map:MAPS_INFO[result.mapId].name,glooWalls:summary?.glooUsed??0}));
      },
    });
    combatEngineRef.current = engine;

    return () => {
      engine.dispose();
      combatEngineRef.current = null;
    };
  }, [inMatch, matchNonce, selectedMode, selectedMap, brSquadMode]);

  const handleEquip = async (patch: {
    characterId?: string;
    outfitId?: string;
    weaponId?: string;
    petId?: string;
    name?: string;
  }) => {
    soundEngine.playEquip();
    updateProfile((prev) => ({
      ...prev,
      equippedCharacterId: patch.characterId ?? prev.equippedCharacterId,
      equippedOutfitId: patch.outfitId ?? prev.equippedOutfitId,
      equippedWeaponId: patch.weaponId ?? prev.equippedWeaponId,
      equippedPetId: patch.petId ?? prev.equippedPetId,
      name: patch.name ?? prev.name,
    }));
  };

  const handleUpgradeEvo=(id:string)=>updateProfile(p=>reward(p,'upgrade',id));
  const handleMembershipAction=(tier:string)=>updateProfile(p=>reward(p,tier));
  const handleClaimMission=(id:string)=>updateProfile(p=>reward(p,'claim',id));

  const handlePlayEmote = (emote: EmoteDef) => {
    soundEngine.playUiClick();
    if(activeModal!=='vault')lobbySceneRef.current?.triggerEmote(emote);
  };

  const handleStartMatch = () => {
    soundEngine.playUiClick();
    setActiveModal(null);
    setCombatHud(null);
    setMatchNonce((n) => n + 1);
    setScreen('playing');
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 text-slate-100">
      {/* 3D Lobby Canvas Host */}
      {inLobbyOrTitle && <div ref={lobbyMountRef} className="fixed inset-0 z-0" />}

      {/* Title Screen Overlay */}
      {screen === 'title' && <TitleSplash onStart={enterLobby} />}

      {/* Main Lobby Overlay + Modals */}
      {screen === 'lobby' && (
        <>
          {activeModal==='online' && <NetworkPanel hero={profile.equippedCharacterId} outfit={profile.equippedOutfitId} name={profile.name} settings={settings} close={()=>setActiveModal(null)}/>}
          <LobbyHUD
            profile={profile}
            friends={friends}
            squadMembers={squadMembers}
            selectedMode={selectedMode}
            selectedMap={selectedMap}
            brSquadMode={brSquadMode}
            activeModal={activeModal}
            onOpenModal={(m) => {
              soundEngine.playUiClick();
              setActiveModal((prev) => (prev === m ? null : m));
            }}
            onToggleBrSquadMode={(m) => {
              soundEngine.playUiClick();
              setBrSquadMode(m);
            }}
            onInviteFriend={(f) => {
              soundEngine.playUiClick();
              setSquadMembers((prev) => (prev.some((s) => s.uid === f.uid) || prev.length >= 3 ? prev : [...prev, f]));
            }}
            onRemoveSquadMember={(uid) => {
              soundEngine.playUiClick();
              setSquadMembers((prev) => prev.filter((s) => s.uid !== uid));
            }}
            onPlayEmote={handlePlayEmote}
            onStartMatch={handleStartMatch}
            onQuickRename={(name) => handleEquip({ name })}
          />

          {activeModal === 'vault' && (
            <VaultModal
              profile={profile}
              graphicsPreset={settings.graphicsPreset}
              resolutionScale={settings.resolutionScale}
              onClose={() => setActiveModal(null)}
              onEquip={(patch) => handleEquip(patch)}
              onPlayEmote={handlePlayEmote}
            />
          )}

          {activeModal === 'armory' && (
            <ArmoryModal
              profile={profile}
              graphicsPreset={settings.graphicsPreset}
              onClose={() => setActiveModal(null)}
              onEquipWeapon={(weaponId) => handleEquip({ weaponId })}
              onUpgradeEvo={handleUpgradeEvo}
            />
          )}

          {(activeModal === 'store' || activeModal === 'missions') && (
            <StoreModal
              profile={profile}
              initialTab={activeModal === 'missions' ? 'missions' : 'store'}
              onClose={() => setActiveModal(null)}
              onMembershipAction={handleMembershipAction}
              onClaimMission={handleClaimMission}
            />
          )}

          {activeModal === 'profile' && (
            <ProfileModal
              profile={profile}
              onClose={() => setActiveModal(null)}
              onRename={(name) => handleEquip({ name })}
            />
          )}

          {activeModal === 'modes' && (
            <ModeSelectModal
              selectedMode={selectedMode}
              selectedMap={selectedMap}
              graphicsPreset={settings.graphicsPreset}
              onSelect={(mode, map) => {
                soundEngine.playUiClick();
                setSelectedMode(mode);
                setSelectedMap(map);
              }}
              onClose={() => setActiveModal(null)}
              onLaunchCustomRoom={()=>setActiveModal('online')}
            />
          )}

          {activeModal === 'settings' && (
            <SettingsModal
              settings={settings}
              onChange={updateSettings}
              onClose={() => setActiveModal(null)}
            />
          )}
        </>
      )}

      {/* 3D Combat Arena Canvas + HUD */}
      {inMatch && (
        <>
          <div ref={combatMountRef} className="fixed inset-0 z-0" />
          {!combatHud && <div role="status" className="fixed inset-0 z-10 flex flex-col items-center justify-center bg-slate-950 text-cyan-100">
            <div className="mb-4 text-xs uppercase tracking-[.32em] text-cyan-300">Apex Fire / Preparing terrain</div>
            <div className="text-2xl font-bold tracking-wider">LOADING MAP</div>
            <p className="mt-2 text-sm text-slate-300">Preparing materials, lighting and match actors...</p>
            <div className="mt-5 h-1 w-44 overflow-hidden rounded bg-slate-800"><div className="h-full w-1/2 animate-pulse bg-cyan-300"/></div>
          </div>}
          {combatHud && (
            <CombatHUD
              hud={combatHud}
              engineRef={combatEngineRef}
              settings={settings}
              onUpdateSettings={updateSettings}
              defaultHudLayout={DEFAULT_HUD_LAYOUT}
              isPaused={screen === 'paused'}
              onTogglePause={() => {
                setScreen((prev) => {
                  const nextPaused = prev === 'playing';
                  combatEngineRef.current?.setPaused(nextPaused);
                  return nextPaused ? 'paused' : 'playing';
                });
              }}
              onReturnLobby={() => {
                setCombatHud(null);
                setScreen('lobby');
              }}
              onPlayAgain={() => {
                setCombatHud(null);
    setMatchNonce((n) => n + 1);
                setScreen('playing');
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
