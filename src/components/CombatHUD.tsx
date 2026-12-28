import {TouchOwner,MovementStick,calibratedTouchLook,getTouchViewportSnapshot,subscribeTouchViewport,PointerDrag} from '../game/touchInput';
import {applyHudLayout,cloneHudLayout,exportHudLayout,importHudLayout,normalizeHudSlots,saveHudSlot,HUD_CONTROLS,HUD_CONTROL_NAMES,HUD_STYLE_OPTIONS,hudStyleTemplate,hudControlOpacity} from '../game/hudLayoutPresets';
import {nearestHudPosition,projectHudLayout,scaleHudRect,snapHudOffset,type HudMeasurement,type HudOffset} from '../game/hudLayoutGeometry';
import type {Rect} from '../game/touchInput';
import {conciseHudBanner} from '../game/hudDropPresentation';
import {isIsland,islandScale,islandPoint} from '../game/mapCartography';
import {IslandChart} from './IslandChart';
import { keyLabel } from '../game/controls';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  Backpack,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  Crosshair,
  Heart,
  Move,
  Footprints,
  Pause,
  PlusSquare,
  Shield,
  ShoppingCart,
  Skull,
  Zap,
  X,
} from 'lucide-react';
import { WEAPONS } from '../game/catalog';
import { isInsideSafeZone, type LootRarity } from '../game/rules';
import type { HudControlKey, HudControlPos, HudLayoutConfig, MatchRecord, PlayerProfileState, SettingsState } from '../game/types';
import {MatchResults} from './MatchResults';
import {PreparationClock,RoundScore,RoundIntermission} from './RoundPresentation';
import {PracticeGuide,ControlsHelp} from './PracticeGuide';
import {GraphicsDiagnostics} from './GraphicsDiagnostics';
import {VirtualScopeView,PracticeScopeSelector} from './VirtualScopeView';
import {virtualScope,virtualScopeLabel} from '../game/virtualScope';
import {MasterAudioControl} from './MasterAudioControl';
import {TouchCalibration} from './TouchCalibration';
import {VehicleTouchPad} from './VehicleTouchPad';
import {useMatchCaptions,MatchCaptionRail,RecentMatchCaptions} from './MatchCaptions';
import {observedPractice} from '../game/trainingPractice';
import type {CombatEngine} from '../game/three/CombatEngine';
import type {CombatHudSnapshot} from '../game/combat/contracts';

interface CombatHUDProps {
  hud: CombatHudSnapshot;
  engineRef: React.MutableRefObject<CombatEngine | null>;
  settings: SettingsState;
  onUpdateSettings: (next: SettingsState) => void;
  defaultHudLayout: HudLayoutConfig;
  isPaused: boolean;
  onTogglePause: () => void;
  onReturnLobby: () => void;
  onPlayAgain: () => void;
  completedRecord?:MatchRecord;
  profile?:PlayerProfileState;
  onOpenCareer?:()=>void;
}

const sameLayout=(a:HudLayoutConfig,b:HudLayoutConfig)=>JSON.stringify(a)===JSON.stringify(b);
const controlRectangles=(root:HTMLElement,except?:HudControlKey)=>[...root.querySelectorAll<HTMLElement>('[data-hud-control],[data-hud-protected]')]
 .filter(el=>!except||el.dataset.hudControl!==except)
 .map(el=>el.getBoundingClientRect()).filter(r=>r.width>0&&r.height>0);
const protectedRects=(root:HTMLElement)=>[...root.querySelectorAll<HTMLElement>('[data-hud-protected]')].map(el=>el.getBoundingClientRect()).filter(r=>r.width>0&&r.height>0);
const projectedLayout=(layout:HudLayoutConfig,offsets:Partial<Record<HudControlKey,HudOffset>>):HudLayoutConfig=>{
 const next=cloneHudLayout(layout);
 for(const key of HUD_CONTROLS)if(offsets[key])next[key]={...next[key],...offsets[key]};
 return next;
};

const RARITY_STYLES: Record<LootRarity, string> = {
  common: 'border-slate-500 text-slate-200',
  rare: 'border-cyan-400 text-cyan-300',
  epic: 'border-purple-400 text-purple-300',
  mythic: 'border-amber-400 text-amber-300',
};

