import React, { useState } from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import { CHARACTERS, EMOTES, OUTFIT_BUNDLES, PETS, type EmoteDef } from '../game/catalog';
import type { PlayerProfileState } from '../game/types';

interface VaultModalProps {
  profile: PlayerProfileState;
  onClose: () => void;
  onEquip: (patch: { characterId?: string; outfitId?: string; petId?: string }) => void;
  onPlayEmote: (emote: EmoteDef) => void;
}

export const VaultModal: React.FC<VaultModalProps> = ({ profile, onClose, onEquip, onPlayEmote }) => {
  const [tab, setTab] = useState<'outfits' | 'characters' | 'pets' | 'emotes'>('outfits');

  return (
    <div className="fixed inset-y-3 left-3 right-3 md:right-auto md:w-[540px] z-40 bg-slate-950/95 border border-amber-500/55 flex flex-col pointer-events-auto shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-slate-900">
        <div>
          <div className="font-display font-bold text-lg text-amber-400 tracking-wider">
            VAULT & CHARACTER COLLECTION
          </div>
          <div className="text-[11px] text-slate-400">
            Outfit collection · Live 3D Lobby Preview (Drag hero behind panel to rotate)
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Vault"
          className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Category Tabs */}
      <div className="grid grid-cols-4 border-b border-slate-800 bg-slate-900/60">
        {[
          { id: 'outfits' as const, label: 'OUTFITS (10)' },
          { id: 'characters' as const, label: 'CHARACTERS' },
          { id: 'pets' as const, label: 'PETS' },
          { id: 'emotes' as const, label: 'EMOTES' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`py-2.5 text-xs font-display font-bold tracking-wider cursor-pointer border-b-2 transition-colors ${
              tab === t.id
                ? 'border-amber-400 text-amber-300 bg-slate-900'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3">
        {tab === 'outfits' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {OUTFIT_BUNDLES.map((bundle) => {
              const equipped = profile.equippedOutfitId === bundle.id;
              return (
                <button
                  key={bundle.id}
                  type="button"
                  onClick={() => onEquip({ outfitId: bundle.id })}
                  className={`text-left p-3 border transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                    equipped
                      ? 'bg-amber-500/15 border-amber-400'
                      : 'bg-slate-900/90 hover:bg-slate-800 border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className={`text-[10px] font-mono uppercase px-1.5 py-0.5 border ${
                          bundle.rarity === 'artifact'
                            ? 'bg-red-950 text-red-300 border-red-600'
                            : bundle.rarity === 'mythic'
                              ? 'bg-amber-950 text-amber-300 border-amber-600'
                              : 'bg-purple-950 text-purple-300 border-purple-600'
                        }`}
                      >
                        {bundle.rarity}
                      </span>
                      <div className="font-display font-bold text-sm text-white mt-1">{bundle.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {bundle.collectionTag}
                        {bundle.firstEditionCode ? ` · ${bundle.firstEditionCode}` : ''}
                      </div>
                    </div>
                    {equipped && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                  </div>

                  {/* Color Swatches */}
                  <div className="flex items-center gap-1.5 pt-1">
                    <span className="w-4 h-4 border border-white/30" style={{ backgroundColor: bundle.colors.top.primary }} />
                    <span className="w-4 h-4 border border-white/30" style={{ backgroundColor: bundle.colors.top.secondary }} />
                    <span className="w-4 h-4 border border-white/30" style={{ backgroundColor: bundle.colors.top.accent }} />
                    <span className="text-[10px] font-mono text-slate-300 ml-auto uppercase">
                      {equipped ? 'EQUIPPED' : 'EQUIP'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'characters' && (
          <div className="flex flex-col gap-2.5">
            {CHARACTERS.map((hero) => {
              const equipped = profile.equippedCharacterId === hero.id;
              return (
                <button
                  key={hero.id}
                  type="button"
                  onClick={() => onEquip({ characterId: hero.id })}
                  className={`text-left p-3 border cursor-pointer flex items-center justify-between gap-3 ${
                    equipped
                      ? 'bg-amber-500/15 border-amber-400'
                      : 'bg-slate-900/90 hover:bg-slate-800 border-slate-800'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-sm text-white">{hero.name}</span>
                      <span className="text-[10px] font-mono bg-cyan-950 text-cyan-300 border border-cyan-700 px-1.5 py-0.5">
                        {hero.role}
                      </span>
                      <span className="text-[10px] font-mono bg-slate-800 text-amber-300 px-1.5 py-0.5">
                        {hero.skillType}: {hero.skillName}
                      </span>
                    </div>
                    <div className="text-xs text-slate-300 mt-1">{hero.skillDesc}</div>
                  </div>
                  <div className="text-xs font-display font-bold text-amber-400 shrink-0">
                    {equipped ? 'ACTIVE' : 'SELECT'}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'pets' && (
          <div className="grid grid-cols-1 gap-2.5">
            {PETS.map((pet) => {
              const equipped = profile.equippedPetId === pet.id;
              return (
                <button
                  key={pet.id}
                  type="button"
                  onClick={() => onEquip({ petId: pet.id })}
                  className={`text-left p-3 border cursor-pointer flex items-center justify-between ${
                    equipped ? 'bg-amber-500/15 border-amber-400' : 'bg-slate-900 hover:bg-slate-800 border-slate-800'
                  }`}
                >
                  <div>
                    <div className="font-display font-bold text-sm text-white">{pet.name}</div>
                    <div className="text-xs text-slate-400 uppercase">{pet.species.replace('_', ' ')} Companion</div>
                  </div>
                  <span className="text-xs font-bold text-amber-400">{equipped ? 'EQUIPPED' : 'EQUIP'}</span>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'emotes' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {EMOTES.map((em) => (
              <button
                key={em.id}
                type="button"
                onClick={() => onPlayEmote(em)}
                className="text-left p-3 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-amber-400 cursor-pointer flex items-center justify-between"
              >
                <div>
                  <div className="font-display font-bold text-sm text-white">{em.name}</div>
                  <div className="text-[10px] font-mono uppercase text-amber-300">
                    {em.rarity} · {em.durationSec}s
                  </div>
                </div>
                <Sparkles className="w-4 h-4 text-amber-400" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
