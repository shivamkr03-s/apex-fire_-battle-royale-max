import React,{useEffect,useRef,useState} from 'react';
import {Check,Eye,Gem,Pause,Play,RotateCcw,Search,Sparkles,X,Zap} from 'lucide-react';
import {WEAPONS,type GraphicsPreset,type WeaponDef} from '../game/catalog';
import {getEvoUpgradeCost} from '../game/rules';
import {armoryLevels,cosmeticFinishLabel,filterArmory,type ArmoryFilter} from '../game/armoryCollection';
import {WeaponPreviewScene} from '../game/three/WeaponPreviewScene';
import type {PlayerProfileState} from '../game/types';
import './ArmoryModal.css';

interface ArmoryModalProps{
  profile:PlayerProfileState;
  graphicsPreset:GraphicsPreset;
  resolutionScale?:number;
  onClose:()=>void;
  onEquipWeapon:(weaponId:string)=>void;
  onUpgradeEvo:(weaponId:string)=>void;
}
const CATEGORIES:ReadonlyArray<{id:ArmoryFilter;label:string}>=[
  {id:'all',label:'All'},{id:'evo',label:'Evo'},{id:'rifle',label:'Rifle'},
  {id:'marksman',label:'Marksman'},{id:'smg',label:'SMG'},{id:'shotgun',label:'Shotgun'},
  {id:'sniper',label:'Sniper'},{id:'pistol',label:'Pistol'},{id:'melee',label:'Melee'}
];
export const ArmoryModal:React.FC<ArmoryModalProps>=({profile,graphicsPreset,resolutionScale,onClose,onEquipWeapon,onUpgradeEvo})=>{
  const [category,setCategory]=useState<ArmoryFilter>('all');
  const [query,setQuery]=useState('');
  const [selectedId,setSelectedId]=useState(profile.equippedWeaponId);
  const [previewOverride,setPreviewOverride]=useState<number|null>(null);
  const [autoRotate,setAutoRotate]=useState(()=>typeof window==='undefined'||!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const mount=useRef<HTMLDivElement|null>(null),scene=useRef<WeaponPreviewScene|null>(null);
  const item:WeaponDef=WEAPONS.find(w=>w.id===selectedId)??WEAPONS[0];
  const equipped=profile.equippedWeaponId===item.id;
  const levels=armoryLevels(item,profile.evoLevels[item.id],previewOverride);
  const upgradeCost=getEvoUpgradeCost(levels.current);
  const canUpgrade=item.isEvo&&levels.current<levels.max&&profile.diamonds>=upgradeCost;
  const collection=filterArmory(WEAPONS,category,query);
  const total=filterArmory(WEAPONS,category).length;
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    if(!mount.current)return;
    const preview=new WeaponPreviewScene(mount.current,item,levels.inspected,graphicsPreset,resolutionScale);
    scene.current=preview;
    return()=>{preview.dispose();scene.current=null;};
  },[graphicsPreset,resolutionScale]);
  useEffect(()=>{scene.current?.setWeapon(item,levels.inspected);},[item,levels.inspected]);
  useEffect(()=>{scene.current?.setAutoRotate(autoRotate);},[autoRotate,graphicsPreset,resolutionScale]);

  function inspect(id:string){
    setSelectedId(id);setPreviewOverride(null);setNotice('');
  }
  function resetSelection(){
    inspect(profile.equippedWeaponId);setCategory('all');setQuery('');
    setNotice('Showing your currently equipped collection item.');
  }
  function camera(mode:'face'|'angle'|'detail'){
    setAutoRotate(false);scene.current?.setAutoRotate(false);scene.current?.inspect(mode);
  }
  function equip(){
    if(equipped)return;
    onEquipWeapon(item.id);
    setNotice('Equipped using your owned evolution level.');
  }
  function upgrade(){
    if(!canUpgrade)return;
    onUpgradeEvo(item.id);
    // One explicit, existing in-game upgrade. A temporary preview override
    // never writes any balance, evolution or equipped ID to the profile.
    setPreviewOverride(null);
    setNotice('Upgrade requested for the current owned level.');
  }
  const palette=[item.primaryColor,item.secondaryColor,item.glowColor];
  const stats=[
    {label:'DAMAGE',value:item.damage,max:160},{label:'FIRE RATE',value:Math.round(item.fireRate*7),max:100},
    {label:'RANGE',value:item.range,max:140},{label:'ACCURACY',value:item.accuracy,max:100},
    {label:'ARMOR PEN',value:Math.round(item.armorPen*100),max:100},{label:'MAGAZINE',value:item.magSize,max:60}
  ];
  return <div className="armory-shell" role="dialog" aria-modal="true" aria-label="Armory collection">
    <button type="button" className="armory-close" onClick={onClose} aria-label="Close Armory"><X size={20}/></button>
    <section className="armory-showcase" aria-label="Interactive 3D collector showcase" style={{'--armory-skin':item.glowColor} as React.CSSProperties}>
      <div className="armory-stage">
        <div ref={mount} className="armory-render"/>
        <div className="armory-stage-top">
          <span className="armory-live"><i/>{levels.previewOnly||!equipped?'PREVIEW ONLY':'EQUIPPED'}</span>
          <span className="armory-stage-badge">LIVE 3D</span>
        </div>
        <div className="armory-stage-bottom">
          <span>Drag · Pinch / scroll</span>
          <div className="armory-view-controls">
            <button type="button" onClick={()=>camera('face')} aria-label="Side showcase view">Side</button>
            <button type="button" onClick={()=>camera('angle')} aria-label="Angle showcase view">Angle</button>
            <button type="button" onClick={()=>camera('detail')} aria-label="Close showcase view">Detail</button>
            <button type="button" aria-label="Reset showcase camera" onClick={()=>{scene.current?.resetView();}}><RotateCcw size={13}/></button>
            <button type="button" aria-label={autoRotate?'Pause showcase rotation':'Play showcase rotation'} aria-pressed={autoRotate} onClick={()=>setAutoRotate(v=>!v)}>{autoRotate?<Pause size={13}/>:<Play size={13}/>}</button>
          </div>
        </div>
      </div>
      <div className="armory-inspector">
        <div className="armory-inspector-top">
          <div className="armory-item-heading">
            <span className={'armory-rarity rarity-'+item.rarity}>{item.rarity} · {item.isEvo?'Evolution':'Collection'}</span>
            <h2>{item.skinName}</h2>
            <p>{item.name} · {cosmeticFinishLabel(item)}</p>
          </div>
          <div className="armory-swatches" aria-label="Cosmetic color palette">{palette.map((color,i)=><i key={i} style={{background:color}}/>)}</div>
        </div>
        {item.unlockNote&&<p className="armory-note"><Sparkles size={13}/>{item.unlockNote}</p>}
        {item.isEvo&&<div className="armory-evo">
          <div><strong>OWNED LV. {levels.current}</strong><span>PREVIEW LV. {levels.inspected} / {levels.max}</span></div>
          <input type="range" min={1} max={levels.max} step={1} value={levels.inspected} aria-label="Preview evolution level" onChange={e=>setPreviewOverride(Number(e.target.value))}/>
          <p>{levels.previewOnly?'Preview only · no currency spent':'Try every cosmetic evolution without spending in-game diamonds'}</p>
        </div>}
        <div className="armory-action-row">
          <button type="button" className="armory-equip" disabled={equipped} onClick={equip} aria-label={equipped?'Equipped in lobby':'Equip weapon '+item.skinName}>
            {equipped?<Check size={16}/>:<Eye size={16}/>} {equipped?'EQUIPPED IN LOBBY':'EQUIP WEAPON'}
          </button>
          {item.isEvo&&levels.current<levels.max&&<button type="button" className="armory-upgrade" disabled={!canUpgrade} onClick={upgrade}>
            <Zap size={14}/> Upgrade owned Lv.{levels.current+1} · {upgradeCost} ◆
          </button>}
          {levels.previewOnly&&<button type="button" className="armory-reset-preview" onClick={()=>setPreviewOverride(null)} aria-label="Reset preview to owned level"><RotateCcw size={13}/> Owned</button>}
        </div>
        <div className="armory-inspector-status" aria-live="polite">{notice||(levels.previewOnly?'Equipping uses the owned level, not this temporary preview.':equipped?'Your equipped collection item.':'Inspect first. Your loadout changes only when you Equip.')}</div>
        <details className="armory-game-values">
          <summary>In-game attributes <small>Fictional game values</small></summary>
          <div className="armory-stats">
            {stats.map(stat=><div key={stat.label}><span>{stat.label}</span><strong>{stat.value}</strong><i><b style={{width:Math.min(100,Math.max(0,stat.value/stat.max*100))+'%'}}/></i></div>)}
          </div>
        </details>
      </div>
    </section>
    <section className="armory-panel">
      <header className="armory-header">
        <div><span>COASTAL COMMAND COLLECTION</span><h2>Armory</h2><p>Collector finishes & cosmetic evolution</p></div>
        <div className="armory-header-actions"><div className="armory-balance" aria-label="In-game diamonds"><Gem size={15}/><strong>{profile.diamonds.toLocaleString()}</strong></div></div>
      </header>
      <nav className="armory-tabs" aria-label="Armory categories">
        {CATEGORIES.map(c=><button type="button" key={c.id} aria-pressed={category===c.id} className={category===c.id?'active':''} onClick={()=>{setCategory(c.id);setQuery('');setNotice('');}}>{c.label}</button>)}
      </nav>
      <div className="armory-tools">
        <label className="armory-search"><Search size={16}/><input aria-label="Search armory" placeholder="Search names, rarity or finish" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" aria-label="Clear armory search" onClick={()=>setQuery('')}><X size={14}/></button>}</label>
        <div className="armory-count"><strong>{collection.length} / {total} COLLECTION ITEMS</strong><button type="button" onClick={resetSelection}><RotateCcw size={12}/> Show equipped</button></div>
      </div>
      <div className="armory-grid">
        {collection.length===0&&<div className="armory-empty"><Search size={24}/><strong>No matches</strong><p>Try a shorter name or another category.</p><button type="button" onClick={()=>setQuery('')}>Clear search</button></div>}
        {collection.map(w=>{
          const selected=w.id===item.id,isEquipped=profile.equippedWeaponId===w.id;
          return <button type="button" key={w.id} className={'armory-card'+(selected?' selected':'')+(isEquipped?' equipped':'')} aria-pressed={selected} aria-label={'Preview '+w.name+' '+w.skinName} onClick={()=>inspect(w.id)} style={{'--armory-card-skin':w.glowColor} as React.CSSProperties}>
            <span className="armory-card-kicker"><span className={'armory-rarity rarity-'+w.rarity}>{w.rarity}</span>{isEquipped&&<span className="armory-card-equipped"><Check size={12}/> Equipped</span>}</span>
            <strong>{w.skinName}</strong><small>{w.name} · {w.category.toUpperCase()}</small>
            <span className="armory-card-footer"><span className="armory-mini-swatches">{[w.primaryColor,w.secondaryColor,w.glowColor].map((color,i)=><i key={i} style={{background:color}}/>)}</span>{w.isEvo?<span>EVO {armoryLevels(w,profile.evoLevels[w.id],null).current}</span>:<Eye size={14}/>}</span>
          </button>;
        })}
      </div>
    </section>
  </div>;
};
