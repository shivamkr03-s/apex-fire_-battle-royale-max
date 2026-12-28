import React, { useEffect, useRef, useState } from 'react';
import { ChevronsRight, Crosshair, Gem, Coins, Settings, Package, Trophy, Store, SlidersHorizontal, Users, Smile, Radio, Plus, X, ChevronRight, Medal, Shield } from 'lucide-react';
import {
  CHARACTERS, EMOTES,
  GAME_MODES,
  MAPS_INFO,
  type EmoteDef,
  type FriendEntry,
  type GameModeId,
  type MapId,
} from '../game/catalog';
import type { BrSquadMode, PlayerProfileState } from '../game/types';
import {localParty,PartySummary} from './RoundPresentation';
import {missionBoard} from '../game/missionBoard';

export type ActiveLobbyModal =
  | null
  | 'vault'
  | 'armory'
  | 'barriers'
  | 'store'
  | 'profile'
  | 'modes'
  | 'missions'
  | 'settings' | 'online';

interface LobbyHUDProps {
  profile: PlayerProfileState;
  friends: FriendEntry[];
  squadMembers: FriendEntry[];
  selectedMode: GameModeId;
  selectedMap: MapId;
  brSquadMode: BrSquadMode;
  activeModal: ActiveLobbyModal;
  onOpenModal: (m: ActiveLobbyModal) => void;
  onToggleBrSquadMode: (m: BrSquadMode) => void;
  onInviteFriend: (f: FriendEntry) => void;
  onRemoveSquadMember: (uid: string) => void;
  onPlayEmote: (e: EmoteDef) => void;
  onStartMatch: () => void;
  onQuickRename: (name: string) => void;
}

