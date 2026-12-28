import {disposeTree} from '../animation/skin';
import * as THREE from 'three';
import type {GraphicsPreset,WeaponDef} from '../catalog';
import {afterDraw,createConfiguredRenderer,releaseConfiguredRenderer,setupStudioEnvironment} from './materials';
import {buildWeaponMesh} from './weaponBuilder';
import {embellishObsidianExhibition,hasObsidianExhibition} from './obsidianExhibition';
import {createShowroomFinish,ownShowroomGeometry,fitShowroomProp,showroomCameraDistance} from './armoryPresentation';

export class WeaponPreviewScene{
  private container:HTMLElement;
  private renderer:THREE.WebGLRenderer;
  private isSoftwareGl:boolean;
  private scene:THREE.Scene;
  private camera:THREE.PerspectiveCamera;
  private envTex:THREE.Texture;
  private finish?:THREE.Texture;
  private observer?:ResizeObserver;
  private weaponHolder=new THREE.Group();
  private auraRing:THREE.Mesh<THREE.RingGeometry,THREE.MeshBasicMaterial>;
  private accentLight:THREE.DirectionalLight;
  private yaw=.45;
  private pitch=.12;
  private autoRotate=true;
  private pointers=new Map<number,{x:number;y:number}>();
  private disposed=false;
  private timerHandle:number|null=null;
  private lastTime=performance.now();
  private displayed='';
  private detailArt:boolean;
  private ornamentPulse?:THREE.MeshStandardMaterial;

