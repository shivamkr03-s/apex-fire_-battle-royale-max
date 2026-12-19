import React, { useEffect, useRef, useState } from 'react';
import { Flame, Sparkles, X, Zap } from 'lucide-react';
import { WEAPONS, type GraphicsPreset, type WeaponCategory, type WeaponDef } from '../game/catalog';
import { getEvoUpgradeCost } from '../game/rules';
import { WeaponPreviewScene } from '../game/three/WeaponPreviewScene';
import type { PlayerProfileState } from '../game/types';

interface ArmoryModalProps {
  profile: PlayerProfileState;
  graphicsPreset: GraphicsPreset;
  onClose: () => void;
  onEquipWeapon: (weaponId: string) => void;
  onUpgradeEvo: (weaponId: string) => void;
}

const CATEGORIES: Array<{ id: 'all' | 'evo' | WeaponCategory; label: string }> = [
  { id: 'all', label: 'ARMORY' },
  { id: 'evo', label: 'EVO GUN' },
  { id: 'rifle', label: 'RIFLE' },
  { id: 'smg', label: 'SMG' },
  { id: 'shotgun', label: 'SHOTGUN' },
  { id: 'sniper', label: 'SNIPER' },
  { id: 'pistol', label: 'PISTOL' },
  { id: 'melee', label: 'MELEE' },
];

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  profile,
  graphicsPreset,
  onClose,
  onEquipWeapon,
  onUpgradeEvo,
}) => {
  const [cat, setCat] = useState<'all' | 'evo' | WeaponCategory>('all');
  const [selectedId, setSelectedId] = useState<string>(profile.equippedWeaponId);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const previewSceneRef = useRef<WeaponPreviewScene | null>(null);

  const selectedWeapon: WeaponDef = WEAPONS.find((w) => w.id === selectedId) || WEAPONS[0];
  const evoLv = profile.evoLevels[selectedWeapon.id] ?? 1;
  const isEquipped = profile.equippedWeaponId === selectedWeapon.id;
  const upgradeCost = getEvoUpgradeCost(evoLv);

  const filteredWeapons = WEAPONS.filter((w) => {
    if (cat === 'all') return true;
    if (cat === 'evo') return w.isEvo;
    return w.category === cat;
  });

  useEffect(() => {
    const el = previewContainerRef.current;
    if (!el) return;
    const scene = new WeaponPreviewScene(el, selectedWeapon, evoLv, graphicsPreset);
    previewSceneRef.current = scene;
    return () => {
      scene.dispose();
      previewSceneRef.current = null;
    };
  }, [graphicsPreset]);

  useEffect(() => {
    previewSceneRef.current?.setWeapon(selectedWeapon, evoLv);
  }, [selectedWeapon, evoLv]);

  return (
    <div className="fixed inset-3 z-40 bg-slate-950/96 border border-amber-500/60 flex flex-col pointer-events-auto shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <Flame className="w-5 h-5 text-amber-400" />
          <div>
            <div className="font-display font-bold text-lg text-white tracking-wider">
              WEAPON ARMORY & EVO GUN GALLERY
            </div>
            <div className="text-[11px] text-slate-400">
              Drag 3D weapon preview to inspect · Upgrade Evo Guns up to Lv.7
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-xs font-mono text-cyan-300 bg-slate-950 border border-cyan-500/40 px-2.5 py-1 tabular-nums">
            DIAMONDS: {profile.diamonds.toLocaleString()}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Armory"
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="flex items-center gap-1 px-4 py-2 bg-slate-900/70 border-b border-slate-800 overflow-x-auto">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCat(c.id)}
            className={`px-3 py-1.5 text-xs font-display font-bold tracking-wider border cursor-pointer whitespace-nowrap ${
              cat === c.id
                ? 'bg-amber-500 text-slate-950 border-amber-300'
                : 'bg-slate-900 text-slate-300 hover:text-white border-slate-700'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Split Layout: Left Weapon Grid, Right 3D Inspector & Stats */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* Left List */}
        <div className="lg:col-span-5 overflow-y-auto p-3 border-b lg:border-b-0 lg:border-r border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2 content-start">
          {filteredWeapons.map((w) => {
            const active = w.id === selectedWeapon.id;
            const eq = profile.equippedWeaponId === w.id;
            const wLv = profile.evoLevels[w.id] ?? 1;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => setSelectedId(w.id)}
                className={`text-left p-2.5 border cursor-pointer transition-colors ${
                  active
                    ? 'bg-amber-500/15 border-amber-400'
                    : 'bg-slate-900/90 hover:bg-slate-800 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-[10px] font-mono uppercase px-1.5 py-0.5 border ${
                      w.rarity === 'artifact'
                        ? 'bg-red-950 text-red-300 border-red-600'
                        : w.rarity === 'mythic'
                          ? 'bg-amber-950 text-amber-300 border-amber-600'
                          : 'bg-sky-950 text-sky-300 border-sky-700'
                    }`}
                  >
                    {w.isEvo ? `EVO LV.${wLv}` : w.category.toUpperCase()}
                  </span>
                  {eq && <span className="text-[10px] font-mono font-bold text-emerald-400">EQUIPPED</span>}
                </div>
                <div className="font-display font-bold text-sm text-white mt-1.5">{w.name}</div>
                <div className="text-xs font-medium text-amber-300 truncate">{w.skinName}</div>
              </button>
            );
          })}
        </div>

        {/* Right 3D Inspector + Stats */}
        <div className="lg:col-span-7 flex flex-col p-4 overflow-y-auto gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display font-bold text-2xl text-white">
                  {selectedWeapon.name} — <span className="text-amber-400">{selectedWeapon.skinName}</span>
                </h2>
                {selectedWeapon.isEvo && (
                  <span className="text-xs font-mono bg-red-950 text-red-300 border border-red-600 px-2 py-0.5">
                    EVO LV.{evoLv}/{selectedWeapon.maxEvoLevel}
                  </span>
                )}
              </div>
              {selectedWeapon.unlockNote && (
                <div className="text-xs text-cyan-300 mt-0.5 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> {selectedWeapon.unlockNote}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              {selectedWeapon.isEvo && evoLv < selectedWeapon.maxEvoLevel && (
                <button
                  type="button"
                  onClick={() => onUpgradeEvo(selectedWeapon.id)}
                  disabled={profile.diamonds < upgradeCost}
                  className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-display font-bold text-xs tracking-wider border border-cyan-300 cursor-pointer flex items-center gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5" /> UPGRADE LV.{evoLv + 1} ({upgradeCost} ◆)
                </button>
              )}

              <button
                type="button"
                onClick={() => onEquipWeapon(selectedWeapon.id)}
                className={`px-6 py-2 font-display font-bold text-sm tracking-wider border cursor-pointer ${
                  isEquipped
                    ? 'bg-emerald-600 text-white border-emerald-400'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-200'
                }`}
              >
                {isEquipped ? 'EQUIPPED IN LOBBY' : 'EQUIP WEAPON'}
              </button>
            </div>
          </div>

          {/* 3D Interactive Canvas Mount */}
          <div className="relative h-64 sm:h-72 border border-slate-700 bg-slate-900 overflow-hidden">
            <div ref={previewContainerRef} className="w-full h-full" />
            <div className="absolute bottom-2 right-3 text-[11px] font-mono text-slate-400 pointer-events-none">
              DRAG TO ROTATE 360°
            </div>
          </div>

          {/* Attribute Bars */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { label: 'DAMAGE', value: selectedWeapon.damage, max: 160, color: 'bg-red-500' },
              { label: 'FIRE RATE', value: Math.round(selectedWeapon.fireRate * 7), max: 100, color: 'bg-amber-400' },
              { label: 'RANGE', value: selectedWeapon.range, max: 140, color: 'bg-cyan-400' },
              { label: 'ACCURACY', value: selectedWeapon.accuracy, max: 100, color: 'bg-emerald-400' },
              { label: 'ARMOR PEN', value: Math.round(selectedWeapon.armorPen * 100), max: 100, color: 'bg-purple-400' },
              { label: 'MAGAZINE', value: selectedWeapon.magSize, max: 60, color: 'bg-sky-400' },
            ].map((st) => {
              const pct = Math.min(100, Math.round((st.value / st.max) * 100));
              return (
                <div key={st.label} className="bg-slate-900 border border-slate-800 p-2.5">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-mono text-slate-400">{st.label}</span>
                    <span className="font-mono font-bold text-white tabular-nums">{st.value}</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800">
                    <div className={`h-full ${st.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