export const LobbyHUD: React.FC<LobbyHUDProps> = ({
  profile,
  friends,
  squadMembers,
  selectedMode,
  selectedMap,
  brSquadMode,
  activeModal,
  onOpenModal,
  onToggleBrSquadMode,
  onInviteFriend,
  onRemoveSquadMember,
  onPlayEmote,
  onStartMatch,
}) => {
  const callbackHandled=useRef(false);
  useEffect(()=>{
    if(callbackHandled.current||typeof window==='undefined')return;
    const marker=window.location.hash;
    if(marker==='#account-google'||marker==='#account-google-failed'){
      callbackHandled.current=true;
      onOpenModal('online'); // Account panel reads actual verified session; marker is non-authenticating.
    }
  },[onOpenModal]);
  const [emoteWheelOpen, setEmoteWheelOpen] = useState(false);
  const [friendsExpanded, setFriendsExpanded] = useState(false);
  const currentMode = GAME_MODES.find(m => m.id === selectedMode)!;
  const hero = CHARACTERS.find(h => h.id === profile.equippedCharacterId) ?? CHARACTERS[0];
  const roster=localParty(selectedMode,brSquadMode,squadMembers);
  const missions = missionBoard(profile).ready;
  const menu = [
    ['vault', 'Operators', Package], ['armory','Armory', Crosshair], ['barriers','Flux Walls',Shield],
    ['missions','Missions', Trophy], ['store','Exchange', Store],
  ] as const;
  return <div className="basecamp">
    <header>
      <button className="player-card" onClick={()=>onOpenModal('profile')} aria-label="Open Player Profile">
        <span className="insignia"><Medal size={28}/></span>
        <div><strong>{profile.name}</strong><small>LV. {profile.level}　 {profile.xp} / {profile.xpToNext} XP</small>
        <div className="level-line"><div style={{width:profile.xp/profile.xpToNext*100+'%'}}/></div></div>
      </button>
      <div className="lobby-brand" aria-label="Apex Fire Coastal Command">
        <span className="lobby-brand-kicker">APEX FIRE / V4</span>
        <strong>COASTAL COMMAND</strong>
        <span className="lobby-brand-sub">OPERATOR SHOWCASE • LOCAL BOT MATCHES</span>
      </div>
      <div className="status">
        <button onClick={()=>onOpenModal('store')}><Coins color="#ffc15d" size={17}/>{profile.gold.toLocaleString()}</button>
        <button onClick={()=>onOpenModal('store')}><Gem color="#70edff" size={17}/>{profile.diamonds.toLocaleString()}</button>
        <button onClick={()=>onOpenModal('settings')} aria-label="Open Settings"><Settings size={21}/></button>
      </div>
    </header>
    <nav><span className="menu-kicker">COMMAND CENTER</span>{menu.map(([id,name,Icon])=><button key={id} aria-label={name} onClick={()=>onOpenModal(id)}>
      <Icon size={21} strokeWidth={1.8}/>{name}{id==='missions' && missions>0 && <b>{missions}</b>}
    </button>)}
      <button onClick={()=>setEmoteWheelOpen(!emoteWheelOpen)}><Smile size={21}/>Emotes</button>
      {emoteWheelOpen && <aside>{EMOTES.map(em=><button key={em.id} onClick={()=>{onPlayEmote(em);setEmoteWheelOpen(false);}}>{em.name}</button>)}</aside>}
    </nav>
    <div className="crew">
      <button onClick={()=>onOpenModal('online')}><Radio size={17}/>Online &amp; account<ChevronRight size={17}/></button>
      <button aria-expanded={friendsExpanded} onClick={()=>setFriendsExpanded(!friendsExpanded)}><Users size={17}/>Local party　{roster.capacity}P {friendsExpanded ? <X size={16}/> : <Plus size={16}/>}</button>
      {friendsExpanded && <aside className="party-menu"><PartySummary mode={selectedMode} squad={brSquadMode} selected={squadMembers}/>{friends.map(f=>{
        const added=squadMembers.some(s=>s.uid===f.uid);
        return <button key={f.uid} disabled={!added && squadMembers.length===3}
          onClick={()=>{if(added) onRemoveSquadMember(f.uid);else {onInviteFriend(f);if(selectedMode.startsWith('br_')&&roster.capacity<squadMembers.length+2)onToggleBrSquadMode(squadMembers.length===0?'duo':'squad');}}}>
          {f.name}{added&&<small>{roster.assigned.some(bot=>bot.uid===f.uid)?'Selected':'Reserve'}</small>} {added ? <X size={16}/> : <Plus size={16}/>}</button>;
      })}</aside>}
    </div>
    <footer>
      <button className="operator" onClick={()=>onOpenModal('vault')}>
        <small>{['field_operator','coast_ranger','arctic_specter','ember_vanguard'].includes(profile.equippedOutfitId)?'REALISTIC RIG':'OPERATOR / '+hero.role}</small>
        <strong>{hero.name.split('"')[1] ?? hero.name}</strong>
        <span>{['field_operator','coast_ranger','arctic_specter','ember_vanguard'].includes(profile.equippedOutfitId)?hero.skillName:'Try Field Operator in Operators'}</span>
      </button>
      <div className="deploy"><div className="deploy-label"><span className="ready-dot"/> ROUTE SELECTED <span>LOCAL</span></div>
        {selectedMode.startsWith('br_') && <div className="teams">
          {(['solo','duo','squad'] as const).map(t=><button key={t} aria-pressed={t===brSquadMode} onClick={()=>onToggleBrSquadMode(t)}>{t}</button>)}
        </div>}
        <button className="map-select" aria-label="Select Game Mode and Map" onClick={()=>onOpenModal('modes')}>
          <div><small>{MAPS_INFO[selectedMap].name}　/　BOTS</small>
          <strong>{currentMode.name}</strong></div><SlidersHorizontal size={21}/>
        </button>
        <button className="launch" data-testid="lobby-start-btn" onClick={onStartMatch}>Deploy <ChevronsRight size={32} strokeWidth={3}/></button>
      </div>
    </footer>
  </div>;
};