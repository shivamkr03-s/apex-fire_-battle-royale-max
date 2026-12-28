import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {Check,Minus,Pause,Play,Plus,RotateCcw,Shield,Sparkles,X} from 'lucide-react';
import {BARRIER_SKINS,barrierSkin,normalizeBarrierSkin,type BarrierSkinId} from '../game/barrierCollection';
import type {GraphicsPreset} from '../game/catalog';
import {BarrierPreviewScene} from '../game/three/BarrierPreviewScene';

interface Props{
 equippedId?:BarrierSkinId;
 graphicsPreset?:GraphicsPreset;
 resolutionScale?:number;
 onClose:()=>void;
 onEquip:(id:BarrierSkinId)=>void;
}

export function BarrierShowcaseModal({equippedId,graphicsPreset='high',resolutionScale,onClose,onEquip}:Props){
  const [selected,setSelected]=useState<BarrierSkinId>(()=>normalizeBarrierSkin(equippedId));
  const [autoRotate,setAutoRotate]=useState(()=>!(typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches));
  const [status,setStatus]=useState<'loading'|'ready'|'unavailable'>('loading');
  const available=status==='ready';
  const mount=useRef<HTMLDivElement>(null),scene=useRef<BarrierPreviewScene|null>(null);
  const skin=barrierSkin(selected),equipped=normalizeBarrierSkin(equippedId)===selected;
  useEffect(()=>{
    if(!mount.current)return;
    let view:BarrierPreviewScene;
    try{
      view=new BarrierPreviewScene(mount.current,selected,graphicsPreset,resolutionScale);scene.current=view;setStatus('ready');
    }catch{
      // Honest graphics fallback: collection and equip remain usable.
      scene.current=null;setStatus('unavailable');return;
    }
    return()=>{view.dispose();scene.current=null;};
  },[graphicsPreset,resolutionScale]);
  useEffect(()=>{scene.current?.setSkin(selected);},[selected,graphicsPreset,resolutionScale]);
  useEffect(()=>{scene.current?.setAutoRotate(autoRotate);},[autoRotate,graphicsPreset,resolutionScale]);
  const view=(side:'front'|'angle'|'rear')=>{setAutoRotate(false);scene.current?.setAutoRotate(false);scene.current?.inspect(side);};
  return <section className="barrier-gallery" aria-label="Flux Wall collection" aria-modal="true" role="dialog" style={{'--barrier-accent':skin.colors[2]} as CSSProperties}>
    <button type="button" className="barrier-close" aria-label="Close Flux Wall collection" onClick={onClose}><X size={21}/></button>
    <div className="barrier-stage">
      <div className="barrier-render" ref={mount}/>
      <div className="barrier-stage-head">
        <span><i/>{available?'LIVE 3D SCULPTURE':status==='loading'?'PREPARING 3D':'3D PREVIEW UNAVAILABLE'}</span>
        <span>{equipped?'EQUIPPED':'PREVIEW ONLY'}</span>
      </div>
      {status==='unavailable'&&<div className="barrier-preview-unavailable"><Shield size={38}/><h3>Live 3D needs WebGL 2</h3><p>The style still saves locally. Try another graphics preset or a compatible browser.</p></div>}
      <div className="barrier-stage-footer">
        <div><small>MERIDIAN COSMETIC ATELIER</small><strong>{skin.name}</strong><span>Same 3D model in local matches</span></div>
        <div className="barrier-camera" aria-label="Live 3D camera controls">
          {(['front','angle','rear'] as const).map(side=><button type="button" key={side} disabled={!available} onClick={()=>view(side)}>{side}</button>)}
          <button type="button" aria-label="Zoom out showcase" disabled={!available} onClick={()=>scene.current?.zoom(-.13)}><Minus size={15}/></button>
          <button type="button" aria-label="Zoom in showcase" disabled={!available} onClick={()=>scene.current?.zoom(.13)}><Plus size={15}/></button>
          <button type="button" aria-label="Reset showcase camera" disabled={!available} onClick={()=>scene.current?.resetView()}><RotateCcw size={15}/></button>
          <button type="button" aria-label={autoRotate?'Pause showcase rotation':'Start showcase rotation'} aria-pressed={autoRotate} disabled={!available} onClick={()=>setAutoRotate(p=>!p)}>{autoRotate?<Pause size={15}/>:<Play size={15}/>}</button>
        </div>
      </div>
    </div>
    <div className="barrier-panel">
      <header><span>APEX FIRE / 03 STYLES</span><h2>Flux Collection</h2><p>Original defensive game cosmetics</p></header>
      <div className="barrier-list" aria-label="Available cosmetics">
        {BARRIER_SKINS.map(item=><button type="button" key={item.id} className="barrier-option" aria-pressed={selected===item.id} onClick={()=>setSelected(item.id)} aria-label={'Inspect '+item.name}>
          <span className="barrier-swatch" aria-hidden="true" style={{background:`linear-gradient(130deg,${item.colors[0]} 10%,${item.colors[1]} 60%,${item.colors[2]} 100%)`}}><Shield size={21}/></span>
          <span className="barrier-option-text"><small>{item.subtitle}</small><strong>{item.name}</strong><span>{normalizeBarrierSkin(equippedId)===item.id?'EQUIPPED':'AVAILABLE · FREE'}</span></span>
          {normalizeBarrierSkin(equippedId)===item.id&&<Check size={17} aria-hidden="true"/>}
        </button>)}
        <div className="barrier-inspection"><small>SCULPTURAL FINISH</small><strong>{skin.finish}</strong><p>{skin.description}</p><div className="barrier-palette">{skin.colors.map(c=><i key={c} style={{background:c}}/>)}</div></div>
      </div>
      <div className="barrier-bottom">
        <p><Sparkles size={15}/> Appearance only · No gameplay advantage · No currency spent</p>
        <button type="button" className="barrier-equip" disabled={equipped} onClick={()=>onEquip(skin.id)}>{equipped?<Check size={18}/>:<Shield size={18}/>} {equipped?'EQUIPPED FOR LOCAL MATCHES':'EQUIP FOR LOCAL MATCHES'}</button>
        <small aria-live="polite">{equipped?'Your selected appearance will be used in local games.':'Inspect and rotate without changing your equipped appearance.'}</small>
      </div>
    </div>
  </section>;
}
