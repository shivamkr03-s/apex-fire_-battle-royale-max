import {setupOutdoorEnvironment,createOutdoorLights} from '../game/three/outdoorLighting';
import {addSky} from '../game/three/landscape';
import {updateGrassDetail} from '../game/three/grassVisual';
import {updatePalmDetail} from '../game/three/palmVisual';
import {useEffect,useRef,useState} from 'react';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {type MapId,type GraphicsPreset,MAPS_INFO} from '../game/catalog';
import {sunSites,coastSites} from '../game/three/coast';
import {isIsland} from '../game/mapCartography';
import {IslandChart} from './IslandChart';
import type {VehicleInstance} from '../game/three/vehicleBuilder';
import {updateVehicleVisuals,disposeVehicleVisuals} from '../game/three/vehicleVisual';
import {buildCombatWorld} from '../game/three/worldBuilder';
import {createTexturePack,createConfiguredRenderer,releaseConfiguredRenderer} from '../game/three/materials';
import {disposeTree} from '../game/animation/skin';
import {prepareWoodlandDetail,updateWoodlandDetail,disposeWoodlandDetail} from '../game/three/forestVisual';

const cache=new Map<MapId,string>();
export const previewPixelRatio=(preset:GraphicsPreset,dpr:number)=>Math.min(preset==='low'?1:1.25,Math.max(.5,Number.isFinite(dpr)?dpr:1));
const sites=(id:MapId)=>id==='suryagarh'?sunSites:id==='ember_coast'?coastSites:[];
export function MapViewer({id,preset,update}:{id:MapId,preset:GraphicsPreset,update:(value:Map<MapId,string>)=>void}){
  const host=useRef<HTMLDivElement>(null);
  const [focus,setFocus]=useState(0);
  const [status,setStatus]=useState<'loading'|'ready'|'unavailable'>('loading');
  const move=useRef<(i:number)=>void>(()=>{});
  useEffect(()=>{
    const el=host.current!;
    setStatus('loading');setFocus(0);
    let renderer:T.WebGLRenderer,software=false;
    try{const configured=createConfiguredRenderer(el,preset);renderer=configured.renderer;software=configured.isSoftwareGl;}catch{setStatus('unavailable');return;}
    renderer.setPixelRatio(previewPixelRatio(preset,devicePixelRatio));
    const pack=createTexturePack(renderer);
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(47,1,.2,5200);
    scene.background=new T.Color(0x9fbec9);addSky(scene,id);
    const env=setupOutdoorEnvironment(scene,id,preset,software);createOutdoorLights(scene,id);
    const controls=new OrbitControls(camera,renderer.domElement);
    controls.minDistance=6;controls.maxPolarAngle=1.51;controls.maxDistance=2550;
    let world:T.Group|undefined,disposed=false,frame=0;
    let vehicles:VehicleInstance[]=[];
    const render=()=>{if(world){updateVehicleVisuals(vehicles,camera.position,preset,camera.position.y-controls.target.y>100,software);updateGrassDetail(world,controls.target.x,controls.target.z,preset,camera.position.y-controls.target.y>100,software);updatePalmDetail(world,controls.target.x,controls.target.z,preset,camera.position.y-controls.target.y>100,software);updateWoodlandDetail(world,controls.target.x,controls.target.z,preset,false,software);}renderer.render(scene,camera);};
    const resize=()=>{
      const w=el.clientWidth||320,h=el.clientHeight||230;
      renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();render();
    };
    const ro=new ResizeObserver(resize);ro.observe(el);resize();
    const view=(key:MapId,index:number)=>{
      const area=sites(key)[index];
      const [,x,z]=area??['',0,0];
      const d=area?70:key==='emerald_island'?86:key==='meridian_court'?99:43;
      controls.target.set(x,2,z+(area?19:0));
      camera.position.copy(controls.target).add(new T.Vector3(d*.49,d*.47,d*.72));
      controls.update();render();
    };
    move.current=i=>view(id,i);
    const timers:number[]=[];
    const snapshot=()=>{
      if(disposed||!world)return;
      try{render();cache.set(id,renderer.domElement.toDataURL('image/jpeg',.82));update(new Map(cache));}
      catch{setStatus('unavailable');}
    };
    // Only build the map the player selected. The former background loop
    // constructed every other full world, competing with the lobby on phones.
    frame=requestAnimationFrame(()=>{
      if(disposed)return;
      try{
        const built=buildCombatWorld(id,pack);world=built.group;vehicles=built.vehicles;scene.add(world);prepareWoodlandDetail(world,preset,software);view(id,0);
        controls.addEventListener('change',render);snapshot();setStatus('ready');
        void pack.ready?.then(snapshot).catch(()=>{});void env.ready.then(snapshot);
        // A few bounded draws reveal asynchronously loaded original geometry.
        for(const ms of [400,1200,2200])timers.push(window.setTimeout(snapshot,ms));
      }catch{setStatus('unavailable');}
    });
    return ()=>{disposed=true;cancelAnimationFrame(frame);timers.forEach(clearTimeout);move.current=()=>{};ro.disconnect();controls.dispose();if(world)disposeWoodlandDetail(world);disposeVehicleVisuals(vehicles);disposeTree(scene);env.dispose();pack.dispose();releaseConfiguredRenderer(renderer);};
  },[id,preset,update]);
  return <section className="mb-5">
    <h2 className="font-display text-lg text-white">{MAPS_INFO[id].name}</h2>
    <div className="relative h-56 w-full my-2 overflow-hidden bg-slate-950">
      <div ref={host} className="absolute inset-0 cursor-grab"/>
      {status!=='ready'&&<div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/95 text-center text-cyan-100">
        {isIsland(id)&&<svg aria-label="2D island chart" viewBox="0 0 96 96" className="w-full min-h-0 flex-1"><IslandChart id={id} expanded/></svg>}
        <p role="status" className="px-3 py-1 text-xs">{status==='loading'?'Preparing selected 3D map…':'3D preview unavailable. You can still select the map.'}</p>
      </div>}
    </div>
    {status==='ready'&&sites(id).length>0&&<select className="p-2 bg-slate-950 text-cyan-200 w-full text-sm" aria-label="Preview district" value={focus} onChange={e=>{setFocus(+e.target.value);move.current(+e.target.value)}}>
    {sites(id).map(([name],i)=><option key={name} value={i}>{name}</option>)}</select>}
    <p className="text-xs text-slate-400 mt-2">Drag to orbit · Scroll or pinch to zoom</p>
  </section>
}
