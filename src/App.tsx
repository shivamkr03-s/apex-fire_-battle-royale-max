import { readProfile, persist, reward, record } from './game/profile';
import {refreshProgressIfChanged} from './game/missionBoard';
import {DEFAULT_HUD_LAYOUT,SETTINGS_STORAGE_KEY,loadSavedSettings,sanitizeSettings} from './game/settings';
import { NetworkPanel } from './components/NetworkPanel';
import { loadOperator } from './game/three/operator';
import {shouldWarmMatchAsset,awaitMatchAsset} from './game/rendering/matchWarmup';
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
import type { BrSquadMode, PlayerProfileState, SettingsState } from './game/types';
import { TitleSplash } from './components/TitleSplash';
import { MatchLoading, launchDetails } from './components/LaunchPresentation';
import { LobbyHUD, type ActiveLobbyModal } from './components/LobbyHUD';
import { VaultModal } from './components/VaultModal';
import { ArmoryModal } from './components/ArmoryModal';
import {BarrierShowcaseModal} from './components/BarrierShowcaseModal';
import { StoreModal } from './components/StoreModal';
import { ProfileModal } from './components/ProfileModal';
import { ModeSelectModal } from './components/ModeSelectModal';
import { SettingsModal } from './components/SettingsModal';
import { CombatHUD } from './components/CombatHUD';
import './components/CareerPresentation.css';
import './components/RoundPresentation.css';
import './components/PracticeGuide.css';
import './components/ArenaConnection.css';
import './components/StoreBoard.css';
import './components/LaunchPresentation.css';
import './components/BarrierShowcaseModal.css';

type AppScreenState = 'title' | 'lobby' | 'playing' | 'paused' | 'gameover';