export const CombatHUD: React.FC<CombatHUDProps> = ({
  hud,
  engineRef,
  settings,
  onUpdateSettings,
  defaultHudLayout,
  isPaused,
  onTogglePause,
  onReturnLobby,
  onPlayAgain,
  completedRecord,
  profile,
  onOpenCareer,
}) => {
  const isTouchDevice=useSyncExternalStore(subscribeTouchViewport,getTouchViewportSnapshot,()=>false);
  const showTouchControls =
    settings.controlScheme === 'touch' || (settings.controlScheme === 'auto' && isTouchDevice);

  const splitDriving=showTouchControls&&hud.inVehicle&&settings.vehicleControlMode==='split';
  const captions=useMatchCaptions(hud,settings.matchCaptions??false);
  const [mapOpen, setMapOpen] = useState(false);
  const label = (code:string)=>keyLabel(settings.bindings,code);
  const [backpackOpen, setBackpackOpen] = useState(false);
  const [practiceMapOpened,setPracticeMapOpened]=useState(false);
  const [practiceBagOpened,setPracticeBagOpened]=useState(false);
  useEffect(()=>{if(hud.mode==='training'&&mapOpen)setPracticeMapOpened(true);},[hud.mode,mapOpen]);
  useEffect(()=>{if(hud.mode==='training'&&backpackOpen)setPracticeBagOpened(true);},[hud.mode,backpackOpen]);
  const [layoutEditMode, setLayoutEditMode] = useState(false);
  const [selectedControl, setSelectedControl] = useState<HudControlKey>('fire');
  const [preciseNudge,setPreciseNudge]=useState(false);
  const [snapGrid,setSnapGrid]=useState(false);
  const [studioMinimized,setStudioMinimized]=useState(false);
  const [undoLayout,setUndoLayout]=useState<HudLayoutConfig|null>(null);
  const [selectedHudSlot,setSelectedHudSlot]=useState<0|1|2>(0);
  const [hudLayoutPreview,setHudLayoutPreview]=useState<HudLayoutConfig|null>(null);
  const [hudTransfer,setHudTransfer]=useState('');
  const [hudTransferMessage,setHudTransferMessage]=useState('');
  const hudSlots=useMemo(()=>normalizeHudSlots(settings.hudLayoutSlots,settings.hudLayout),[settings.hudLayoutSlots,settings.hudLayout]);
  const displayedLayout=(layoutEditMode&&hudLayoutPreview)||settings.hudLayout;
  useEffect(()=>{if(!layoutEditMode){setHudLayoutPreview(null);setHudTransferMessage('');setStudioMinimized(false);setUndoLayout(null);}},[layoutEditMode]);
  useEffect(()=>{
    const engine=engineRef.current;engine?.setHudEditing(layoutEditMode);
    return ()=>{engine?.setHudEditing(false);};
  },[engineRef,layoutEditMode]);
  useEffect(()=>{if(isPaused)setLayoutEditMode(false);},[isPaused]);

  const [runEnabled,setRunEnabled]=useState(false);
  const [joyOffset, setJoyOffset] = useState({ x: 0, y: 0 });
  const [joyAnchor,setJoyAnchor]=useState({x:0,y:0});
  const movementStick=useRef(new MovementStick());const lookOwner=useRef(new TouchOwner());const fireOwner=useRef(new TouchOwner());const fireDrag=useRef(new PointerDrag());const dragOwner=useRef(new TouchOwner());
  const lookOriginRef = useRef<{ x: number; y: number } | null>(null);
  const hudRoot=useRef<HTMLDivElement|null>(null);
  const [displayOffsets,setDisplayOffsets]=useState<Partial<Record<HudControlKey,HudOffset>>>({});
  const [layoutConflicts,setLayoutConflicts]=useState<HudControlKey[]>([]);
  const [hudViewportRevision,setHudViewportRevision]=useState(0);
  const [dragPreview,setDragPreview]=useState<{key:HudControlKey;dx:number;dy:number}|null>(null);
  const dragControlRef=useRef<{measurement:HudMeasurement;outer:Rect;blockers:Rect[];startX:number;startY:number;offset:HudOffset;moved:boolean;blocked:boolean}|null>(null);
  const commitLayout=(next:HudLayoutConfig)=>{
    if(sameLayout(settings.hudLayout,next))return;
    setUndoLayout(cloneHudLayout(settings.hudLayout));onUpdateSettings(applyHudLayout(settings,next));
  };
  const resetInputs=()=>{movementStick.current.reset();lookOwner.current.reset();fireOwner.current.reset();fireDrag.current.reset();dragOwner.current.reset();lookOriginRef.current=null;dragControlRef.current=null;setDragPreview(null);setJoyOffset({x:0,y:0});setJoyAnchor({x:0,y:0});setRunEnabled(false);engineRef.current?.setTouchRun(false);engineRef.current?.setTouchMove(0,0);engineRef.current?.setTouchFire(false);};
  useEffect(()=>{resetInputs();},[hud.inVehicle,splitDriving]);
  const capture=(element:HTMLElement,id:number)=>{try{element.setPointerCapture(id);}catch{/* pointer may already be lost */}};

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isPaused || e.repeat || hud.phase === 'match_end' || hud.phase === 'buy') return;
      const target=e.target as HTMLElement|null;
      if(target?.matches?.('input,textarea,select,[contenteditable=true]'))return;
      const code = settings.bindings?.[e.code] ?? e.code;
      if(layoutEditMode){
        if(code==='Escape'||code==='KeyP'){e.preventDefault();e.stopImmediatePropagation();setLayoutEditMode(false);}
        return; // keyboard traversal is available; game inputs are frozen
      }
      if (code === 'Escape' && (mapOpen || backpackOpen || layoutEditMode)) {
        e.stopImmediatePropagation();
        setMapOpen(false); setBackpackOpen(false); setLayoutEditMode(false);
      }
      if (code === 'Tab' || code === 'KeyB' || code === 'KeyM') {
        e.preventDefault();
        setLayoutEditMode(false);
        setBackpackOpen(code !== 'KeyM' && !backpackOpen);
        setMapOpen(code === 'KeyM' && !mapOpen);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [isPaused, hud.phase, settings.bindings, mapOpen, backpackOpen, layoutEditMode]);

  useEffect(()=>{
    const open = backpackOpen || mapOpen || layoutEditMode;
    engineRef.current?.setOverlay(open);
    if (open || isPaused) {
      resetInputs();
    }
    if (hud.phase === 'match_end' || hud.phase === 'buy') {
      setBackpackOpen(false); setMapOpen(false); setLayoutEditMode(false);
    }
  },[engineRef,backpackOpen,mapOpen,layoutEditMode,isPaused,hud.phase]);

  useEffect(()=>{
    const interrupted=()=>resetInputs();const visibility=()=>{if(document.hidden)interrupted();};
    window.addEventListener('blur',interrupted);document.addEventListener('visibilitychange',visibility);
    return ()=>{window.removeEventListener('blur',interrupted);document.removeEventListener('visibilitychange',visibility);movementStick.current.reset();lookOwner.current.reset();fireOwner.current.reset();fireDrag.current.reset();dragOwner.current.reset();engineRef.current?.setTouchRun(false);engineRef.current?.setTouchMove(0,0);engineRef.current?.setTouchFire(false);};
  },[engineRef]);
  useEffect(()=>{if(hud.phase==='buy'||hud.phase==='match_end'||hud.phase==='round_end'||hud.hp<=0)resetInputs();},[hud.phase,hud.hp<=0]);

  // A saved layout can originate on a very different viewport. Constrain
  // its visual projection on rotate/resize without erasing the user's saved layout.
  useLayoutEffect(()=>{
    const project=()=>{
      const root=hudRoot.current;if(!root||dragControlRef.current)return;
      const measurements:HudMeasurement[]=[];
      for(const el of root.querySelectorAll<HTMLElement>('[data-hud-control]')){
        const key=el.dataset.hudControl as HudControlKey,saved=displayedLayout[key];
        if(saved)measurements.push({key,rect:el.getBoundingClientRect(),applied:displayOffsets[key]??saved});
      }
      const {offsets,unresolved}=projectHudLayout(root.getBoundingClientRect(),measurements,displayedLayout,protectedRects(root),showTouchControls||layoutEditMode);
      const next:Partial<Record<HudControlKey,HudOffset>>={};
      for(const key of HUD_CONTROLS){
        const placed=offsets[key],saved=displayedLayout[key];if(!placed||!saved)continue;
        const dx=Math.round(placed.dx*10)/10,dy=Math.round(placed.dy*10)/10;
        if(Math.abs(dx-saved.dx)>.15||Math.abs(dy-saved.dy)>.15)next[key]={dx,dy};
      }
      setDisplayOffsets(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);
      setLayoutConflicts(old=>JSON.stringify(old)===JSON.stringify(unresolved)?old:unresolved);
    };
    const refit=()=>{
      if(dragControlRef.current){
        dragOwner.current.reset();dragControlRef.current=null;setDragPreview(null);
        // Wait for React to remove the transient drag transform before
        // measuring the new orientation; never commit a partial gesture.
        setHudViewportRevision(v=>v+1);
      }else project();
    };
    project();window.addEventListener('resize',refit);window.addEventListener('orientationchange',refit);
    const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(project);
    if(observer&&hudRoot.current){observer.observe(hudRoot.current);for(const el of hudRoot.current.querySelectorAll<HTMLElement>('[data-hud-control]'))observer.observe(el);}
    return ()=>{observer?.disconnect();window.removeEventListener('resize',refit);window.removeEventListener('orientationchange',refit);};
  },[displayedLayout,displayOffsets,showTouchControls,hud.phase,isPaused,mapOpen,backpackOpen,layoutEditMode,splitDriving,hudViewportRevision]);

  const applyMovement=(v:NonNullable<ReturnType<MovementStick['move']>>)=>{
    setJoyOffset({x:v.knobX,y:v.knobY});setJoyAnchor({x:v.anchorX,y:v.anchorY});
    engineRef.current?.setTouchMove(v.x,v.y);
  };
  const handleJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if(layoutEditMode||!showTouchControls||isPaused)return;
    const v=movementStick.current.begin(e.pointerId,e.clientX,e.clientY,e.currentTarget.getBoundingClientRect(),e.currentTarget.offsetWidth,settings);
    if(!v)return;
    capture(e.currentTarget,e.pointerId);applyMovement(v);
  };
  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if(layoutEditMode)return;
    const v=movementStick.current.move(e.pointerId,e.clientX,e.clientY,settings);
    if(v)applyMovement(v);
  };
  const handleJoyEnd=(e:React.PointerEvent<HTMLElement>)=>{
    if(!movementStick.current.end(e.pointerId))return;
    setJoyOffset({x:0,y:0});setJoyAnchor({x:0,y:0});engineRef.current?.setTouchMove(0,0);
  };
  useEffect(()=>{
    // Do not leave movement stuck if the screen rotates or touch controls
    // are hidden while a finger is captured.
    const clear=()=>{movementStick.current.reset();setJoyOffset({x:0,y:0});setJoyAnchor({x:0,y:0});setRunEnabled(false);engineRef.current?.setTouchRun(false);engineRef.current?.setTouchMove(0,0);};
    clear();window.addEventListener('resize',clear);window.addEventListener('orientationchange',clear);
    return ()=>{window.removeEventListener('resize',clear);window.removeEventListener('orientationchange',clear);};
  },[showTouchControls,settings.joystickMode,splitDriving,engineRef]);

  // Drag-to-reposition controls in HUD Layout Editor
  const startLayoutDrag = (key: HudControlKey, e: React.PointerEvent<HTMLElement>) => {
    if (!layoutEditMode||hudLayoutPreview||!dragOwner.current.begin(e.pointerId))return;
    e.stopPropagation();capture(e.currentTarget,e.pointerId);setSelectedControl(key);
    const saved=settings.hudLayout[key]||defaultHudLayout[key],applied=displayOffsets[key]??saved;
    const root=hudRoot.current;if(!root){dragOwner.current.end(e.pointerId);return;}
    dragControlRef.current={measurement:{key,rect:e.currentTarget.getBoundingClientRect(),applied},outer:root.getBoundingClientRect(),blockers:controlRectangles(root,key),startX:e.clientX,startY:e.clientY,offset:{dx:applied.dx,dy:applied.dy},moved:false,blocked:false};
  };
  const moveLayoutDrag=(e:React.PointerEvent<HTMLElement>)=>{
    const d=dragControlRef.current;if(!layoutEditMode||!d||!dragOwner.current.owns(e.pointerId))return;
    if(!d.moved&&Math.hypot(e.clientX-d.startX,e.clientY-d.startY)<2)return;
    d.moved=true;
    const desired=snapHudOffset({dx:d.measurement.applied.dx+e.clientX-d.startX,dy:d.measurement.applied.dy+e.clientY-d.startY},snapGrid);
    const fit=nearestHudPosition(d.outer,d.measurement,desired,d.blockers);
    if(fit){d.offset=fit;d.blocked=Math.hypot(fit.dx-desired.dx,fit.dy-desired.dy)>.5;}
    else d.blocked=true;
    setDragPreview({key:d.measurement.key,...d.offset});
  };
  const endLayoutDrag=(e:React.PointerEvent<HTMLElement>,save=true)=>{
    if(!dragOwner.current.end(e.pointerId))return;
    const d=dragControlRef.current;dragControlRef.current=null;setDragPreview(null);
    if(save&&d?.moved){
      const key=d.measurement.key;commitLayout({...settings.hudLayout,[key]:{...settings.hudLayout[key],...d.offset}});
      if(d.blocked)setHudTransferMessage('Position fitted to keep nearby controls accessible.');
    }
  };
  const handleLookEnd=(e:React.PointerEvent<HTMLElement>)=>{if(lookOwner.current.end(e.pointerId))lookOriginRef.current=null;};
  const handleFireEnd=(e:React.PointerEvent<HTMLElement>)=>{if(fireOwner.current.end(e.pointerId)){fireDrag.current.end(e.pointerId);engineRef.current?.setTouchFire(false);}};
  const handleFireDrag=(e:React.PointerEvent<HTMLElement>)=>{
    if(layoutEditMode){moveLayoutDrag(e);return;}
    if(!fireOwner.current.owns(e.pointerId))return;
    const delta=fireDrag.current.move(e.pointerId,e.clientX,e.clientY);
    // A separate look finger has camera priority; still consume movement so
    // returning to a held action never jumps the camera by a queued delta.
    if(!delta||lookOriginRef.current)return;
    const adjusted=calibratedTouchLook(delta.dx,delta.dy,settings);
    engineRef.current?.setTouchLook(adjusted.dx,adjusted.dy);
  };

  const controlStyle = (key: HudControlKey): React.CSSProperties => {
    const saved=displayedLayout[key] || { dx:0,dy:0,scale:1 };
    const cfg=dragPreview?.key===key?{...saved,...dragPreview}:{...saved,...displayOffsets[key]};
    return {
      opacity: hudControlOpacity(saved,settings.opacity),
      touchAction: "none",
      ...((key==='slots'||key==='vitals')?{'--hud-panel-scale':cfg.scale}:{}),
      transform: `translate(${cfg.dx}px, ${cfg.dy}px) scale(${cfg.scale})`,
    } as React.CSSProperties;
  };

  const patchControl=(key:HudControlKey,patch:Partial<HudControlPos>)=>{
    if(hudLayoutPreview)return;
    const saved=settings.hudLayout[key];let next={...saved,...patch};
    if(patch.dx!==undefined||patch.dy!==undefined||patch.scale!==undefined){
      const root=hudRoot.current,el=root?.querySelector<HTMLElement>('[data-hud-control="'+key+'"]');
      if(root&&el){
        const applied=displayOffsets[key]??saved;
        const ratio=next.scale/saved.scale,outer=root.getBoundingClientRect();
        let rect=scaleHudRect(el.getBoundingClientRect(),ratio);
        // In narrow portrait the panel's CSS reduces its unscaled width as
        // the user enlarges it; account for that actual responsive limit.
        if((key==='slots'||key==='vitals')&&outer.right-outer.left<=600&&outer.bottom-outer.top>=500){
          const mid=(rect.left+rect.right)/2,half=Math.min((rect.right-rect.left)/2,(outer.right-outer.left-16)/2);
          rect={...rect,left:mid-half,right:mid+half};
        }
        const desired={dx:patch.dx??applied.dx,dy:patch.dy??applied.dy};
        const fit=nearestHudPosition(outer,{key,rect,applied},desired,controlRectangles(root,key));
        if(!fit){setHudTransferMessage('Not enough room here. Move nearby controls or choose a smaller size.');return;}
        next={...next,...fit};
        if(Math.hypot(fit.dx-desired.dx,fit.dy-desired.dy)>.5)setHudTransferMessage('Position fitted to keep nearby controls accessible.');
      }
    }
    commitLayout({...settings.hudLayout,[key]:next});
  };
  const nudgeSelected=(x:number,y:number)=>{
    if(hudLayoutPreview)return;
    const current=displayOffsets[selectedControl]??settings.hudLayout[selectedControl];
    const step=preciseNudge?1:4;
    patchControl(selectedControl,{dx:current.dx+x*step,dy:current.dy+y*step});
  };
  const previewStyles=(id:typeof HUD_STYLE_OPTIONS[number]['id'])=>{
    setHudLayoutPreview(hudStyleTemplate(id,defaultHudLayout));setHudTransferMessage('Style preview only. Apply to keep the fitted layout.');
  };
  const applyFitted=()=>{
    if(layoutConflicts.length){setHudTransferMessage('Some controls cannot fit. Choose a smaller style or adjust the current layout.');return;}
    commitLayout(projectedLayout(displayedLayout,displayOffsets));setHudLayoutPreview(null);setHudTransferMessage('Visible positions applied.');
  };
  const restoreActive=()=>{setHudLayoutPreview(null);setHudTransferMessage('Current layout restored');};
  const undoLast=()=>{
    if(!undoLayout||hudLayoutPreview)return;
    onUpdateSettings(applyHudLayout(settings,undoLayout));setUndoLayout(null);setHudTransferMessage('Previous layout restored.');
  };
  const utilityLayout=(key:HudControlKey)=>({
    'data-hud-control':key,'data-hud-selected':layoutEditMode&&selectedControl===key?'true':undefined,
    style:controlStyle(key),
    onPointerDown:(e:React.PointerEvent<HTMLElement>)=>startLayoutDrag(key,e),
    onPointerMove:moveLayoutDrag,
    onPointerUp:(e:React.PointerEvent<HTMLElement>)=>endLayoutDrag(e),
    onPointerCancel:(e:React.PointerEvent<HTMLElement>)=>endLayoutDrag(e,false),
    onLostPointerCapture:(e:React.PointerEvent<HTMLElement>)=>endLayoutDrag(e,false),
  });

  // Minimap coordinate mapping (island-centered in BR so full plane path + both zone rings show clearly, player-centered in CS)
  const isBr = hud.mode.startsWith('br_') || isIsland(hud.mapId);
  const heading = (Math.round(180 - hud.playerPos.yaw*180/Math.PI)%360+360)%360;
  const brScale = islandScale(hud.mapId);
  const csScale = 0.85;
  const toRadar = (wx: number, wz: number) =>
    isBr
      ? islandPoint(hud.mapId,wx,wz)
      : { x: 48 + (wx - hud.playerPos.x) * csScale, y: 48 + (wz - hud.playerPos.z) * csScale };

  const playerRadar = toRadar(hud.playerPos.x, hud.playerPos.z);
  const outsideZone =
    hud.mode.startsWith('br_') &&
    hud.phase === 'active' &&
    !isInsideSafeZone(hud.playerPos.x, hud.playerPos.z, hud.safeZone);

  const inDropPhase = hud.phase === 'plane' || hud.phase === 'freefall' || hud.phase === 'parachuting';
  const banner=conciseHudBanner(hud.mode,hud.phase,hud.bannerText);
  const active=hud.slots[hud.activeSlot],scope=virtualScope(active?.category,active?.attachments.scope);
  const scopeVisible=scope!=='open'&&hud.phase==='active'&&hud.isAiming&&!hud.inVehicle&&!hud.isKnocked&&hud.hp>0&&!isPaused&&!backpackOpen&&!mapOpen&&!layoutEditMode;

  return (
    <div ref={hudRoot} className={'combat-hud fixed inset-0 z-20 pointer-events-none select-none overflow-hidden'+(showTouchControls||layoutEditMode?' touch-hud':'')+(layoutEditMode?' hud-editing':'')+(inDropPhase?' hud-in-drop':'')} data-hud-grid={layoutEditMode&&snapGrid?'true':undefined}>
      {scopeVisible&&<VirtualScopeView mode={scope}/>}
      {/* Touch Camera Look Zone (Right half behind buttons) */}
      {showTouchControls && !layoutEditMode && !backpackOpen && !mapOpen && !isPaused && (hud.phase === 'active' || hud.phase === 'freefall' || hud.phase === 'parachuting') && (
        <div
          className="hud-look-zone absolute inset-y-0 right-0 w-1/2 pointer-events-auto touch-none" data-hud-input-layer="look"
          onLostPointerCapture={handleLookEnd}
          onPointerCancel={handleLookEnd}
          onPointerDown={(e) => {
            if(!lookOwner.current.begin(e.pointerId))return;capture(e.currentTarget,e.pointerId);
            lookOriginRef.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerMove={(e) => {
            if (!lookOriginRef.current||!lookOwner.current.owns(e.pointerId)) return;
            const dx = e.clientX - lookOriginRef.current.x;
            const dy = e.clientY - lookOriginRef.current.y;
            lookOriginRef.current = { x: e.clientX, y: e.clientY };
            const adjusted=calibratedTouchLook(dx,dy,settings);
            engineRef.current?.setTouchLook(adjusted.dx,adjusted.dy);
          }}
          onPointerUp={handleLookEnd}
        />
      )}

      {hud.damageBearing!==undefined && <div className="threat-arc" style={{transform:'translate(-50%,-50%) rotate('+hud.damageBearing+'rad)'}}/>}
      {hud.isReloading && <div className="reload-track"><div style={{width:Math.min(100,100*hud.reloadProgress)+'%'}}/></div>}
      {/* TOP HUD BAR */}
      <div className={"hud-topbar flex items-start justify-between p-2 sm:p-3 gap-1.5 sm:gap-2"+(mapOpen?" hud-topbar-map":"")} data-hud-input-layer="controls">
        {/* Top-Left Minimap, Safe Zone Timer & Teammates */}
        <div className="flex flex-col gap-1 shrink-0">
          <button type="button" {...(!mapOpen?utilityLayout('map'):{})} aria-label="Tactical map" aria-expanded={mapOpen} title={'Tactical map ['+label('KeyM')+']'}
            onClick={()=>{if(layoutEditMode)return;setBackpackOpen(false);setMapOpen(!mapOpen);}}
            className={'radar pointer-events-auto cursor-pointer bg-slate-950/90 border border-cyan-100/50 overflow-hidden '+(mapOpen ? 'expanded-map' : 'relative w-20 h-20 sm:w-32 sm:h-32')}>
            <svg viewBox="0 0 96 96" className="w-full h-full">
              <rect x="0" y="0" width="96" height="96" fill="#102c38" />
              {isBr ? <IslandChart id={hud.mapId} expanded={mapOpen}/> : <g>
                <circle cx="48" cy="48" r="46" fill="#172b38" stroke="#567282" strokeWidth=".6"/>
                <circle cx="48" cy="48" r="29" fill="none" stroke="#8eb4ba" strokeWidth=".35" opacity=".5"/>
                <path d="M48 3V93M3 48H93" stroke="#8eb4ba" strokeWidth=".35" opacity=".5"/>
              </g>}
              {/* Airplane Flight Path */}
              {hud.planePath && (
                <>
                  <line
                    x1={toRadar(hud.planePath.startX, hud.planePath.startZ).x}
                    y1={toRadar(hud.planePath.startX, hud.planePath.startZ).y}
                    x2={toRadar(hud.planePath.endX, hud.planePath.endZ).x}
                    y2={toRadar(hud.planePath.endX, hud.planePath.endZ).y}
                    stroke="#f8fafc"
                    strokeOpacity="0.55"
                    strokeWidth="1"
                    strokeDasharray="2.5 2"
                  />
                  {hud.planeProgress < 1.05 && (
                    <circle
                      cx={
                        toRadar(
                          hud.planePath.startX + (hud.planePath.endX - hud.planePath.startX) * Math.min(1, hud.planeProgress),
                          hud.planePath.startZ + (hud.planePath.endZ - hud.planePath.startZ) * Math.min(1, hud.planeProgress),
                        ).x
                      }
                      cy={
                        toRadar(
                          hud.planePath.startX + (hud.planePath.endX - hud.planePath.startX) * Math.min(1, hud.planeProgress),
                          hud.planePath.startZ + (hud.planePath.endZ - hud.planePath.startZ) * Math.min(1, hud.planeProgress),
                        ).y
                      }
                      r="2.8"
                      fill="#facc15"
                    />
                  )}
                </>
              )}

              {/* Current Safe Zone (Cyan) & Next Shrinking Safe Zone (Dashed Amber) */}
              {hud.mode.startsWith('br_') && (
                <>
                  <circle
                    cx={toRadar(hud.safeZone.centerX, hud.safeZone.centerZ).x}
                    cy={toRadar(hud.safeZone.centerX, hud.safeZone.centerZ).y}
                    r={Math.max(.3, hud.safeZone.currentRadius * brScale)}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="1.4"
                  />
                  <circle
                    cx={toRadar(hud.safeZone.endCenterX, hud.safeZone.endCenterZ).x}
                    cy={toRadar(hud.safeZone.endCenterX, hud.safeZone.endCenterZ).y}
                    r={Math.max(.3, hud.safeZone.targetRadius * brScale)}
                    fill="none"
                    stroke="#facc15"
                    strokeWidth="1.1"
                    strokeDasharray="2 1.8"
                  />
                </>
              )}

              {hud.teammates.map((tm) => {
                if (!tm.alive) return null;
                const pt = toRadar(tm.x, tm.z);
                return <circle key={tm.id} cx={pt.x} cy={pt.y} r="2.3" fill="#22d3ee" />;
              })}

              {!isBr &&
                hud.enemiesMinimap.map((en, i) => {
                  const pt = toRadar(en.x, en.z);
                  if (pt.x < 4 || pt.x > 92 || pt.y < 4 || pt.y > 92) return null;
                  return <circle key={i} cx={pt.x} cy={pt.y} r="2.3" fill="#ef4444" />;
                })}

              {/* Player directional indicator */}
              <g transform={`translate(${playerRadar.x}, ${playerRadar.y}) rotate(${(-hud.playerPos.yaw * 180) / Math.PI + 180})`}>
                <polygon points="0,-4 3.2,3.2 -3.2,3.2" fill="#facc15" stroke="#0f172a" strokeWidth="0.6" />
              </g>
            </svg>
            {mapOpen && isBr && <div className="absolute left-1 bottom-1 flex flex-wrap items-center gap-x-2 bg-slate-950/80 rounded px-1.5 py-1 text-[9px] sm:text-xs text-white">
              <span className="text-cyan-300">○ Current zone</span><span className="text-amber-300">◌ Next zone</span><span>▪ District</span>
            </div>}
            <div className="absolute bottom-0.5 right-1 text-[9px] font-mono text-amber-300 bg-slate-950/75 px-1">
              {mapOpen ? 'CLOSE ×' : hud.mode.startsWith('br_') ? `ZONE ${hud.safeZone.phase}` : 'RADAR'}
            </div>
          </button>

          {hud.mode.startsWith('br_') && (
            <div
              className={`px-2 py-1 border text-[10px] font-mono font-bold tabular-nums ${
                outsideZone
                  ? 'bg-red-950/90 border-red-400 text-red-200'
                  : 'bg-slate-950/88 border-slate-700 text-cyan-300'
              }`}
            >
              {outsideZone
                ? `OUTSIDE ZONE · -${hud.safeZone.damagePerSecond}/s`
                : hud.safeZone.shrinking
                  ? `SHRINKING · PHASE ${hud.safeZone.phase}`
                  : `ZONE IN ${Math.ceil(hud.safeZone.waitTimer)}s`}
            </div>
          )}

          {/* Actual allied status is also visible on compact touch viewports. */}
          {hud.teammates.length>0&&<div className={'round-mobile-team'+(inDropPhase?' drop-team-summary':' sm:hidden')} aria-label="Allied bots status">
            <span>{hud.teammates.filter(t=>t.alive&&!t.knocked).length}/{hud.teammates.length} ready</span>
            {hud.teammates.some(t=>t.alive&&t.knocked)&&<span className="round-mobile-knocked">{hud.teammates.filter(t=>t.alive&&t.knocked).length} down</span>}
          </div>}
          {/* Teammate Status Stack */}
          {hud.teammates.length > 0 && !inDropPhase && (
            <div className="hidden sm:flex flex-col gap-1 w-44">
              {hud.teammates.map((tm) => (
                <div key={tm.id} className="bg-slate-950/80 border border-slate-800 px-2 py-1">
                  <div className="flex justify-between text-[10px] text-white font-semibold">
                    <span className="truncate">{tm.name} · {Math.round(Math.hypot(hud.playerPos.x-tm.x,hud.playerPos.z-tm.z))}m</span>
                    <span className="font-mono text-cyan-300 tabular-nums">
                      {!tm.alive ? 'DEAD' : tm.knocked ? 'KNOCKED' : `${tm.hp}`}
                    </span>
                  </div>
                  <div className="h-1 bg-slate-800 mt-0.5">
                    <div
                      className={`h-full ${tm.knocked ? 'bg-red-500' : 'bg-cyan-400'}`}
                      style={{ width: `${Math.max(0, (tm.hp / tm.maxHp) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top-Center Score / Alive Counter + Banner */}
        <div className="flex flex-col items-center gap-1 min-w-0">
          {inDropPhase?<div className="fx-drop-summary" role="group" aria-label="Drop telemetry">
            <div className="fx-drop-metrics">
              <span className="fx-drop-alive" aria-label={'Alive '+hud.aliveCount+' of '+hud.totalCount}><strong>{hud.aliveCount}</strong><small>ALIVE</small></span>
              <span className="fx-drop-phase"><strong>{hud.phase==='plane'?'TRANSPORT':hud.phase==='freefall'?'FREE FALL':'GLIDE'}</strong><small>{hud.phase==='plane'?Math.round(hud.planeProgress*100)+'%':hud.descentSpeed.toFixed(1)+' m/s ↓'}</small></span>
              <span className="fx-drop-altitude" title="Altitude above ground"><strong>{hud.altitude}m</strong><small>AGL</small></span>
            </div>
            <div className="fx-drop-progress" aria-hidden="true"><div style={{width:Math.max(0,Math.min(100,hud.phase==='plane'?hud.planeProgress*100:100*hud.altitude/Math.max(1,hud.planePath?.altitude??68)))+'%'}}/></div>
          </div>:<div className={hud.mode.startsWith('br_')||hud.mode==='training'?"bg-slate-950/90 border border-amber-500/60 px-2 sm:px-4 py-1 sm:py-1.5 flex items-center gap-2 sm:gap-4":"min-w-0"}>
            {hud.mode.startsWith('br_') || hud.mode === 'training' ? (
              <>
                <div className="text-center">
                  <div className="text-[8px] sm:text-[9px] font-mono text-slate-400">ALIVE</div>
                  <div className="font-display font-bold text-xs sm:text-base text-amber-400 tabular-nums">{hud.aliveCount}/{hud.totalCount}</div>
                </div>
                <div className="text-center">
                  <div className="text-[8px] sm:text-[9px] font-mono text-slate-400">KILLS</div>
                  <div className="font-display font-bold text-xs sm:text-base text-red-400 tabular-nums">{hud.kills}</div>
                </div>
              </>
            ) : <RoundScore hud={hud}/>}
          </div>}

          <div className="bearing">{['N','NE','E','SE','S','SW','W','NW'][Math.round(heading/45)%8]} · {String(heading).padStart(3,'0')}°</div>
          {hud.mode==='training'&&hud.phase==='active'&&<div className={mapOpen||backpackOpen||layoutEditMode||isPaused?'hidden':''}><PracticeGuide data={observedPractice(hud.trainingPractice,practiceMapOpened,practiceBagOpened)} touch={showTouchControls} bindings={settings.bindings}/></div>}
          {hud.mode==='training'&&hud.phase==='active'&&!isPaused&&!layoutEditMode&&!mapOpen&&!backpackOpen&&!hud.inVehicle&&active?.category!=='melee'&&!hud.isAiming&&<PracticeScopeSelector selected={scope} onSelect={mode=>engineRef.current?.selectPracticeScope(mode)}/>}
          {settings.telemetry && !isPaused && <GraphicsDiagnostics sample={hud.diagnostics}/>}
          {settings.matchCaptions&&<MatchCaptionRail {...captions} visuallyHidden={isPaused||mapOpen||backpackOpen||layoutEditMode||hud.phase==='match_end'}/>}
          {banner && hud.phase!=='round_end' && !backpackOpen && !layoutEditMode && (
            <div className="mt-1 px-3 sm:px-5 py-1 sm:py-1.5 bg-amber-500 text-slate-950 font-display font-bold text-[11px] sm:text-sm tracking-wider sm:tracking-widest uppercase border border-amber-200 shadow-lg text-center max-w-[230px] sm:max-w-none">
              {banner}
            </div>
          )}
        </div>

        {/* Top-Right Auto-Fire, HUD Editor, Kill Feed & Pause */}
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={() => !layoutEditMode&&onUpdateSettings({ ...settings, autoFire: !settings.autoFire })}
              data-hud-protected="autofire" title="Toggle Auto-Fire"
              className={`px-1.5 sm:px-2 py-1.5 text-[9px] sm:text-[10px] font-mono font-bold border cursor-pointer whitespace-nowrap ${
                hud.autoFire
                  ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                  : 'bg-slate-950/90 text-slate-300 border-slate-700 hover:bg-slate-800'
              }`}
            >
              <span className="sm:hidden">{hud.autoFire ? 'A:ON' : 'A:OFF'}</span>
              <span className="hidden sm:inline">AUTO {hud.autoFire ? 'ON' : 'OFF'}</span>
            </button>
            <button
              type="button"
              onClick={() => setLayoutEditMode((v) => !v)}
              data-hud-protected="editor" aria-label="Customize HUD Layout"
              title="Customize HUD Layout"
              className={`p-1.5 sm:p-2 border cursor-pointer ${
                layoutEditMode
                  ? 'bg-amber-500 text-slate-950 border-amber-300'
                  : 'bg-slate-950/90 hover:bg-slate-800 border-slate-600 text-white'
              }`}
            >
              <Move className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              type="button"
              onClick={()=>{setLayoutEditMode(false);onTogglePause();}}
              data-hud-protected="pause" aria-label="Pause Game"
              className="p-1.5 sm:p-2 bg-slate-950/90 hover:bg-slate-800 border border-slate-600 text-white cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>

          {!inDropPhase&&<div className="hidden sm:flex items-center gap-1.5 bg-slate-950/85 border border-slate-700 px-2.5 py-1 text-xs font-mono text-white tabular-nums">
            <Skull className="w-3.5 h-3.5 text-red-400" /> {hud.kills} · {hud.damageDealt} DMG
          </div>}

          <div className="flex flex-col items-end gap-1">
            {(inDropPhase?hud.killFeed.slice(0,2):hud.killFeed).map((kf) => (
              <div
                key={kf.id}
                className="bg-slate-950/85 border-r-2 border-amber-400 px-2.5 py-1 text-[11px] font-semibold text-white flex items-center gap-1.5"
              >
                <span className={kf.killerTeam === 'A' ? 'text-cyan-300' : 'text-rose-400'}>{kf.killer}</span>
                <span className="text-[10px] font-mono text-amber-400">
                  [{kf.weaponName}
                  {kf.isHeadshot ? ' HS' : ''}]
                </span>
                <span className="text-slate-300">{kf.victim}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CENTER CROSSHAIR & FLOATING DAMAGE POPUPS */}
      {hud.phase === 'active' && !isPaused && !backpackOpen && !layoutEditMode && !scopeVisible && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className={`relative flex items-center justify-center transition-all ${hud.isAiming ? 'w-5 h-5' : 'w-8 h-8'}`}>
            <span className="w-1.5 h-1.5 bg-amber-400 rounded-full" />
            <span className="absolute top-0 w-0.5 h-2 bg-white/90" />
            <span className="absolute bottom-0 w-0.5 h-2 bg-white/90" />
            <span className="absolute left-0 h-0.5 w-2 bg-white/90" />
            <span className="absolute right-0 h-0.5 w-2 bg-white/90" />
          </div>
        </div>
      )}

      {hud.damagePopups.map((dp) => (
        <div
          key={dp.id}
          className={`absolute font-display font-bold pointer-events-none hud-stroke tabular-nums ${
            dp.isHeadshot ? 'text-red-500 text-2xl' : 'text-amber-300 text-lg'
          }`}
          style={{
            left: `${Math.max(10, Math.min(90, dp.screenX))}%`,
            top: `${Math.max(10, Math.min(85, dp.screenY))}%`,
            transform: 'translate(-50%, -50%)',
          }}
        >
          {dp.value}
          {dp.isHeadshot ? '!' : ''}
        </div>
      ))}

      {/* PLANE / FREEFALL JUMP & DEPLOY CHUTE BUTTON */}
      {(hud.phase === 'plane' || hud.phase === 'freefall') && !isPaused && !backpackOpen && !layoutEditMode && (
        <div className="hud-context-call fx-drop-action absolute bottom-56 sm:bottom-28 left-1/2 -translate-x-1/2 pointer-events-auto" data-hud-protected="drop">
          <button type="button"
            aria-label={hud.phase==='plane'?'JUMP FROM PLANE':'OPEN PARACHUTE'}
            title={hud.phase==='plane'?'Jump from plane':'Open parachute'}
            onClick={() => (hud.phase === 'plane' ? engineRef.current?.triggerJump() : engineRef.current?.deployParachute())}
          >
            <ArrowDown aria-hidden="true"/>{!showTouchControls && <small>{label('Space')}</small>}
            {hud.phase === 'plane' ? 'JUMP' : 'PARACHUTE'}
          </button>
        </div>
      )}

      {/* HEALING CHANNEL PROGRESS BAR */}
      {hud.healChannel && (
        <div className="absolute bottom-28 left-1/2 -translate-x-1/2 w-56 bg-slate-950/95 border border-emerald-400 p-2">
          <div className="flex justify-between text-[10px] font-mono text-emerald-300 mb-1">
            <span>APPLYING {hud.healChannel.kind.toUpperCase()}...</span>
            <span>{Math.round(hud.healChannel.progress * 100)}%</span>
          </div>
          <div className="h-1.5 bg-slate-800">
            <div className="h-full bg-emerald-400" style={{ width: `${hud.healChannel.progress * 100}%` }} />
          </div>
        </div>
      )}

      {/* VEHICLE TELEMETRY */}
      {hud.inVehicle && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 bg-slate-950/90 border border-cyan-500/60 px-4 py-1 flex items-center gap-4 text-xs font-mono">
          <span className="text-amber-300 font-bold tabular-nums">{hud.vehicleSpeed} KM/H</span>
          <span className="text-cyan-300 tabular-nums">HP {hud.vehicleHealth}</span><span>FUEL {hud.fuel}%</span>
        </div>
      )}

      {/* INTERACTION PROMPT (VEHICLE / REVIVE / LOOT) */}
      {!inDropPhase && !mapOpen && !layoutEditMode && (hud.door || hud.nearbyVehicle || hud.inVehicle || hud.nearbyReviveName || hud.nearbyLoot) && (
        <div className="hud-context-call absolute bottom-36 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            onClick={() => engineRef.current?.triggerInteract()}
            className={`px-5 py-2 font-display font-bold text-sm tracking-wider border cursor-pointer shadow-lg ${
              hud.nearbyLoot && !hud.nearbyVehicle && !hud.inVehicle && !hud.nearbyReviveName
                ? `bg-slate-950/95 ${RARITY_STYLES[hud.nearbyLoot.rarity]}`
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-200'
            }`}
          >
            {!showTouchControls && '['+label('KeyF')+'] '}
            {hud.inVehicle ? 'EXIT VEHICLE' : hud.door ? hud.door.toUpperCase() :
              hud.nearbyVehicle ? 'DRIVE VEHICLE' : hud.nearbyReviveName ? 'REVIVE '+hud.nearbyReviveName :
              'PICK UP '+hud.nearbyLoot?.label.toUpperCase()}
          </button>
        </div>
      )}

      {/* BACKPACK INVENTORY DRAWER */}
      {backpackOpen && !isPaused && (
        <div className="fixed inset-x-4 top-20 bottom-24 max-w-2xl mx-auto z-30 bg-slate-950/95 border border-amber-500/70 flex flex-col pointer-events-auto shadow-2xl">
          <div className="round-buy-header flex items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-800">
            <div className="flex items-center gap-2 font-display font-bold text-base text-amber-400">
              <Backpack className="w-4 h-4" /> TACTICAL BACKPACK ({hud.backpack.items.length}/{hud.backpack.maxSlots} SLOTS)
            </div>
            <button
              type="button"
              onClick={() => setBackpackOpen(false)}
              className="p-1 bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 grid grid-cols-1 md:grid-cols-2 gap-3 overflow-y-auto flex-1">
            {/* Equipped Weapons & Attachments */}
            <div className="flex flex-col gap-2">
              <div className="text-[11px] font-mono text-slate-400 uppercase">EQUIPPED LOADOUT & ATTACHMENTS</div>
              {hud.slots.map((s, idx) => (
                <div key={idx} className="bg-slate-900 border border-slate-700 p-2.5">
                  <div className="flex justify-between items-center">
                    <span className="font-display font-bold text-xs text-white">
                      [{idx + 1}] {s.name} · {s.skinName}
                    </span>
                    <span className="font-mono text-xs text-amber-300 tabular-nums">
                      {s.category === 'melee' ? 'MELEE' : `${s.mag}/${s.maxMag} (${s.reserve})`}
                    </span>
                  </div>
                  {s.category !== 'melee' && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {(['scope', 'mag', 'grip'] as const).map((slotKey) => (
                        <span
                          key={slotKey}
                          className={`text-[10px] font-mono px-1.5 py-0.5 border ${
                            s.attachments[slotKey]
                              ? 'bg-cyan-950 border-cyan-500 text-cyan-300'
                              : 'bg-slate-950 border-slate-800 text-slate-500'
                          }`}
                        >
                          {slotKey.toUpperCase()}: {s.attachments[slotKey] ? s.attachments[slotKey] : 'NONE'}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              <div className="bg-slate-900 border border-slate-800 p-2 text-xs font-mono text-slate-300 flex justify-between">
                <span>VEST LV.{hud.vestLevel}</span>
                <span>HELMET LV.{hud.helmetLevel}</span>
                <span>BARRIER {hud.glooWalls}</span>
              </div>
            </div>

            {/* Backpack Slots */}
            <div className="flex flex-col gap-2">
              <div className="text-[11px] font-mono text-slate-400 uppercase">BACKPACK ITEMS</div>
              {hud.backpack.items.length === 0 ? (
                <div className="bg-slate-900/60 border border-slate-800 p-4 text-xs text-slate-400 text-center">
                  Backpack empty · Loot supplies across the island
                </div>
              ) : (
                hud.backpack.items.map((item) => (
                  <div
                    key={item.id}
                    className={`bg-slate-900 border p-2 flex items-center justify-between gap-2 ${RARITY_STYLES[item.rarity]}`}
                  >
                    <div className="min-w-0">
                      <div className="font-display font-bold text-xs truncate">
                        {item.name} <span className="font-mono text-white">x{item.count}</span>
                      </div>
                      <div className="text-[10px] font-mono uppercase opacity-80">{item.rarity}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {(item.kind === 'bandage' || item.kind === 'medkit' || item.kind === 'attachment' || item.kind === 'weapon') && (
                        <button
                          type="button"
                          onClick={() => engineRef.current?.useBackpackItem(item.id)}
                          className="px-2 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-bold cursor-pointer"
                        >
                          USE
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => engineRef.current?.dropBackpackItem(item.id)}
                        className="px-2 py-1 bg-slate-800 hover:bg-rose-700 text-slate-200 text-[10px] font-bold cursor-pointer"
                      >
                        DROP
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* HUD LAYOUT CUSTOMIZER BAR */}
      {layoutEditMode && (
        <section className={"fx-hud-editor"+(studioMinimized?" fx-hud-minimized":"")} aria-label="Custom HUD editor">
          <header className="fx-hud-head">
            <div><span>CONTROL STUDIO · LOCAL MATCH FROZEN</span><strong>{hudLayoutPreview?'PREVIEW ONLY':'CUSTOM HUD'}</strong></div>
            <div className="fx-hud-head-actions">
              <button type="button" aria-label={studioMinimized?'Show HUD settings panel':'Minimize HUD settings panel'} aria-expanded={!studioMinimized} onClick={()=>setStudioMinimized(v=>!v)}>{studioMinimized?'EDIT':'CANVAS'}</button>
              <button type="button" onClick={()=>setLayoutEditMode(false)} className="fx-hud-done">DONE</button>
            </div>
          </header>
          {studioMinimized?<div className="fx-hud-mini-info">{HUD_CONTROL_NAMES[selectedControl]} · {layoutConflicts.length?'Crowded layout; reopen editor':hudLayoutPreview?'Preview only':'Drag controls in the field'}</div>:<>
          <div className="fx-hud-styles" aria-label="HUD display templates">
            <span>QUICK STYLE · PREVIEW FIRST</span>
            <div>{HUD_STYLE_OPTIONS.map(option=><button type="button" key={option.id} title={option.description} onClick={()=>previewStyles(option.id)}>{option.name}</button>)}</div>
          </div>
          <div className="fx-hud-control-row">
            <label>EDIT CONTROL<select aria-label="Select HUD control" value={selectedControl} onChange={e=>setSelectedControl(e.target.value as HudControlKey)}>{HUD_CONTROLS.map(key=><option key={key} value={key}>{HUD_CONTROL_NAMES[key]}</option>)}</select></label>
            <button type="button" disabled={!!hudLayoutPreview} onClick={()=>patchControl(selectedControl,{...defaultHudLayout[selectedControl],opacity:undefined})}>RESET SELECTED</button>
          </div>
          <div className="fx-hud-adjust">
            <div className="fx-hud-sliders">
              <label><span>Size <b>{Math.round((displayedLayout[selectedControl]?.scale??1)*100)}%</b></span><input aria-label="Selected HUD control size" type="range" min={.7} max={1.45} step={.05} disabled={!!hudLayoutPreview} value={displayedLayout[selectedControl]?.scale??1} onChange={e=>patchControl(selectedControl,{scale:Number(e.target.value)})}/></label>
              <label><span>Opacity <b>{Math.round(hudControlOpacity(displayedLayout[selectedControl],settings.opacity)*100)}%</b></span><input aria-label="Selected HUD control opacity" type="range" min={.3} max={1} step={.05} disabled={!!hudLayoutPreview} value={hudControlOpacity(displayedLayout[selectedControl],settings.opacity)} onChange={e=>patchControl(selectedControl,{opacity:Number(e.target.value)})}/></label>
              <button type="button" disabled={!!hudLayoutPreview} onClick={()=>patchControl(selectedControl,{opacity:undefined})}>USE GLOBAL OPACITY</button>
            </div>
            <div className="fx-nudge">
              <button type="button" aria-label="Nudge selected HUD control up" disabled={!!hudLayoutPreview} onClick={()=>nudgeSelected(0,-1)}>↑</button>
              <div><button type="button" aria-label="Nudge selected HUD control left" disabled={!!hudLayoutPreview} onClick={()=>nudgeSelected(-1,0)}>←</button><button type="button" aria-label="Nudge selected HUD control down" disabled={!!hudLayoutPreview} onClick={()=>nudgeSelected(0,1)}>↓</button><button type="button" aria-label="Nudge selected HUD control right" disabled={!!hudLayoutPreview} onClick={()=>nudgeSelected(1,0)}>→</button></div>
              <label><input type="checkbox" checked={preciseNudge} onChange={e=>setPreciseNudge(e.target.checked)}/> 1 px precision</label>
            </div>
          </div>
          <div className="fx-hud-layout-tools">
            <label><input type="checkbox" checked={snapGrid} onChange={e=>setSnapGrid(e.target.checked)}/> 8 px snap grid</label>
            <span title="Coordinates follow the safe viewport">X {Math.round(dragPreview?.key===selectedControl?dragPreview.dx:(displayOffsets[selectedControl]??displayedLayout[selectedControl]).dx)} · Y {Math.round(dragPreview?.key===selectedControl?dragPreview.dy:(displayOffsets[selectedControl]??displayedLayout[selectedControl]).dy)}</span>
            <button type="button" disabled={!undoLayout||!!hudLayoutPreview} onClick={undoLast}>UNDO</button>
          </div>
          <div className="fx-hud-hint">Drag controls on the field. Safe placement avoids covered buttons; your saved layout is not changed by screen rotation. Select CANVAS for more room.</div>
          <div className={'fx-hud-fit-status'+(layoutConflicts.length?' fx-hud-fit-warning':'')} role="status">{layoutConflicts.length?'Crowded view: '+layoutConflicts.map(k=>HUD_CONTROL_NAMES[k]).join(', '):'Controls fitted to this viewport.'}</div>
          <div className="fx-hud-layout-tools">
            <button type="button" disabled={!!hudLayoutPreview} onClick={()=>{setHudLayoutPreview(null);commitLayout(defaultHudLayout);}} className="fx-hud-reset">RESET ALL CONTROLS</button>
            <button type="button" onClick={applyFitted} disabled={!!hudLayoutPreview||layoutConflicts.length>0||!Object.keys(displayOffsets).length}>KEEP FITTED POSITIONS</button>
          </div>
          <div className="w-full flex flex-wrap items-center gap-1 text-[10px] sm:text-xs font-mono">
            {([0,1,2] as const).map(i=><button type="button" key={i} aria-pressed={i===selectedHudSlot} onClick={()=>{setSelectedHudSlot(i);setHudLayoutPreview(null);setHudTransferMessage('');}}
              className={'px-2 py-1 border cursor-pointer '+(selectedHudSlot===i?'bg-amber-400 text-slate-950 border-amber-300':'border-slate-600 text-slate-200')}>HUD {i+1} · {hudSlots[i]?'SAVED':'EMPTY'}</button>)}
            <button type="button" disabled={!!hudLayoutPreview} onClick={()=>{onUpdateSettings(saveHudSlot({...settings,hudLayoutSlots:hudSlots},selectedHudSlot));setHudTransferMessage('Current layout stored in HUD '+(selectedHudSlot+1));}} className="px-2 py-1 border border-slate-500 text-slate-100 disabled:opacity-40">STORE HUD {selectedHudSlot+1}</button>
            <button type="button" disabled={!hudSlots[selectedHudSlot]} onClick={()=>{setHudLayoutPreview(hudSlots[selectedHudSlot]);setHudTransferMessage('Preview only, choose Apply to use it');}} className="px-2 py-1 border border-cyan-400 text-cyan-300 disabled:opacity-40">PREVIEW SLOT</button>

          </div>
          <details className="w-full text-[11px] text-slate-200">
            <summary className="cursor-pointer font-mono text-cyan-300">IMPORT / EXPORT LAYOUT</summary>
            <div className="mt-1 grid gap-1">
              <textarea aria-label="HUD layout transfer JSON" className="h-14 w-full bg-slate-900 border border-slate-600 p-1 font-mono text-[10px] text-white" maxLength={12000} value={hudTransfer} onChange={e=>setHudTransfer(e.target.value)} placeholder="Paste exported Apex HUD JSON"/>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={()=>{setHudTransfer(exportHudLayout(projectedLayout(displayedLayout,displayOffsets)));setHudTransferMessage('Copy the JSON above to back up this layout');}} className="border border-slate-500 px-2 py-1">EXPORT SHOWN</button>
                <button type="button" onClick={()=>{const imported=importHudLayout(hudTransfer);if(imported){setHudLayoutPreview(imported);setHudTransferMessage('Import preview; Apply to use');}else setHudTransferMessage('Invalid Apex HUD layout (complete v1, v2, v3 or v4 required)');}} className="border border-slate-500 px-2 py-1">IMPORT PREVIEW</button>
              </div>
            </div>
          </details>
          </>}
          {hudLayoutPreview&&<div className="fx-hud-preview-actions">
            <button type="button" onClick={applyFitted} disabled={layoutConflicts.length>0} className="fx-hud-apply">APPLY PREVIEW</button>
            <button type="button" onClick={restoreActive}>RESTORE CURRENT</button>
          </div>}
          {hudTransferMessage&&!studioMinimized&&<div className="w-full text-[10px] text-cyan-100" role="status">{hudTransferMessage}</div>}
        </section>
      )}

      {hud.phase==='round_end'&&!isPaused&&!mapOpen&&!backpackOpen&&!layoutEditMode&&<RoundIntermission hud={hud}/>}
      {/* BETWEEN-ROUND CLASH SQUAD BUY STORE */}
      {hud.phase === 'buy' && !isPaused && (
        <div className="round-buy-shell fixed inset-x-4 top-20 bottom-28 max-w-4xl mx-auto z-30 bg-slate-950/95 border border-amber-500/70 flex flex-col pointer-events-auto shadow-2xl">
          <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-800">
            <div className="flex items-center gap-2 font-display font-bold text-base text-amber-400">
              <ShoppingCart className="w-4 h-4" /> ROUND {hud.round} · LOCAL PREPARATION
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <PreparationClock hud={hud}/>
              <span className="font-mono font-bold text-sm text-emerald-400 tabular-nums">
                CS CASH: ${hud.csMoney}
              </span>
              <button
                type="button"
                onClick={() => engineRef.current?.skipBuyPhase()}
                className="px-4 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs cursor-pointer"
              >
                READY NOW
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {WEAPONS.filter((w) => w.price > 0)
              .slice(0, 12)
              .map((w) => {
                const afford = hud.csMoney >= w.price;
                const owned = hud.slots[0]?.id === w.id || hud.slots[1]?.id === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    disabled={!afford || owned}
                    onClick={() => engineRef.current?.buyCsItem('weapon', w.id)}
                    className={`p-2.5 border text-left cursor-pointer ${
                      owned
                        ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300'
                        : afford
                          ? 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-white'
                          : 'bg-slate-900/40 border-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <div className="font-display font-bold text-xs">{w.name}</div>
                    <div className="text-[10px] text-amber-300 truncate">{w.skinName}</div>
                    <div className="font-mono text-xs font-bold mt-1 tabular-nums">{owned ? 'EQUIPPED' : `$${w.price}`}</div>
                  </button>
                );
              })}

            <button
              type="button"
              disabled={hud.csMoney < 400}
              onClick={() => engineRef.current?.buyCsItem('vest')}
              className="p-2.5 bg-slate-900 hover:bg-slate-800 border border-cyan-600/60 text-left cursor-pointer"
            >
              <div className="font-display font-bold text-xs text-cyan-300">VEST & HELMET LV.3</div>
              <div className="font-mono text-xs font-bold text-white mt-1">$400</div>
            </button>
            <button
              type="button"
              disabled={hud.csMoney < 300}
              onClick={() => engineRef.current?.buyCsItem('gloo')}
              className="p-2.5 bg-slate-900 hover:bg-slate-800 border border-sky-600/60 text-left cursor-pointer"
            >
              <div className="font-display font-bold text-xs text-sky-300">+2 BARRIER WALLS</div>
              <div className="font-mono text-xs font-bold text-white mt-1">$300</div>
            </button>
            <button
              type="button"
              disabled={hud.csMoney < 200}
              onClick={() => engineRef.current?.buyCsItem('medkit')}
              className="p-2.5 bg-slate-900 hover:bg-slate-800 border border-emerald-600/60 text-left cursor-pointer"
            >
              <div className="font-display font-bold text-xs text-emerald-300">+2 MEDKITS</div>
              <div className="font-mono text-xs font-bold text-white mt-1">$200</div>
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM HUD: UTILITY + HP/ARMOR + WEAPON CARDS */}
      <div className="hud-bottom absolute bottom-0 inset-x-0 p-2 sm:p-3 flex flex-wrap sm:flex-nowrap items-end justify-between gap-1.5 sm:gap-2">
        {/* Bottom-Left Utility Buttons */}
        <div className="hud-utility order-2 sm:order-1 flex items-center gap-1 sm:gap-1.5 pointer-events-auto shrink-0">
          <button
            type="button"
            {...utilityLayout('bag')}
            onClick={() => !layoutEditMode&&setBackpackOpen((v) => !v)}
            aria-label="Open Backpack"
            className={`px-2 sm:px-2.5 py-1.5 sm:py-2 border text-[11px] sm:text-xs font-mono cursor-pointer flex items-center gap-1 ${
              backpackOpen
                ? 'bg-amber-500 text-slate-950 border-amber-200'
                : 'bg-slate-950/90 hover:bg-slate-800 border-amber-500/60 text-amber-300'
            }`}
          >
            <Backpack className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">BAG</span>
          </button>

          <button
            type="button"
            {...utilityLayout('barrier')}
            onClick={() => !layoutEditMode&&engineRef.current?.triggerGlooWall()}
            aria-label="Deploy Flux Wall" title={'Deploy Flux Wall ['+label('KeyQ')+']'}
            className="px-1.5 sm:px-2 py-1.5 sm:py-2 bg-slate-950/90 hover:bg-slate-800 border border-cyan-400/60 text-white text-[11px] sm:text-xs font-mono cursor-pointer flex items-center gap-1"
          >
            <Shield className="w-3.5 h-3.5 text-cyan-400" />
            <span>{hud.glooWalls}</span>
          </button>

          <button
            type="button"
            {...utilityLayout('medkit')}
            onClick={() => !layoutEditMode&&engineRef.current?.triggerMedkit()}
            aria-label="Use medkit" title={'Use Medkit ['+label('Digit4')+']'}
            className="px-1.5 sm:px-2 py-1.5 sm:py-2 bg-slate-950/90 hover:bg-slate-800 border border-emerald-400/60 text-white text-[11px] sm:text-xs font-mono cursor-pointer flex items-center gap-1"
          >
            <Heart className="w-3.5 h-3.5 text-emerald-400" />
            <span>{hud.medkits}</span>
          </button>

          {(hud.mode.startsWith('br_')||layoutEditMode) && (
            <button
              type="button"
              {...utilityLayout('bandage')}
              onClick={() => !layoutEditMode&&engineRef.current?.triggerBandage()}
              aria-label="Use bandage" title={'Use Bandage ['+label('KeyV')+']'}
              className="px-1.5 sm:px-2 py-1.5 sm:py-2 bg-slate-950/90 hover:bg-slate-800 border border-slate-500 text-white text-[11px] sm:text-xs font-mono cursor-pointer flex items-center gap-1"
            >
              <PlusSquare className="w-3.5 h-3.5 text-slate-300" />
              <span>{hud.bandages}</span>
            </button>
          )}

          <button
            type="button"
            {...utilityLayout('skill')} aria-label="Activate skill"
            title={hud.skillName+' ['+label('KeyE')+']'} onClick={() => !layoutEditMode&&engineRef.current?.triggerSkill()}
            className={`px-1.5 sm:px-2 py-1.5 sm:py-2 border text-[11px] sm:text-xs font-mono cursor-pointer flex items-center gap-1 ${
              hud.skillActive
                ? 'bg-amber-500 text-slate-950 border-amber-200'
                : 'bg-slate-950/90 hover:bg-slate-800 border-amber-500/50 text-amber-300'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{hud.skillCooldown > 0 ? `${hud.skillCooldown}s` : label('KeyE')}</span>
          </button>
        </div>

        {/* Bottom-Center HP / EP / Armor Bars */}
        <div {...utilityLayout('vitals')} role="group" aria-label="Health and armor indicator" className={"hud-health order-1 basis-full sm:basis-auto sm:order-2 max-w-[270px] mx-auto w-full bg-slate-950/92 border border-slate-700 px-2 py-1 sm:py-1.5"+(layoutEditMode?" pointer-events-auto":" pointer-events-none")}>
          <div className="flex justify-between gap-2 text-[10px] sm:text-[11px] font-mono mb-1 tabular-nums whitespace-nowrap">
            <span className="text-amber-300">EP {hud.ep}</span>
            <span className="text-cyan-300">ARM {hud.armor}</span>
            <span className="text-white font-bold">HP {hud.hp}</span>
          </div>
          <div className="h-1.5 bg-slate-800 mb-1">
            <div className="h-full bg-amber-400" style={{ width: `${Math.min(100, (hud.ep / 200) * 100)}%` }} />
          </div>
          <div className="h-2 bg-slate-800">
            <div
              className={`h-full transition-all ${hud.isKnocked ? 'bg-red-600' : 'bg-slate-100'}`}
              style={{ width: `${Math.max(0, (hud.hp / hud.maxHp) * 100)}%` }}
            />
          </div>
        </div>

        {/* Bottom-Right Weapon Slots & Ammo */}
        <div {...utilityLayout('slots')} role="group" aria-label="Weapon slots and ammo" className="hud-slots order-3 flex items-center gap-1 sm:gap-1.5 pointer-events-auto shrink-0">
          {hud.slots.map((s, idx) => {
            const active = hud.activeSlot === idx;
            return (
              <button
                key={`${s.id}_${idx}`}
                type="button"
                aria-label={'Slot '+(idx+1)+': '+s.name+(active?' (equipped)':'')}
                title={s.name}
                onClick={() => !layoutEditMode&&engineRef.current?.switchWeaponSlot(idx as 0 | 1 | 2)}
                className={`px-2 py-1.5 border text-left cursor-pointer ${
                  active
                    ? 'bg-slate-950/95 border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.28)] min-w-[74px] sm:min-w-[88px]'
                    : 'block bg-slate-950/88 border-slate-700 hover:bg-slate-900 max-w-[21vw] sm:min-w-[80px]'
                }`}
              >
                <div className={`text-[10px] font-mono truncate ${active ? 'text-amber-300 font-bold' : 'text-slate-400'}`}>
                  [{idx + 1}] {inDropPhase&&!active&&!layoutEditMode?'':s.name}
                </div>
                <div className="font-mono font-bold text-xs text-white tabular-nums">
                  {s.category === 'melee' ? 'MELEE' : hud.isReloading && active ? 'RELOAD...' : `${s.mag}/${s.reserve}`}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* TOUCH VIRTUAL CONTROLS & CUSTOM HUD LAYOUT */}
      {(showTouchControls || layoutEditMode) && !isPaused && !mapOpen && !backpackOpen && (hud.phase === 'active' || hud.phase === 'freefall' || hud.phase === 'parachuting' || layoutEditMode) && (
        <>
          {splitDriving&&!layoutEditMode?<VehicleTouchPad engineRef={engineRef}/>:<>
          {/* Left Virtual Joystick */}
          <div
            data-hud-control="joystick" data-hud-selected={layoutEditMode&&selectedControl==='joystick'?'true':undefined} style={controlStyle('joystick')}
            onPointerDown={(e) => {
              if (layoutEditMode) startLayoutDrag('joystick', e);
              else handleJoyStart(e);
            }}
            onPointerMove={(e) => {
              if (layoutEditMode) moveLayoutDrag(e);
              else handleJoyMove(e);
            }}
            onPointerUp={(e)=>{if(layoutEditMode)endLayoutDrag(e);else handleJoyEnd(e);}}
            onPointerCancel={(e)=>{if(layoutEditMode)endLayoutDrag(e,false);else handleJoyEnd(e);}}
            onLostPointerCapture={(e)=>{if(layoutEditMode)endLayoutDrag(e,false);else handleJoyEnd(e);}}
            aria-label="Movement joystick" data-joystick-mode={layoutEditMode?'fixed':settings.joystickMode??'fixed'}
            className={`hud-joystick absolute bottom-28 left-4 w-24 h-24 sm:w-28 sm:h-28 rounded-full pointer-events-auto flex items-center justify-center touch-none ${
              layoutEditMode && selectedControl === 'joystick' ? 'border-amber-400' : 'border-white/30'
            }`}
          >
            <div aria-hidden="true" className="hud-stick-visual absolute inset-0 rounded-full border-2 bg-slate-950/40 pointer-events-none flex items-center justify-center"
              style={{transform:`translate(${joyAnchor.x}px, ${joyAnchor.y}px)`}}>
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-amber-400/80 border-2 border-white"
                style={{transform:`translate(${joyOffset.x}px, ${joyOffset.y}px)`}}/>
            </div>
          </div>

          {(!inDropPhase&&!hud.inVehicle||layoutEditMode)&&<button type="button" {...utilityLayout('run')}
            aria-label="Run" aria-pressed={runEnabled} title="Toggle running while moving forward"
            className={'hud-action hud-run absolute left-4 w-12 h-12 border bg-slate-950/80 pointer-events-auto flex items-center justify-center '+(runEnabled?'border-amber-300 text-amber-200':'border-cyan-400 text-cyan-200')}
            onClick={()=>{if(!layoutEditMode)setRunEnabled(engineRef.current?.setTouchRun(!runEnabled)??false);}}>
            <span className="fx-action-icon"><Footprints aria-hidden="true"/><small>{runEnabled?'RUN ON':'RUN'}</small></span>
          </button>}

          {/* Right Action Buttons (Individually movable/scalable in HUD Layout Mode) */}
          {(!inDropPhase||layoutEditMode)&&<>
          <button
            type="button"
            aria-label="Aim" data-hud-control="scope" data-hud-selected={layoutEditMode&&selectedControl==='scope'?'true':undefined} style={controlStyle('scope')}
            onPointerDown={(e) => startLayoutDrag('scope', e)}
            onPointerMove={moveLayoutDrag}
            onPointerUp={(e)=>endLayoutDrag(e)}
            onPointerCancel={(e)=>endLayoutDrag(e,false)}
            onLostPointerCapture={(e)=>endLayoutDrag(e,false)}
            onClick={() => !layoutEditMode && engineRef.current?.toggleAim()}
            className={`hud-action hud-scope absolute bottom-44 right-20 w-12 h-12 bg-slate-950/80 border text-[10px] font-bold flex items-center justify-center pointer-events-auto ${
              layoutEditMode && selectedControl === 'scope' ? 'border-amber-400 text-amber-300' : 'border-cyan-400 text-cyan-300'
            }`}
          >
            <span className="fx-action-icon"><Crosshair aria-hidden="true"/><small>{scope==='open'?'SCOPE':virtualScopeLabel(scope)}</small></span>
          </button>

          <button
            type="button"
            aria-label="Jump" data-hud-control="jump" data-hud-selected={layoutEditMode&&selectedControl==='jump'?'true':undefined} style={controlStyle('jump')}
            onPointerDown={(e) => startLayoutDrag('jump', e)}
            onPointerMove={moveLayoutDrag}
            onPointerUp={(e)=>endLayoutDrag(e)}
            onPointerCancel={(e)=>endLayoutDrag(e,false)}
            onLostPointerCapture={(e)=>endLayoutDrag(e,false)}
            onClick={() => !layoutEditMode && engineRef.current?.triggerJump()}
            className={`hud-action hud-jump absolute bottom-44 right-4 w-12 h-12 bg-slate-950/80 border text-white text-[10px] font-bold flex items-center justify-center pointer-events-auto ${
              layoutEditMode && selectedControl === 'jump' ? 'border-amber-400' : 'border-slate-400'
            }`}
          >
            <span className="fx-action-icon"><ArrowUp aria-hidden="true"/><small>JUMP</small></span>
          </button>

          <button
            type="button"
            aria-label="Crouch" data-hud-control="crouch" data-hud-selected={layoutEditMode&&selectedControl==='crouch'?'true':undefined} style={controlStyle('crouch')}
            onPointerDown={(e) => startLayoutDrag('crouch', e)}
            onPointerMove={moveLayoutDrag}
            onPointerUp={(e)=>endLayoutDrag(e)}
            onPointerCancel={(e)=>endLayoutDrag(e,false)}
            onLostPointerCapture={(e)=>endLayoutDrag(e,false)}
            onClick={() => !layoutEditMode && engineRef.current?.triggerCrouch()}
            className={`hud-action hud-crouch absolute bottom-28 right-36 w-12 h-12 bg-slate-950/80 border text-white text-[10px] font-bold flex items-center justify-center pointer-events-auto ${
              layoutEditMode && selectedControl === 'crouch' ? 'border-amber-400' : 'border-slate-400'
            }`}
          >
            <span className="fx-action-icon"><ArrowDown aria-hidden="true"/><small>CROUCH</small></span>
          </button>

          <button
            type="button"
            aria-label="Reload" data-hud-control="reload" data-hud-selected={layoutEditMode&&selectedControl==='reload'?'true':undefined} style={controlStyle('reload')}
            onPointerDown={(e) => startLayoutDrag('reload', e)}
            onPointerMove={moveLayoutDrag}
            onPointerUp={(e)=>endLayoutDrag(e)}
            onPointerCancel={(e)=>endLayoutDrag(e,false)}
            onLostPointerCapture={(e)=>endLayoutDrag(e,false)}
            onClick={() => !layoutEditMode && engineRef.current?.triggerReload()}
            className={`hud-action hud-reload absolute bottom-28 right-20 w-12 h-12 bg-slate-950/80 border text-white text-[10px] font-bold flex items-center justify-center pointer-events-auto ${
              layoutEditMode && selectedControl === 'reload' ? 'border-amber-400' : 'border-slate-400'
            }`}
          >
            <span className="fx-action-icon"><RefreshCw aria-hidden="true"/><small>RELOAD</small></span>
          </button>

          <button
            type="button"
            data-hud-control="fire" data-hud-selected={layoutEditMode&&selectedControl==='fire'?'true':undefined} style={controlStyle('fire')}
            onPointerDown={(e) => {
              if (layoutEditMode) startLayoutDrag('fire', e);
              else if(fireOwner.current.begin(e.pointerId)){capture(e.currentTarget,e.pointerId);fireDrag.current.begin(e.pointerId,e.clientX,e.clientY);engineRef.current?.setTouchFire(true);}
            }}
            onPointerMove={handleFireDrag}
            onPointerUp={(e)=>{if(layoutEditMode)endLayoutDrag(e);else handleFireEnd(e);}}
            onLostPointerCapture={(e)=>{if(layoutEditMode)endLayoutDrag(e,false);else handleFireEnd(e);}}
            onPointerCancel={(e)=>{if(layoutEditMode)endLayoutDrag(e,false);else handleFireEnd(e);}}
            aria-label="Fire"
            className={`hud-action hud-fire absolute bottom-28 right-4 w-14 h-14 bg-red-600/90 border-2 text-white font-display font-bold text-xs flex items-center justify-center pointer-events-auto ${
              layoutEditMode && selectedControl === 'fire' ? 'border-amber-300' : 'border-white'
            }`}
          >
            <span className="fx-action-icon"><Crosshair aria-hidden="true"/><small>FIRE</small></span>
          </button>
          </>}
          </>}
        </>
      )}

      {/* PAUSE OVERLAY */}
      {isPaused && hud.phase !== 'match_end' && (
        <div className="fixed inset-0 z-40 bg-slate-950/85 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-sm max-h-[95dvh] overflow-y-auto bg-slate-900 border border-amber-500/60 p-6 flex flex-col gap-3 text-center">
            <div className="font-display font-bold text-2xl text-amber-400 tracking-wider">MATCH PAUSED</div>
            <MasterAudioControl settings={settings} onChange={onUpdateSettings}/>
            <ControlsHelp touch={showTouchControls} bindings={settings.bindings}/>
            {showTouchControls&&<details className="pause-touch-settings text-left">
              <summary>Adjust touch controls</summary>
              <TouchCalibration settings={settings} onChange={onUpdateSettings}/>
            </details>}
            {settings.telemetry&&<GraphicsDiagnostics sample={hud.diagnostics} detail paused/>}
            {settings.matchCaptions&&<RecentMatchCaptions history={captions.history}/>}
            {!showTouchControls&&<p className="text-xs text-slate-300">
              {label('Space')} Jump · {label('KeyR')} Reload · {label('Tab')} Bag · {label('KeyM')} Map · {label('Digit4')} Heal · {label('KeyQ')} Cover · {label('KeyE')} Skill · {label('KeyF')} Interact · {label('KeyX')} Shoulder
            </p>}
            <button
              type="button"
              onClick={onTogglePause}
              className="py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm tracking-wider cursor-pointer"
            >
              RESUME MATCH
            </button>
            <button type="button" className="py-2 border border-cyan-300/60 text-cyan-200 cursor-pointer text-sm"
              onClick={()=>engineRef.current?.saveFrame()}>Save scene as PNG · F8</button>
            <button
              type="button"
              onClick={onReturnLobby}
              className="py-3 bg-slate-800 hover:bg-slate-700 text-white font-display font-bold text-sm tracking-wider border border-slate-600 cursor-pointer"
            >
              RETURN TO LOBBY
            </button>
          </div>
        </div>
      )}

      {/* MATCH END / LOCAL CAREER REPORT */}
      {hud.phase === 'match_end' && (
        <MatchResults hud={hud} record={completedRecord} profile={profile}
          onPlayAgain={onPlayAgain} onReturnLobby={onReturnLobby} onOpenCareer={onOpenCareer}/>
      )}
    </div>
  );
};
