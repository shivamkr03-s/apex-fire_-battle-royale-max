import React, { useState } from 'react';
import { Award, ShieldCheck, ThumbsUp, Trophy, X } from 'lucide-react';
import { OUTFIT_BUNDLES } from '../game/catalog';
import { getRankTierName } from '../game/rules';
import type { PlayerProfileState } from '../game/types';

interface ProfileModalProps {
  profile: PlayerProfileState;
  onClose: () => void;
  onRename: (name: string) => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ profile, onClose, onRename }) => {
  const [tab, setTab] = useState<'gallery' | 'overview' | 'history'>('gallery');
  const [nameInput, setNameInput] = useState(profile.name);

  const brTier = getRankTierName(profile.brRankPoints);
  const csTier = getRankTierName(profile.csRankPoints);
  const kd = (profile.stats.kills / Math.max(1, profile.stats.matches - profile.stats.wins)).toFixed(2);
  const hsRate = Math.round((profile.stats.headshots / Math.max(1, profile.stats.kills)) * 100);

  return (
    <div className="fixed inset-4 md:inset-10 z-40 bg-slate-950/96 border border-amber-500/60 flex flex-col pointer-events-auto shadow-2xl max-w-5xl mx-auto">
      {/* Banner Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 bg-gradient-to-r from-slate-900 via-amber-950/40 to-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-gradient-to-br from-amber-400 to-red-600 border-2 border-amber-200 flex items-center justify-center font-display font-bold text-2xl text-slate-950">
            {profile.level}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-display font-bold text-xl text-white">{profile.name}</span>
              <span className="text-xs font-mono bg-amber-500/20 text-amber-300 border border-amber-400/50 px-2 py-0.5">
                PRIME {profile.primeLevel}
              </span>
              <span className="text-xs font-mono bg-cyan-500/20 text-cyan-300 border border-cyan-400/50 px-2 py-0.5">
                {profile.veteranYears} YEARS
              </span>
            </div>
            <div className="text-xs text-slate-300 mt-1 flex items-center gap-4">
              <span>UID: {profile.uid}</span>
              <span>GUILD: {profile.guild}</span>
              <span className="flex items-center gap-1 text-amber-300">
                <ThumbsUp className="w-3.5 h-3.5" /> {profile.likes.toLocaleString()} Likes
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close Profile"
          className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 bg-slate-900/70">
        {[
          { id: 'gallery' as const, label: 'GALLERY & SHOWCASE' },
          { id: 'overview' as const, label: 'RANK & STATS' },
          { id: 'history' as const, label: 'MATCH HISTORY' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-5 py-2.5 text-xs font-display font-bold tracking-wider border-b-2 cursor-pointer ${
              tab === t.id ? 'border-amber-400 text-amber-300 bg-slate-900' : 'border-transparent text-slate-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {tab === 'gallery' && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-slate-900 border border-amber-500/40 p-3.5 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-mono text-slate-400">BR-RANKED SEASON 50</div>
                  <div className="font-display font-bold text-lg text-amber-400">{brTier}</div>
                  <div className="text-xs font-mono text-slate-300 tabular-nums">{profile.brRankPoints} RP</div>
                </div>
                <Trophy className="w-8 h-8 text-amber-400" />
              </div>
              <div className="bg-slate-900 border border-cyan-500/40 p-3.5 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-mono text-slate-400">CS-RANKED SEASON 36</div>
                  <div className="font-display font-bold text-lg text-cyan-400">{csTier}</div>
                  <div className="text-xs font-mono text-slate-300 tabular-nums">{profile.csRankPoints} RP</div>
                </div>
                <Award className="w-8 h-8 text-cyan-400" />
              </div>
            </div>

            <div>
              <div className="text-xs font-display font-bold text-slate-300 uppercase tracking-wider mb-2">
                {profile.showcaseOutfits.length} SHOWCASE COLLECTION OUTFITS
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {profile.showcaseOutfits.map((oid) => {
                  const bundle = OUTFIT_BUNDLES.find((b) => b.id === oid) || OUTFIT_BUNDLES[0];
                  return (
                    <div key={oid} className="bg-slate-900 border border-slate-800 p-3">
                      <div className="text-[10px] font-mono text-amber-400 uppercase">{bundle.collectionTag}</div>
                      <div className="font-display font-bold text-sm text-white mt-0.5">{bundle.name}</div>
                      <div className="flex gap-1 mt-2">
                        <span className="h-2 flex-1" style={{ backgroundColor: bundle.colors.top.primary }} />
                        <span className="h-2 flex-1" style={{ backgroundColor: bundle.colors.top.secondary }} />
                        <span className="h-2 flex-1" style={{ backgroundColor: bundle.colors.top.accent }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Rename Handle */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (nameInput.trim().length >= 2) onRename(nameInput.trim());
              }}
              className="flex items-center gap-2 pt-2 border-t border-slate-800"
            >
              <label htmlFor="profile-rename" className="text-xs font-mono text-slate-400">
                CALLSIGN:
              </label>
              <input
                id="profile-rename"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={24}
                className="bg-slate-900 border border-slate-700 px-3 py-1.5 text-sm text-white font-semibold flex-1 max-w-xs"
              />
              <button
                type="submit"
                className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs cursor-pointer"
              >
                UPDATE NAME
              </button>
            </form>
          </div>
        )}

        {tab === 'overview' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'MATCHES PLAYED', val: profile.stats.matches.toLocaleString() },
              { label: 'VICTORY WINS', val: profile.stats.wins.toLocaleString() },
              { label: 'ELIMINATIONS', val: profile.stats.kills.toLocaleString() },
              { label: 'K/D RATIO', val: kd },
              { label: 'HEADSHOT RATE', val: `${hsRate}%` },
              { label: 'TOTAL DAMAGE', val: profile.stats.totalDamage.toLocaleString() },
              { label: 'WIN RATE', val: Math.round(100*profile.stats.wins/Math.max(1,profile.stats.matches))+'%' },
              { label: 'ACCOUNT LEVEL', val: `LV.${profile.level}` },
            ].map((s) => (
              <div key={s.label} className="bg-slate-900 border border-slate-800 p-3.5">
                <div className="text-[11px] font-mono text-slate-400">{s.label}</div>
                <div className="font-display font-bold text-xl text-white mt-1 tabular-nums">{s.val}</div>
              </div>
            ))}
            <div className="col-span-full bg-emerald-950/40 border border-emerald-700/50 p-3 flex items-center gap-2 text-xs text-emerald-300">
              <ShieldCheck className="w-4 h-4" /> Local bot career · Online results are tracked separately.
            </div>
          </div>
        )}

        {tab === 'history' && (
          <div className="flex flex-col gap-2">
            {!profile.matchHistory.length && <p>Complete a bot match to start your history.</p>}
              {profile.matchHistory.map((m) => (
              <div
                key={m.id}
                className={`p-3 border flex flex-wrap items-center justify-between gap-2 ${
                  m.won ? 'bg-amber-500/10 border-amber-500/40' : 'bg-slate-900 border-slate-800'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className={`font-display font-bold text-sm ${m.won ? 'text-amber-400' : 'text-rose-400'}`}>
                      {m.won ? 'VICTORY!' : 'DEFEAT'}
                    </span>
                    <span className="text-xs font-mono text-white">{m.mode}</span>
                    <span className="text-xs text-slate-400">· {m.map}</span>
                  </div>
                  <div className="text-[11px] text-slate-400">{m.timestamp}{m.survivalSec!==undefined?` · ${Math.floor(m.survivalSec/60)}m ${m.survivalSec%60}s`:''}</div>
                </div>
                <div className="flex items-center gap-4 text-xs font-mono text-slate-200 tabular-nums">
                  <span>{m.kills} KILLS</span>
                  <span>{m.headshots} HS</span>
                  <span>{m.damage.toLocaleString()} DMG</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