export {DEFAULT_HUD_LAYOUT} from './game/settings';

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
  const [preparedMatch,setPreparedMatch]=useState<number|null>(null);
  const [completedMatchId,setCompletedMatchId]=useState<string|null>(null);

  const updateSettings = useCallback((input: SettingsState) => {
    const next=sanitizeSettings(input);setSettings(next);
    soundEngine.applyAudioPreferences(next,true);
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
  const matchAssetRef=useRef<Promise<unknown>|undefined>(undefined);

  // Apply saved audio sliders even when an embedded/mobile session auto-starts.
  // The engine waits for a real pointer or keyboard gesture to unlock audio.
  useEffect(() => {
    soundEngine.applyAudioPreferences(settings);
  }, [settings.masterVolume,settings.audioMuted,settings.sfxVolume, settings.bgmVolume]);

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
  },[]);
  // A visible lobby can prewarm the distinct combat model of the selected
  // hero. Do not spend mobile bandwidth on a title-only visit, or on a
  // speculative download when the browser reports data-saving mode.
  const warmMatchHero=(readyToPlay=false)=>{
    const connection=(navigator as Navigator&{connection?:{saveData?:boolean}}).connection;
    if(shouldWarmMatchAsset({screen,hero:profile.equippedCharacterId,outfit:profile.equippedOutfitId,preset:settings.graphicsPreset,readyToPlay,saveData:connection?.saveData,visible:document.visibilityState==='visible'}))
      return loadOperator(profile.equippedCharacterId,profile.equippedOutfitId,false);
  };
  useEffect(()=>{
    if(screen!=='lobby')return;
    const visible=()=>warmMatchHero();
    const timer=window.setTimeout(visible,350);
    document.addEventListener('visibilitychange',visible);
    return ()=>{window.clearTimeout(timer);document.removeEventListener('visibilitychange',visible);};
  },[screen,profile.equippedCharacterId,profile.equippedOutfitId,settings.graphicsPreset]);
  const updateProfile=(change:(prev:PlayerProfileState)=>PlayerProfileState)=>setProfile(prev=>persist(change(prev)));
  // Refresh actual daily rollover/expiry in an idle lobby without rewriting storage every tick.
  useEffect(()=>{
    if(screen!=='lobby')return;
    const refresh=()=>setProfile(p=>{const next=refreshProgressIfChanged(p);return next===p?p:persist(next);});
    refresh();const interval=window.setInterval(refresh,15000);
    const visible=()=>{if(document.visibilityState==='visible')refresh();};
    document.addEventListener('visibilitychange',visible);
    return ()=>{window.clearInterval(interval);document.removeEventListener('visibilitychange',visible);};
  },[screen]);

  const enterLobby = useCallback(() => {
    soundEngine.applyAudioPreferences(settings,true);
    soundEngine.playUiClick();
    setScreen('lobby');
  }, [settings.masterVolume,settings.audioMuted,settings.sfxVolume, settings.bgmVolume]);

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
    if ((screen !== 'playing' && screen !== 'paused') || !combatHud) return;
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
  }, [screen,combatHud!==null]);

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
    lobbySceneRef.current?.setSuspended(activeModal === 'vault' || activeModal === 'modes' || activeModal === 'armory' || activeModal === 'barriers');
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
  // Allow the deploy briefing to paint before synchronous world creation.
  // The effect callback alone marks preparation; the first HUD snapshot ends the loading screen.
  useEffect(()=>{
    if(!inMatch)return;
    let nextFrame=0,cancelled=false;
    const firstFrame=requestAnimationFrame(()=>{nextFrame=requestAnimationFrame(()=>{
      const job=matchAssetRef.current;
      void awaitMatchAsset(job).then(()=>{if(!cancelled)setPreparedMatch(matchNonce);});
    });});
    return ()=>{cancelled=true;cancelAnimationFrame(firstFrame);if(nextFrame)cancelAnimationFrame(nextFrame);};
  },[inMatch,matchNonce]);
  useEffect(() => {
    if (!inMatch || preparedMatch!==matchNonce) return;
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
      barrierSkinId: profile.equippedBarrierSkinId,
      evoLevel: profile.evoLevels[profile.equippedWeaponId] ?? 7,
      graphicsPreset: settings.graphicsPreset,
      sensitivity: settings.sensitivity,
      sfxVolume: settings.sfxVolume,
      onHudUpdate: (snap) => setCombatHud(snap),
      onMatchFinished: (result) => {
        const matchId=`mh_${Date.now()}_${matchNonce}`;
        setCompletedMatchId(matchId);
        setScreen('gameover');
        soundEngine.playBooyahFanfare(result.won);
        const summary = combatEngineRef.current?.getStatsSummary();
        updateProfile(prev=>record(prev,{...result,matchId,map:MAPS_INFO[result.mapId].name,glooWalls:summary?.glooUsed??0,survivalSec:summary?.survivalSec??60}));
      },
    });
    combatEngineRef.current = engine;

    return () => {
      engine.dispose();
      combatEngineRef.current = null;
    };
  }, [inMatch, preparedMatch, matchNonce, selectedMode, selectedMap, brSquadMode]);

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
    matchAssetRef.current=warmMatchHero(true);
    soundEngine.playUiClick();
    setActiveModal(null);
    setCombatHud(null);
    setCompletedMatchId(null);
    setMatchNonce((n) => n + 1);
    setScreen('playing');
  };

  const details=launchDetails(selectedMode,selectedMap,brSquadMode,settings);
  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 text-slate-100">
      {/* 3D Lobby Canvas Host */}
      {inLobbyOrTitle && <div ref={lobbyMountRef} className="fixed inset-0 z-0" />}

      {/* Title Screen Overlay */}
      {screen === 'title' && <TitleSplash onStart={enterLobby} details={details}/>}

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
              resolutionScale={settings.resolutionScale}
              onClose={() => setActiveModal(null)}
              onEquipWeapon={(weaponId) => handleEquip({ weaponId })}
              onUpgradeEvo={handleUpgradeEvo}
            />
          )}

          {activeModal === 'barriers' && (
            <BarrierShowcaseModal
              equippedId={profile.equippedBarrierSkinId}
              graphicsPreset={settings.graphicsPreset}
              resolutionScale={settings.resolutionScale}
              onClose={()=>setActiveModal(null)}
              onEquip={id=>{soundEngine.playEquip();updateProfile(prev=>({...prev,equippedBarrierSkinId:id}));}}
            />
          )}

          {(activeModal === 'store' || activeModal === 'missions') && (
            <StoreModal
              profile={profile}
              initialTab={activeModal === 'missions' ? 'missions' : 'store'}
              onClose={() => setActiveModal(null)}
              onMembershipAction={handleMembershipAction}
              onClaimMission={handleClaimMission}
              onClaimAll={()=>updateProfile(p=>reward(p,'claim_all'))}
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
          {!combatHud && <MatchLoading details={details} low={settings.graphicsPreset==='low'}
            onReturn={()=>{setPreparedMatch(null);setScreen('lobby');}}
            onLow={()=>{updateSettings({...settings,graphicsPreset:'low',resolutionScale:0,frameLimit:30});setPreparedMatch(null);setMatchNonce(n=>n+1);}}/>}
          {combatHud && (
            <CombatHUD
              hud={combatHud}
              completedRecord={completedMatchId?profile.matchHistory.find(record=>record.id===completedMatchId):undefined}
              profile={profile}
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
                setCompletedMatchId(null);
                setScreen('lobby');
              }}
              onOpenCareer={()=>{
                setCombatHud(null);
                setCompletedMatchId(null);
                setActiveModal('profile');
                setScreen('lobby');
              }}
              onPlayAgain={() => {
                setCombatHud(null);
                setCompletedMatchId(null);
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
