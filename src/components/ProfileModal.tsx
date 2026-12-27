import React,{useState} from 'react';
import {Activity,Award,Check,ShieldCheck,ThumbsUp,Trophy,X} from 'lucide-react';
import {OUTFIT_BUNDLES} from '../game/catalog';
import type {PlayerProfileState} from '../game/types';
import {careerSummary,countFormat,decimalFormat,historyFilter,percentFormat,type CareerHistoryFilter} from '../game/careerPresentation';
import {CareerMatchRow,CareerRankCard,CareerXp,LocalCareerNotice} from './CareerPresentation';

interface ProfileModalProps{
  profile:PlayerProfileState;
  onClose:()=>void;
  onRename:(name:string)=>void;
  initialTab?:'gallery'|'overview'|'history';
}
const tabs=[{id:'overview',label:'CAREER'},{id:'gallery',label:'COLLECTION'},{id:'history',label:'MATCH HISTORY'}] as const;
const historyTabs=[{id:'all',label:'All'},{id:'br',label:'BR'},{id:'cs',label:'CS'},{id:'other',label:'Other'}] as const;

export const ProfileModal:React.FC<ProfileModalProps>=({profile,onClose,onRename,initialTab='overview'})=>{
  const [tab,setTab]=useState(initialTab);
  const [nameInput,setNameInput]=useState(profile.name);
  const [nameNotice,setNameNotice]=useState('');
  const [filter,setFilter]=useState<CareerHistoryFilter>('all');
  const stats=careerSummary(profile);
  const matches=historyFilter(profile.matchHistory,filter);
  const overviewStats=[
    ['MATCHES PLAYED',countFormat(stats.matches)],['VICTORIES',countFormat(stats.wins)],
    ['WIN RATE',percentFormat(stats.winRate)],['ELIMINATIONS',countFormat(stats.kills)],
    ['ELIMS / MATCH',decimalFormat(stats.killsPerMatch)],['HEADSHOT SHARE',percentFormat(stats.headshotShare)],
    ['TOTAL DAMAGE',countFormat(stats.damage)],['DAMAGE / MATCH',decimalFormat(stats.damagePerMatch)]
  ];
  return <div className="career-shell" role="dialog" aria-modal="true" aria-label="Local player career and collection">
    <header className="career-header">
      <div className="career-profile-crest"><Award size={35}/><strong>{profile.level}</strong></div>
      <div className="career-identity"><span>COASTAL COMMAND · PLAYER DOSSIER</span><h2>{profile.name}</h2><div className="career-identity-badges"><span>PRIME {profile.primeLevel}</span><span>{profile.veteranYears} YEARS</span><span><ThumbsUp size={11}/> {countFormat(profile.likes)}</span></div>
      <p>UID {profile.uid} <i/> {profile.guild}</p></div>
      <button type="button" aria-label="Close Profile" className="career-close" onClick={onClose}><X size={20}/></button>
      <CareerXp profile={profile}/>
    </header>
    <nav className="career-tabs" aria-label="Profile sections">
      {tabs.map(t=><button type="button" key={t.id} aria-pressed={tab===t.id} className={tab===t.id?'active':''} onClick={()=>setTab(t.id)}>{t.label}</button>)}
    </nav>
    <main className="career-content">
      <LocalCareerNotice/>
      {tab==='overview'&&<>
        <section className="career-section">
          <div className="career-section-title"><div><span>PERSONAL PROGRESSION</span><h3>Local rank career</h3></div><ShieldCheck size={19}/></div>
          <div className="career-ranks"><CareerRankCard mode="BR" points={profile.brRankPoints}/><CareerRankCard mode="CS" points={profile.csRankPoints}/></div>
        </section>
        <section className="career-section">
          <div className="career-section-title"><div><span>LIFETIME LOCAL MATCHES</span><h3>Career performance</h3></div><Activity size={19}/></div>
          <div className="career-stat-grid">{overviewStats.map(([label,value])=><article key={label}><span>{label}</span><strong>{value}</strong></article>)}</div>
          <p className="career-footnote">Headshot share uses recorded eliminations. Deaths are not recorded, so no K/D estimate is displayed.</p>
        </section>
        <section className="career-section">
          <div className="career-section-title"><div><span>RETAINED HISTORY</span><h3>Recent form</h3></div><button type="button" className="career-link" onClick={()=>setTab('history')}>View history →</button></div>
          {stats.recentCount?<div className="career-form"><div><strong>{stats.recentWins} / {stats.recentCount}</strong><span> recent victories</span></div><div className="career-form-pips" aria-label={stats.recentWins+' victories in '+stats.recentCount+' recent local matches'}>
            {profile.matchHistory.slice().reverse().map((m,i)=><i key={m.id+'-'+i} className={m.won?'won':'lost'} title={modeLabelForTitle(m.mode)+' · '+(m.won?'Victory':'Match complete')}>{m.won?'W':'•'}</i>)}
          </div></div>:<div className="career-empty-form"><Trophy size={22}/><p>Complete your first local match to start tracking your progress.</p></div>}
        </section>
        <form className="career-rename" onSubmit={e=>{e.preventDefault();const name=nameInput.trim();if(name.length>=2){onRename(name);setNameNotice('Callsign updated.');}}}>
          <div><strong>OPERATOR CALLSIGN</strong><small aria-live="polite">{nameNotice||'Local profile name'}</small></div>
          <label><span className="career-sr-only">Callsign</span><input id="profile-rename" aria-label="Profile callsign" value={nameInput} onChange={e=>{setNameInput(e.target.value);setNameNotice('');}} maxLength={24}/></label>
          <button type="submit" disabled={nameInput.trim().length<2||nameInput.trim()===profile.name}>UPDATE NAME</button>
        </form>
      </>}
      {tab==='gallery'&&<section className="career-section">
        <div className="career-section-title"><div><span>YOUR SAVED SHOWCASE</span><h3>Collection gallery</h3></div><span>{profile.showcaseOutfits.length} outfits</span></div>
        <p className="career-footnote">Your existing saved showcase. Equip and inspect cosmetics from the Vault.</p>
        <div className="career-gallery">
          {profile.showcaseOutfits.map(oid=>{
            const item=OUTFIT_BUNDLES.find(o=>o.id===oid);
            if(!item)return null;
            return <article key={oid} style={{'--career-skin':item.colors.top.accent} as React.CSSProperties}>
              <div><span>{item.rarity} · {item.collectionTag}</span>{profile.equippedOutfitId===oid&&<span className="career-equipped"><Check size={12}/> EQUIPPED</span>}</div>
              <strong>{item.name}</strong>
              <div className="career-gallery-swatches">{[item.colors.top.primary,item.colors.top.secondary,item.colors.top.accent].map((color,i)=><i key={i} style={{background:color}}/>)}</div>
            </article>;
          })}
          {!profile.showcaseOutfits.length&&<p>No saved showcase outfits yet.</p>}
        </div>
      </section>}
      {tab==='history'&&<section className="career-section">
        <div className="career-section-title"><div><span>YOUR LAST {profile.matchHistory.length} SAVED MATCHES</span><h3>Match history</h3></div><span>{matches.length} shown</span></div>
        <div className="career-history-filters" aria-label="Filter match history">{historyTabs.map(t=><button type="button" key={t.id} aria-pressed={filter===t.id} onClick={()=>setFilter(t.id)}>{t.label}</button>)}</div>
        {matches.length?matches.map((match,i)=><CareerMatchRow key={match.id+'-'+i} record={match}/>):<div className="career-empty-form"><Trophy size={25}/><p>{profile.matchHistory.length?'No saved matches for this filter.':'Complete a local bot match to start your history.'}</p></div>}
        <p className="career-footnote">Only retained local matches are shown. Older records without recorded rewards or rank changes do not invent those values.</p>
      </section>}
    </main>
  </div>;
};
function modeLabelForTitle(mode:string){return mode.replaceAll('_',' ').replaceAll('-',' ');}
