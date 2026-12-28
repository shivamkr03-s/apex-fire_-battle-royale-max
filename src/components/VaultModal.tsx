import {LobbyScene,type LobbyDisplayState} from '../game/three/LobbyScene';
import React,{useEffect,useRef,useState} from 'react';
import {Check,Eye,Play,RotateCcw,Search,Sparkles,Square,X,Maximize2,Minimize2} from 'lucide-react';
import {CHARACTERS,EMOTES,OUTFIT_BUNDLES,PETS,WEAPONS,type EmoteDef,type GraphicsPreset} from '../game/catalog';
import type {EmoteFrame} from '../game/animation/emotePlayback';
import type {PlayerProfileState} from '../game/types';
import {operatorPortrait} from '../game/portraitCatalog';
import './VaultModal.css';

import {loadPresets,persistPresets,type CosmeticPatch,type LoadoutKit as Kit} from '../game/lobby/loadoutPresets';
type Tab='outfits'|'characters'|'pets'|'emotes';
type Preview={patch:CosmeticPatch;name:string};
const TABS:ReadonlyArray<{id:Tab;label:string}>=[
  {id:'outfits',label:'Outfits'},{id:'characters',label:'Characters'},{id:'pets',label:'Pets'},{id:'emotes',label:'Emotes'}
];
interface VaultModalProps{
  profile:PlayerProfileState;
  graphicsPreset?:GraphicsPreset;
  resolutionScale?:number;
  onClose:()=>void;
  onEquip:(patch:CosmeticPatch)=>void;
  onPlayEmote:(emote:EmoteDef)=>void;
}
export const VaultModal:React.FC<VaultModalProps>=({profile,graphicsPreset='medium',resolutionScale,onClose,onEquip,onPlayEmote})=>{
  const [tab,setTab]=useState<Tab>('outfits');
  const [query,setQuery]=useState('');
  const [preview,setPreview]=useState<Preview|null>(null);
  const [focusStage,setFocusStage]=useState(false);
  const focusToggle=useRef<HTMLButtonElement>(null);
  const [frame,setFrame]=useState<EmoteFrame|null>(null);
  const [presets,setPresets]=useState(()=>loadPresets());
  const [notice,setNotice]=useState('');
  const mount=useRef<HTMLDivElement>(null),scene=useRef<LobbyScene|null>(null);
  const equipped:Kit={characterId:profile.equippedCharacterId,outfitId:profile.equippedOutfitId,weaponId:profile.equippedWeaponId,petId:profile.equippedPetId};
  const selected={...equipped,...preview?.patch};
  const display:LobbyDisplayState={...selected,evoLevel:profile.evoLevels[selected.weaponId]??7,squadMembers:[],graphicsPreset,resolutionScale};
  useEffect(()=>{
    if(!mount.current)return;
    const view=new LobbyScene(mount.current,display);
    view.observeEmote(setFrame);
    scene.current=view;
    return()=>{view.dispose();scene.current=null;};
  },[graphicsPreset,resolutionScale]);
  useEffect(()=>{
    scene.current?.updateDisplay(display);
  },[display.characterId,display.outfitId,display.petId,display.weaponId,display.evoLevel,display.graphicsPreset,display.resolutionScale]);
  useEffect(()=>{
    if(!focusStage)return;
    const exit=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();setFocusStage(false);focusToggle.current?.focus();}};
    window.addEventListener('keydown',exit,true);return()=>window.removeEventListener('keydown',exit,true);
  },[focusStage]);
  const matches=(...fields:(string|undefined)[])=>fields.filter(Boolean).join(' ').toLowerCase().includes(query.trim().toLowerCase());
  const outfitPriority=(id:string)=>id==='ember_vanguard'?3:id==='arctic_specter'?2:Number(id==='field_operator');
  const outfits=OUTFIT_BUNDLES.filter(b=>matches(b.name,b.rarity,b.collectionTag)).sort((a,b)=>outfitPriority(b.id)-outfitPriority(a.id));
  const heroes=CHARACTERS.filter(h=>matches(h.name,h.role,h.skillName,h.skillType));
  const pets=PETS.filter(p=>matches(p.name,p.species.replace('_',' ')));
  const emotes=EMOTES.filter(e=>matches(e.name,e.rarity,e.animType));
  const count=tab==='outfits'?outfits.length:tab==='characters'?heroes.length:tab==='pets'?pets.length:emotes.length;
  const total=tab==='outfits'?OUTFIT_BUNDLES.length:tab==='characters'?CHARACTERS.length:tab==='pets'?PETS.length:EMOTES.length;
  const equip=(patch:CosmeticPatch)=>{
    setPreview(null);scene.current?.stopEmote();onEquip(patch);setNotice('Loadout equipped.');
  };
  const inspect=(patch:CosmeticPatch,name:string)=>{
    scene.current?.stopEmote();setPreview({patch,name});setNotice('');
  };
  const selectTab=(next:Tab)=>{
    setTab(next);setQuery('');setNotice('');
    if(next!=='emotes')scene.current?.stopEmote();
  };
  function save(slot:string){
    const next={...presets,[slot]:equipped};
    setPresets(next);
    if(persistPresets(next))setNotice('Equipped loadout saved to Kit '+slot+'.');
    else setNotice('Kit saved for this session only. Storage unavailable.');
  }
  function play(emote:EmoteDef){
    scene.current?.triggerEmote(emote);
    onPlayEmote(emote);
    setNotice('');
  }
  const operator=CHARACTERS.find(x=>x.id===selected.characterId);
  const outfit=OUTFIT_BUNDLES.find(x=>x.id===selected.outfitId);
  const pet=PETS.find(x=>x.id===selected.petId);
  const card=(key:string,name:string,patch:CosmeticPatch,isEquipped:boolean,details:React.ReactNode,portraitId?:string)=>{
    const activePreview=preview?.name===name||preview?.name===name+' · Field uniform';
    const portrait=portraitId?operatorPortrait(portraitId):null;
    const armorArt=patch.outfitId==='ember_vanguard'?'/ember-vanguard-preview.jpg':patch.outfitId==='arctic_specter'?'/arctic-specter-preview.jpg':null;
    return <article key={key} className={'vault-card'+(isEquipped?' is-equipped':'')+(activePreview?' is-previewed':'')}>
      {armorArt&&<button type="button" className="vault-specter-art" aria-label={'Inspect '+name+' outfit'} onClick={()=>inspect(patch,name)}>
        <img src={armorArt} alt="" loading="lazy"/><span>NEW · ORIGINAL ARMOR</span></button>}
      {portrait&&<button type="button" className="vault-portrait" aria-label={'Inspect field uniform of '+name} onClick={()=>inspect({...patch,outfitId:'field_operator'},name+' · Field uniform')} style={{backgroundImage:'url('+portrait.url+')',backgroundPosition:portrait.position}}>
        <span className="vault-portrait-label">FIELD UNIFORM</span>{isEquipped&&<span className="vault-portrait-badge"><Check size={13}/> Equipped</span>}
      </button>}
      <button className="vault-card-main" type="button" aria-label={isEquipped?name+' equipped': 'Equip '+name} aria-pressed={isEquipped} onClick={()=>equip(patch)}>
        <div className="vault-card-title"><strong>{name}</strong>{isEquipped&&<Check size={16}/>}</div>
        {details}
        <span className="vault-card-action">{isEquipped?'EQUIPPED':'EQUIP'}</span>
      </button>
      <button type="button" className="vault-preview-btn" aria-label={'Preview '+name} aria-pressed={activePreview} onClick={()=>inspect(patch,name)}><Eye size={15}/> <span>Preview</span></button>
    </article>;
  };
  return <div className={'vault-shell'+(focusStage?' is-showcase-focused':'')} role="dialog" aria-modal="true" aria-label="Vault and character collection">
    <section className="vault-stage" aria-label="Interactive 3D collection preview">
      <div ref={mount} className="vault-render"/>
      <div className="vault-stage-top">
        <span className="vault-live"><i/> {preview?'PREVIEW ONLY':'LIVE LOADOUT'}</span>
        <div className="vault-stage-tools">
          <span className="vault-view-hint">3D SHOWCASE</span>
          <button type="button" ref={focusToggle} className="vault-expand" aria-label={focusStage?'Exit full-screen showcase':'Expand 3D showcase'} aria-pressed={focusStage} onClick={()=>setFocusStage(v=>!v)}>
            {focusStage?<Minimize2 size={16}/>:<Maximize2 size={16}/>}<span>{focusStage?'Exit':'Expand'}</span>
          </button>
        </div>
      </div>
      <div className="vault-stage-bottom">
        <div className="vault-stage-name">
          <span>{preview?'INSPECTING':tab==='emotes'&&frame?'NOW PLAYING':'EQUIPPED'}</span>
          <strong>{preview?.name??(tab==='emotes'&&frame?frame.emote.name:operator?.name??'Operator')}</strong>
          <small>{!preview&&tab==='pets'?pet?.name:!preview&&tab!=='emotes'?outfit?.name:preview?'No profile changes until Equip': ''}</small>{tab==='characters'&&operator&&<div className="vault-operator-detail"><b>{operator.title} · {operator.role}</b><span>{operator.skillName} · {operator.skillType}</span><p>{operator.skillDesc}</p></div>}
        </div>
        {frame&&<div className="vault-emote-status">
          <span>{frame.emote.name} · {frame.ending?'Finishing':Math.max(0,frame.emote.durationSec-frame.elapsed).toFixed(1)+'s'}</span>
          <progress max={1} value={frame.phase} aria-label="Emote playback progress"/>
          <button type="button" aria-label="Stop emote" onClick={()=>scene.current?.stopEmote()}><Square size={13}/> Stop</button>
        </div>}
        {preview&&<div className="vault-stage-actions">
          <button type="button" className="vault-primary" onClick={()=>equip(preview.patch)}><Check size={14}/> Equip preview</button>
          <button type="button" onClick={()=>{setPreview(null);setNotice('Returned to equipped loadout.');}}><RotateCcw size={14}/> Reset</button>
        </div>}
        <div className="vault-view-controls">
          {['Front','Back','Portrait'].map((label,i)=><button key={label} type="button" onClick={()=>scene.current?.inspect(i===1?Math.PI:0,i===2?1:0)}>{label}</button>)}
        </div>
      </div>
    </section>
    <section className="vault-panel">
      <header className="vault-header">
        <div><div className="vault-kicker">OPERATOR COLLECTION</div><h2>Vault</h2><p>Drag to rotate · Pinch / scroll to zoom</p></div>
        <button type="button" onClick={onClose} aria-label="Close Vault" className="vault-close"><X size={20}/></button>
      </header>
      <nav className="vault-tabs" aria-label="Collection categories">
        {TABS.map(t=><button type="button" key={t.id} aria-pressed={tab===t.id} className={tab===t.id?'active':''} onClick={()=>selectTab(t.id)}>{t.label}</button>)}
      </nav>
      <div className="vault-tools">
        <label className="vault-search"><Search size={16}/><input aria-label="Search collection" placeholder="Search collection" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" className="vault-clear" aria-label="Clear search" onClick={()=>setQuery('')}><X size={14}/></button>}</label>
        <div className="vault-kit-list" aria-label="Saved loadout kits">
          {['1','2','3'].map(slot=><div className="vault-kit" key={slot}>
            <button type="button" disabled={!presets[slot]} onClick={()=>equip(presets[slot])} aria-label={'Load Kit '+slot}>Kit {slot}</button>
            <button type="button" onClick={()=>save(slot)} aria-label={'Save equipped loadout to Kit '+slot}>Save</button>
          </div>)}
        </div>
        <div className="vault-count"><span>{count} / {total} {tab}</span><span aria-live="polite">{notice||'Preview without changing your loadout'}</span></div>
      </div>
      <div className={'vault-items'+(tab==='characters'?' vault-character-cards':'')}>
        {count===0&&<div className="vault-empty"><Search size={26}/><strong>No matches</strong><p>Try a shorter name or a different category.</p><button type="button" onClick={()=>setQuery('')}>Clear search</button></div>}
        {tab==='outfits'&&outfits.map(bundle=>card(bundle.id,bundle.name,{outfitId:bundle.id},equipped.outfitId===bundle.id,<><span className={'vault-rarity rarity-'+bundle.rarity}>{bundle.rarity}</span><small>{bundle.collectionTag}{bundle.firstEditionCode?' · '+bundle.firstEditionCode:''}</small><div className="vault-swatches">{[bundle.colors.top.primary,bundle.colors.top.secondary,bundle.colors.top.accent].map((color,i)=><span key={i} style={{background:color}}/>)}</div></>))}
        {tab==='characters'&&heroes.map(hero=>card(hero.id,hero.name,{characterId:hero.id},equipped.characterId===hero.id,<><span className="vault-role">{hero.role} · {hero.skillName}</span><small>{hero.title}</small></>,hero.id))}
        {tab==='pets'&&pets.map(p=>card(p.id,p.name,{petId:p.id},equipped.petId===p.id,<><small>{p.species.replace('_',' ')} companion</small><div className="vault-swatches"><span style={{background:p.primaryColor}}/><span style={{background:p.accentColor}}/></div></>))}
        {tab==='emotes'&&emotes.map(em=><button type="button" key={em.id} onClick={()=>play(em)}
          className={'vault-emote-card'+(frame?.emote.id===em.id?' playing':'')} aria-label={'Play '+em.name}>
          <span className="vault-emote-mark" style={{borderColor:em.auraColor,color:em.auraColor}}><Sparkles size={20}/></span>
          <span><strong>{em.name}</strong><small>{em.rarity} · {em.durationSec}s</small></span>
          <Play size={16} className="vault-emote-play"/>
        </button>)}
      </div>
    </section>
  </div>;
};
