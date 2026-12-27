import {useEffect,useRef,useState} from 'react';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {type MapId,MAPS_INFO} from '../game/catalog';
import {sunSites,coastSites} from '../game/three/coast';
import {buildCombatWorld} from '../game/three/worldBuilder';
import {createTexturePack,releaseConfiguredRenderer} from '../game/three/materials';
import {disposeTree} from '../game/animation/skin';

const cache=new Map<MapId,string>();
const sites=(id:MapId)=>id==='suryagarh'?sunSites:id==='ember_coast'?coastSites:[];
export function MapViewer({id,update}:{id:MapId,update:(value:Map<MapId,string>)=>void}){
  const host=useRef<HTMLDivElement>(null);
  const [focus,setFocus]=useState(0);
  const move=useRef<(i:number)=>void>(()=>{});
  useEffect(()=>{
    const el=host.current!;
    const renderer=new T.WebGLRenderer({antialias:true});
    renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));
    el.appendChild(renderer.domElement);
    const pack=createTexturePack(renderer);
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(47,1,.2,5200);
    scene.background=new T.Color(0x9fbec9);
    scene.fog=new T.FogExp2(0xc9d9db,.00145);
    const sun=new T.DirectionalLight(0xffe3b3,2.6);
    sun.position.set(70,65,22);
    scene.add(sun,new T.HemisphereLight(0xe4f4ff,0x94826a,1.95));
    const controls=new OrbitControls(camera,renderer.domElement);
    controls.minDistance=6;controls.maxPolarAngle=1.51;controls.maxDistance=2550;
    const render=()=>renderer.render(scene,camera);
    const resize=()=>{
      const w=el.clientWidth||320,h=el.clientHeight||230;
      renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();render();
    };
    const ro=new ResizeObserver(resize);ro.observe(el);resize();
    const view=(key:MapId,index:number)=>{
      const area=sites(key)[index];
      const [,x,z]=area??['',0,0];
      const d=area?70:key==='emerald_island'?86:43;
      controls.target.set(x,2,z+(area?19:0));
      camera.position.copy(controls.target).add(new T.Vector3(d*.49,d*.47,d*.72));
      controls.update();render();
    };
    move.current=i=>view(id,i);
    const world=buildCombatWorld(id,pack).group;
    scene.add(world);view(id,0);
    controls.addEventListener('change',render);
    const snapshot=(key:MapId)=>{
      cache.set(key,renderer.domElement.toDataURL('image/jpeg',.86));update(new Map(cache));
    };
    snapshot(id);
    const queue=(Object.keys(MAPS_INFO) as MapId[]).filter(k=>!cache.has(k)&&
      (sites(k).length>0||k==='emerald_island')===(sites(id).length>0||id==='emerald_island'));
    let timer=0;
    function next(){
      const key=queue.shift();if(!key)return;
      const pos=camera.position.clone(),target=controls.target.clone();
      const other=buildCombatWorld(key,pack).group;
      scene.remove(world);scene.add(other);view(key,0);snapshot(key);
      scene.remove(other);disposeTree(other);scene.add(world);
      camera.position.copy(pos);controls.target.copy(target);controls.update();render();
      timer=window.setTimeout(next,250);
    }
    timer=window.setTimeout(next,300);
    return ()=>{clearTimeout(timer);ro.disconnect();controls.dispose();disposeTree(scene);pack.dispose();releaseConfiguredRenderer(renderer);};
  },[id,update]);
  return <section className="mb-5">
    <h2 className="font-display text-lg text-white">{MAPS_INFO[id].name}</h2>
    <div ref={host} className="h-56 w-full my-2 overflow-hidden cursor-grab"/>
    {sites(id).length>0&&<select className="p-2 bg-slate-950 text-cyan-200 w-full text-sm" aria-label="Preview district" value={focus} onChange={e=>{setFocus(+e.target.value);move.current(+e.target.value)}}>
    {sites(id).map(([name],i)=><option key={name} value={i}>{name}</option>)}</select>}
    <p className="text-xs text-slate-400 mt-2">Drag to orbit · Scroll or pinch to zoom</p>
  </section>
}