  constructor(container:HTMLElement,weapon:WeaponDef,evoLevel:number,preset:GraphicsPreset='high',resolutionScale=0){
    this.container=container;
    const {renderer,isSoftwareGl}=createConfiguredRenderer(container,preset,resolutionScale);
    this.renderer=renderer;this.isSoftwareGl=isSoftwareGl;
    this.detailArt=!isSoftwareGl&&preset!=='low';
    if(preset!=='low')this.finish=createShowroomFinish();
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x07131d);
    const w=container.clientWidth||640,h=container.clientHeight||420;
    this.camera=new THREE.PerspectiveCamera(36,w/h,.05,50);
    this.envTex=setupStudioEnvironment(renderer,this.scene);
    this.scene.environmentIntensity=.76;
    this.scene.add(new THREE.HemisphereLight(0xb7d5e7,0x2b3c4a,1.05));
    const key=new THREE.DirectionalLight(0xfff1df,2.5);key.position.set(2.5,3,3);this.scene.add(key);
    const rim=new THREE.DirectionalLight(0x83b6e1,1.6);rim.position.set(-2.5,1.5,-2);this.scene.add(rim);
    this.accentLight=new THREE.DirectionalLight(new THREE.Color(weapon.glowColor),.6);
    this.accentLight.position.set(0,1,-2.5);this.scene.add(this.accentLight);
    // Compact, original display podium, reflective dark materials and a thin
    // collector-color ring rather than a large saturated floating effect.
    const podium=new THREE.Mesh(new THREE.CylinderGeometry(.62,.66,.065,48),new THREE.MeshStandardMaterial({
      color:0x33434b,metalness:.5,roughness:.63
    }));
    podium.position.y=-.52;this.scene.add(podium);
    const deck=new THREE.Mesh(new THREE.CylinderGeometry(.57,.585,.009,48),new THREE.MeshStandardMaterial({
      color:0x101f28,metalness:.46,roughness:.76
    }));
    deck.position.y=-.482;this.scene.add(deck);
    this.auraRing=new THREE.Mesh(new THREE.RingGeometry(.54,.548,64),new THREE.MeshBasicMaterial({
      color:new THREE.Color(weapon.glowColor),side:THREE.DoubleSide,transparent:true,opacity:.72,depthWrite:false
    }));
    this.auraRing.rotation.x=-Math.PI/2;this.auraRing.position.y=-.474;this.scene.add(this.auraRing);
    const ticks=new THREE.InstancedMesh(new THREE.BoxGeometry(.024,.004,.007),new THREE.MeshBasicMaterial({color:0x9cb6bb}),20);
    const matrix=new THREE.Matrix4();
    for(let i=0;i<20;i++){
      const a=i*Math.PI*2/20;matrix.makeRotationY(-a);matrix.setPosition(.595*Math.cos(a),-.476,.595*Math.sin(a));ticks.setMatrixAt(i,matrix);
    }
    this.scene.add(ticks);
    this.scene.add(this.weaponHolder);this.setWeapon(weapon,evoLevel);this.fitCamera();
    this.autoRotate=!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const dom=renderer.domElement;
    dom.style.touchAction='none';
    dom.addEventListener('wheel',this.onWheel,{passive:false});
    dom.addEventListener('dblclick',this.resetView);
    dom.addEventListener('pointerdown',this.onDown);
    window.addEventListener('pointermove',this.onMove);
    window.addEventListener('pointerup',this.onUp);
    window.addEventListener('pointercancel',this.onUp);
    window.addEventListener('resize',this.onResize);
    if(typeof ResizeObserver!=='undefined'){
      this.observer=new ResizeObserver(this.onResize);this.observer.observe(container);
    }
    this.loop();
  }
  private fitCamera(){
    const distance=showroomCameraDistance(this.camera.aspect);
    this.camera.position.set(0,.17,distance);
    this.camera.lookAt(0,-.09,0);
    this.camera.updateProjectionMatrix();
  }
  private setZoom(value:number){
    this.camera.zoom=THREE.MathUtils.clamp(value,.72,2.25);this.camera.updateProjectionMatrix();
  }
  private onWheel=(e:WheelEvent)=>{e.preventDefault();this.setZoom(this.camera.zoom*Math.exp(-e.deltaY*.001));};
  public resetView=()=>{this.pitch=.12;this.yaw=.45;this.setZoom(1);};
  public inspect(mode:'face'|'angle'|'detail'){
    this.yaw=mode==='face'?0:mode==='angle'?.52:.27;
    this.pitch=mode==='detail'?.18:.09;
    this.setZoom(mode==='detail'?1.43:1);
  }
  public setAutoRotate(value:boolean){this.autoRotate=value;}
  public setWeapon(weapon:WeaponDef,evoLevel:number){
    const id=weapon.id+'/'+evoLevel;
    if(id===this.displayed)return;
    const next=buildWeaponMesh(weapon,evoLevel);
    ownShowroomGeometry(next,weapon.rarity,this.finish);
    if(!fitShowroomProp(next)){disposeTree(next);return;}
    disposeTree(this.weaponHolder);this.weaponHolder.clear();
    const art=hasObsidianExhibition(weapon)?embellishObsidianExhibition(next,this.detailArt):undefined;
    this.ornamentPulse=art?.pulse;
    this.weaponHolder.add(art?.root??next);this.displayed=id;
    this.auraRing.material.color.set(weapon.glowColor);
    this.accentLight.color.set(weapon.glowColor);
  }
  private onDown=(e:PointerEvent)=>{
    this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    try{this.renderer.domElement.setPointerCapture(e.pointerId);}catch{/* optional support */}
  };
  private onMove=(e:PointerEvent)=>{
    const last=this.pointers.get(e.pointerId);if(!last)return;
    if(this.pointers.size===2){
      const other=[...this.pointers.entries()].find(([id])=>id!==e.pointerId)?.[1];
      if(other){
        const before=Math.hypot(last.x-other.x,last.y-other.y),after=Math.hypot(e.clientX-other.x,e.clientY-other.y);
        if(before>1)this.setZoom(this.camera.zoom*after/before);
      }
    }else if(this.pointers.size===1){
      this.yaw+=(e.clientX-last.x)*.01;
      this.pitch=THREE.MathUtils.clamp(this.pitch+(e.clientY-last.y)*.008,-.55,.55);
    }
    this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  };
  private onUp=(e:PointerEvent)=>{this.pointers.delete(e.pointerId);};
  private onResize=()=>{
    if(this.disposed)return;
    const w=this.container.clientWidth||640,h=this.container.clientHeight||420;
    this.camera.aspect=w/h;this.fitCamera();this.renderer.setSize(w,h);
  };
  private loop=()=>{
    if(this.disposed)return;
    const now=performance.now(),dt=Math.min(.05,Math.max(0,(now-this.lastTime)/1000));
    this.lastTime=now;
    if(this.autoRotate&&!this.pointers.size)this.yaw+=.28*dt;
    this.weaponHolder.rotation.set(this.pitch,this.yaw,0,'YXZ');
    if(this.ornamentPulse)this.ornamentPulse.emissiveIntensity=(this.autoRotate&&this.detailArt)?(.48+.11*Math.sin(now*.0013)):.48;
    this.renderer.render(this.scene,this.camera);
    this.timerHandle=this.isSoftwareGl?afterDraw(this.renderer,this.loop):requestAnimationFrame(this.loop);
  };
  public dispose(){
    if(this.disposed)return;this.disposed=true;this.observer?.disconnect();this.pointers.clear();
    if(this.timerHandle!==null){if(this.isSoftwareGl)clearTimeout(this.timerHandle);else cancelAnimationFrame(this.timerHandle);}
    const dom=this.renderer.domElement;
    dom.removeEventListener('wheel',this.onWheel);dom.removeEventListener('dblclick',this.resetView);dom.removeEventListener('pointerdown',this.onDown);
    window.removeEventListener('pointermove',this.onMove);window.removeEventListener('pointerup',this.onUp);window.removeEventListener('pointercancel',this.onUp);window.removeEventListener('resize',this.onResize);
    disposeTree(this.scene);this.finish?.dispose();this.envTex.dispose();releaseConfiguredRenderer(this.renderer);
  }
}
