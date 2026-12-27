import {currentArenaEndpoint} from '../game/networking/endpoint';
import {MapViewer} from './MapViewer';
import React, { useEffect, useState } from 'react';
import { Crosshair, MapPin, Plus, Users, X } from 'lucide-react';
import { GAME_MODES, MAPS_INFO, type GameModeId, type MapId, type GraphicsPreset } from '../game/catalog';
import type { CustomRoom } from '../game/types';

interface ModeSelectModalProps {
  selectedMode: GameModeId;
  selectedMap: MapId;
  graphicsPreset: GraphicsPreset;
  onSelect: (mode: GameModeId, map: MapId) => void;
  onClose: () => void;
  onLaunchCustomRoom: (map: MapId) => void;
}

export const ModeSelectModal: React.FC<ModeSelectModalProps> = ({
  selectedMode,
  selectedMap,
  graphicsPreset,
  onSelect,
  onClose,
  onLaunchCustomRoom,
}) => {
  const [images,setImages]=useState(new Map<MapId,string>());
  const offline = currentArenaEndpoint()===null;
  return (
    <div className="fixed inset-4 md:inset-10 z-40 bg-slate-950/96 border border-amber-500/60 flex flex-col pointer-events-auto shadow-2xl max-w-5xl mx-auto">
      <div className="flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-2 font-display font-bold text-lg text-white tracking-wider">
          <Crosshair className="w-5 h-5 text-amber-400" />
          {offline?'SELECT MODE & MAP':'SELECT MODE, ARENA MAP & CUSTOM ROOMS'}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Mode Selection"
          className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Game Modes */}
        <div className="lg:col-span-7 flex flex-col gap-2.5">
          <div className="text-xs font-mono text-slate-400 uppercase">GAME MODES</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {GAME_MODES.filter(m=>m.id!=='custom').map((m) => {
              const active = m.id === selectedMode;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelect(m.id, m.defaultMap)}
                  className={`text-left p-3 border cursor-pointer transition-colors ${
                    active ? 'bg-amber-500/15 border-amber-400' : 'bg-slate-900 hover:bg-slate-800 border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-base text-white">{m.name}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 bg-slate-950 border border-slate-700 text-amber-300">
                      {m.badge}
                    </span>
                  </div>
                  <div className="text-xs text-slate-300 mt-1">{m.subtitle}</div>
                </button>
              );
            })}
          </div>

          <div className="text-xs font-mono text-slate-400 uppercase mt-2">ARENA / ISLAND MAPS</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(Object.keys(MAPS_INFO) as MapId[]).filter(id=>(selectedMode.startsWith('br_') || selectedMode==='training') === (id==='suryagarh'||id==='ember_coast'||id==='emerald_island')).map((mid) => {
              const info = MAPS_INFO[mid];
              const active = mid === selectedMap;
              return (
                <button
                  key={mid}
                  type="button"
                  onClick={() => onSelect(selectedMode, mid)}
                  className={`text-left p-3 border cursor-pointer ${
                    active ? 'bg-cyan-500/15 border-cyan-400' : 'bg-slate-900 hover:bg-slate-800 border-slate-800'
                  }`}
                >
                  {images.get(mid)&&<img className="w-full h-24 object-cover mb-2" alt={info.name} src={images.get(mid)}/>}
                  <div className="flex items-center gap-1.5 text-xs font-mono text-cyan-300">
                    <MapPin className="w-3.5 h-3.5" /> {info.region}
                  </div>
                  <div className="font-display font-bold text-sm text-white mt-0.5">{info.name}</div>
                  <div className="text-[11px] text-slate-400 mt-1">{info.description}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 self-start bg-slate-900 p-5 border-l-2 border-cyan-400">
          <MapViewer key={selectedMap} id={selectedMap} preset={graphicsPreset} update={setImages}/>
          {offline ? <>
            <h2 className="font-bold text-amber-300">OFFLINE PLAY</h2>
            <p className="text-sm my-4">Play solo or lead a bot squad. To try weapons and vehicles without affecting your stats, choose Training Ground.</p>
            <p className="text-sm text-slate-300">For private rooms and online duels, start the server from the full project.</p>
          </> : <><h2 className="font-bold">ONLINE ARENA</h2>
          <p className="text-sm my-4">Join a real opponent in a quick duel or share a private team room. The other modes run locally with bots.</p>
          <button className="cursor-pointer p-3 bg-cyan-300 text-slate-900 font-bold" onClick={()=>onLaunchCustomRoom('mill_yard')}>Open online arena</button></>}
        </div>
      </div>

      <div className="px-4 py-3 bg-slate-900 border-t border-slate-800 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="px-8 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm tracking-wider cursor-pointer"
        >
          CONFIRM SELECTION
        </button>
      </div>
    </div>
  );
};
