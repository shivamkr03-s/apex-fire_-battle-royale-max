import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Crown, Gift, Sparkles, X } from 'lucide-react';
import {refreshMembership} from '../game/profile';
import {exchangeReview,missionBoard,progressionReceipt,type ExchangeAction,type ExchangeTier,type MissionFilter} from '../game/missionBoard';
import type { PlayerProfileState } from '../game/types';

interface StoreModalProps {
  profile: PlayerProfileState;
  initialTab?: 'store' | 'missions';
  onClose: () => void;
  onMembershipAction: (tier: 'weekly' | 'monthly' | 'gift_m500' | 'daily') => void;
  onClaimMission: (missionId: string) => void;
  onClaimAll?:()=>void;
}

export const StoreModal: React.FC<StoreModalProps> = ({
  profile,
  initialTab = 'store',
  onClose,
  onMembershipAction,
  onClaimMission,onClaimAll,
}) => {
  const [tab, setTab] = useState<'store' | 'missions'>(initialTab);
  const daily=profile.daily===new Date().toDateString();
  const days=refreshMembership(profile);
  const [filter,setFilter]=useState<MissionFilter>('all');
  const board=missionBoard(profile,Date.now(),filter);
  const [offer,setOffer]=useState<ExchangeTier|null>(null);
  const [pending,setPending]=useState<{before:PlayerProfileState;action:ExchangeAction}|null>(null);
  const [notice,setNotice]=useState('');
  useEffect(()=>{setTab(initialTab);setOffer(null);},[initialTab]);
  useEffect(()=>{if(pending){setNotice(progressionReceipt(pending.before,profile,pending.action));setPending(null);}},[pending,profile]);
  const action=(tier:ExchangeTier|'gift_m500'|'daily')=>{setPending({before:profile,action:tier});onMembershipAction(tier);};
  const claim=(id:string)=>{setPending({before:profile,action:'claim'});onClaimMission(id);};
  const claimAll=()=>{if(onClaimAll&&board.ready){setPending({before:profile,action:'claim'});onClaimAll();}};

  return (
    <section role="dialog" aria-label="Quartermaster exchange and missions" className="store-board fixed inset-4 md:inset-10 z-40 bg-slate-950/96 border border-amber-500/60 flex flex-col pointer-events-auto shadow-2xl max-w-4xl mx-auto">
      <div className="flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <Crown className="w-5 h-5 text-amber-400" />
          <div className="font-display font-bold text-lg text-white tracking-wider">
            QUARTERMASTER EXCHANGE
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Store"
          className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="exchange-summary"><span>LOCAL GAME CURRENCY · NO REAL PAYMENTS</span><strong>◈ {profile.gold.toLocaleString()} gold</strong><strong>◆ {profile.diamonds.toLocaleString()} diamonds</strong></div>
      <div className="flex border-b border-slate-800 bg-slate-900/70">
        <button
          type="button"
          aria-pressed={tab==='store'} onClick={() => setTab('store')}
          className={`px-6 py-2.5 text-xs font-display font-bold tracking-wider border-b-2 cursor-pointer ${
            tab === 'store' ? 'border-amber-400 text-amber-300 bg-slate-900' : 'border-transparent text-slate-400'
          }`}
        >
          PRIME MEMBERSHIP & GIFTS
        </button>
        <button
          type="button"
          aria-pressed={tab==='missions'} onClick={() => {setTab('missions');setOffer(null);}}
          className={`px-6 py-2.5 text-xs font-display font-bold tracking-wider border-b-2 cursor-pointer ${
            tab === 'missions' ? 'border-amber-400 text-amber-300 bg-slate-900' : 'border-transparent text-slate-400'
          }`}
        >
          DAILY & CAREER MISSIONS
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 exchange-content">
        {notice&&<p className="exchange-notice" role="status">{notice}</p>}
        {tab === 'store' ? (
          <>
          {offer&&<ExchangeReview profile={profile} tier={offer} onCancel={()=>setOffer(null)} onConfirm={()=>{action(offer);setOffer(null);}}/>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Weekly & Monthly Membership Cards (matched to video!) */}
            <div className="bg-slate-900 border border-amber-500/40 p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-amber-400 uppercase">WEEKLY MEMBERSHIP</span>
                  <span className="text-xs font-mono text-emerald-400 tabular-nums">
                    {days.weeklyDaysLeft>0?`ACTIVE · ${days.weeklyDaysLeft}D LEFT`:'AVAILABLE'}
                  </span>
                </div>
                <div className="font-display font-bold text-xl text-white mt-1">
                  Weekly Prime Vault
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  Trade 1,000 local gold for 200 diamonds and seven membership days.
                </p>
              </div>
              <button
                type="button"
                disabled={profile.gold<1000||!!pending} onClick={()=>setOffer('weekly')}
                className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm tracking-wider cursor-pointer"
              >
                REVIEW EXCHANGE 1,000 GOLD · +200 ◆
              </button>
            </div>

            <div className="bg-slate-900 border border-cyan-500/40 p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-cyan-400 uppercase">MONTHLY MEMBERSHIP</span>
                  <span className="text-xs font-mono text-emerald-400 tabular-nums">
                    {days.monthlyDaysLeft>0?`ACTIVE · ${days.monthlyDaysLeft}D LEFT`:'AVAILABLE'}
                  </span>
                </div>
                <div className="font-display font-bold text-xl text-white mt-1">
                  S-VIP Monthly Elite
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  Trade 4,500 local gold for 1,000 diamonds and 30 membership days.
                </p>
              </div>
              <button
                type="button"
                disabled={profile.gold<4500||!!pending} onClick={()=>setOffer('monthly')}
                className="w-full py-2.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold text-sm tracking-wider cursor-pointer"
              >
                REVIEW EXCHANGE 4,500 GOLD · +1,000 ◆
              </button>
            </div>

            {/* Prime Gift: M500 Seahorse */}
            <div className="bg-slate-900 border border-sky-500/50 p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono bg-sky-950 text-sky-300 border border-sky-600 px-1.5 py-0.5">
                    COLLECTION SPOTLIGHT
                  </span>
                  <div className="font-display font-bold text-lg text-white mt-1.5">M500 — Seahorse Prime</div>
                  <p className="text-xs text-slate-300 mt-1">
                    Original aquatic-inspired cosmetic already available in the Armory. Equip it without spending currency.
                  </p>
                </div>
                <Gift className="w-6 h-6 text-sky-400 shrink-0" />
              </div>
              <button
                type="button"
                disabled={profile.equippedWeaponId==='m500_seahorse'} onClick={()=>action('gift_m500')}
                className="w-full py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-sm tracking-wider cursor-pointer"
              >
                {profile.equippedWeaponId==='m500_seahorse'?'EQUIPPED':'EQUIP FREE'}
              </button>
            </div>

            {/* Luck Royale Quick Draw */}
            <div className="bg-slate-900 border border-purple-500/50 p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-purple-300 text-xs font-mono">
                  <Sparkles className="w-4 h-4" /> DAILY SUPPLIES
                </div>
                <div className="font-display font-bold text-lg text-white mt-1">
                  Field allowance
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  {daily?'Collected today. Come back tomorrow.':'Claim 500 gold once per day.'}
                </p>
              </div>
              <button
                type="button"
                disabled={daily} onClick={()=>action('daily')}
                className="w-full py-2.5 bg-purple-600 hover:bg-purple-500 text-white font-display font-bold text-sm tracking-wider cursor-pointer"
              >
                {daily?'COLLECTED':'CLAIM 500 GOLD'}
              </button>
            </div>
          </div></>
        ) : (
          <div className="flex flex-col gap-2.5">
            <MissionOverview board={board} onClaimAll={onClaimAll?claimAll:undefined}/>
            <div className="mission-filters" aria-label="Mission filters">{(['all','ready','progress','claimed'] as const).map(f=><button type="button" key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{({all:'All',ready:'Ready',progress:'In progress',claimed:'Claimed'})[f]}</button>)}</div>
            {!board.daily.length&&!board.career.length&&<p className="mission-empty">No missions in this view. Try All.</p>}
            {([['Daily challenges',board.daily],['Career milestones',board.career]] as const).map(([title,items])=>items.length>0&&<section className="mission-group" key={title}><h3>{title}</h3>{items.map((m) => {
              const ready = !m.claimed && m.progress >= m.target;
              return (
                <div
                  key={m.id}
                  className="bg-slate-900 border border-slate-800 p-3.5 flex items-center justify-between gap-4"
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] font-mono text-cyan-300 uppercase">{m.id.startsWith('daily_')?'DAILY CHALLENGE':'CAREER CHALLENGE'}</div><div className="font-display font-bold text-sm text-white">{m.title}</div>
                    <div className="text-xs text-amber-300 font-mono mt-0.5">
                      Reward: +{m.rewardGold} Gold · +{m.rewardXp} XP ({m.progress}/{m.target})
                    </div>
                    <div className="exchange-progress" role="progressbar" aria-label={m.title} aria-valuemin={0} aria-valuemax={m.target} aria-valuenow={m.progress}><div style={{width:Math.min(100,100*m.progress/Math.max(1,m.target))+'%'}}/></div>
                  </div>
                  {m.claimed ? (
                    <span className="flex items-center gap-1 text-xs font-mono text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" /> CLAIMED
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => claim(m.id)}
                      className={`px-4 py-2 text-xs font-display font-bold tracking-wider cursor-pointer border ${
                        ready
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'
                      }`}
                    >
                      {ready ? 'CLAIM' : 'IN PROGRESS'}
                    </button>
                  )}
                </div>
              );
            })}</section>)}
            <div className="mt-2 p-3 bg-slate-900/70 border border-slate-800 flex items-center gap-2 text-xs text-slate-300">
              <Award className="w-4 h-4 text-amber-400" />
              Complete Clash Squad & Battle Royale matches to advance missions automatically.
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export function ExchangeReview({profile,tier,onConfirm,onCancel}:{profile:PlayerProfileState;tier:ExchangeTier;onConfirm:()=>void;onCancel:()=>void}){
 const review=exchangeReview(profile,tier);
 return <section className="exchange-review" aria-label="Review local gold exchange"><div><span>LOCAL CURRENCY REVIEW</span><h3>{review.label}</h3><p>{review.cost.toLocaleString()} gold → {review.diamonds.toLocaleString()} diamonds + {review.days} membership days</p></div>
 <div className="exchange-projection"><span>Gold after <strong>{review.affordable?review.remainingGold.toLocaleString():'Insufficient'}</strong></span><span>Diamonds after <strong>{review.affordable?review.remainingDiamonds.toLocaleString():'—'}</strong></span></div>
 <div className="exchange-review-actions"><button type="button" onClick={onCancel}>Cancel</button><button type="button" onClick={onConfirm} disabled={!review.affordable}>Confirm local exchange</button></div><small>No real payment or subscription is involved.</small></section>;
}
export function MissionOverview({board,onClaimAll}:{board:ReturnType<typeof missionBoard>;onClaimAll?:()=>void}){
 return <section className="mission-overview" aria-label="Local mission progress"><div><span>FIELD JOURNAL · LOCAL PROGRESS</span><h3>{board.claimed} / {board.total} claimed</h3><p>{board.ready} ready · {board.rewardGold.toLocaleString()} gold + {board.rewardXp.toLocaleString()} XP available</p></div>{onClaimAll&&<button type="button" onClick={onClaimAll} disabled={board.ready===0}>Claim all ready ({board.ready})</button>}<small>Daily challenges reset on the next local calendar day. Career milestones remain.</small></section>;
}
