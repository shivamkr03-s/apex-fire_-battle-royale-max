import * as THREE from 'three';
import {disposeTree} from '../animation/skin';
import {barrierSkin,type BarrierSkinId} from '../barrierCollection';
import type {GraphicsPreset} from '../catalog';
import {afterDraw,createConfiguredRenderer,releaseConfiguredRenderer,setupStudioEnvironment} from './materials';
import {BarrierPreviewModel,barrierPreviewDistance} from './barrierPreviewModel';

/** A live WebGL gallery. The rotating model uses the actual local-match
 * geometry and materials, not an illustration or a separate custom preview. */
export class BarrierPreviewScene{
  private renderer:THREE.WebGLRenderer;
  private software:boolean;
  private scene=new THREE.Scene();
  private camera:THREE.PerspectiveCamera;
  private model:BarrierPreviewModel;
  private env:THREE.Texture;
  private accent:THREE.Mesh<THREE.RingGeometry,THREE.MeshBasicMaterial>;
  private detail:boolean;
  private observer?:ResizeObserver;
  private pointers=new Map<number,{x:number;y:number}>();
  private yaw=.22;
  private elevation=.10;
  private autoRotate=true;
  private timer:number|null=null;
  private disposed=false;
  private lastTime=performance.now();
  private reducedMotion:boolean;
  constructor(private container:HTMLElement,id:BarrierSkinId,preset:GraphicsPreset,resolutionScale=0){
    const {renderer,isSoftwareGl}=createConfiguredRenderer(container,preset,resolutionScale);
    this.renderer=renderer;this.software=isSoftwareGl;this.detail=!isSoftwareGl&&preset!=='low';
    this.scene.background=new THREE.Color(0x13232e);
    this.camera=new THREE.PerspectiveCamera(38,(container.clientWidth||640)/(container.clientHeight||410),.06,100);
    this.env=setupStudioEnvironment(renderer,this.scene);this.scene.environmentIntensity=.83;
    this.scene.add(new THREE.HemisphereLight(0xc6e6ff,0x46515c,1.15));
    const key=new THREE.DirectionalLight(0xffe8d5,2.8);key.position.set(3,5,5);this.scene.add(key);
    const rim=new THREE.DirectionalLight(0x91b9ed,1.8);rim.position.set(-3,2,-4);this.scene.add(rim);
    const fill=new THREE.DirectionalLight(0xe1edf7,.9);fill.position.set(-5,3,4);this.scene.add(fill);
    const base=new THREE.Mesh(new THREE.CylinderGeometry(2.12,2.24,.145,64),new THREE.MeshStandardMaterial({color:0x273a44,metalness:.55,roughness:.52}));base.position.y=-.10;this.scene.add(base);
    const plate=new THREE.Mesh(new THREE.CylinderGeometry(1.99,2.07,.035,64),new THREE.MeshStandardMaterial({color:0x3c4a50,metalness:.35,roughness:.63}));plate.position.y=-.024;this.scene.add(plate);
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(26,26),new THREE.MeshStandardMaterial({color:0x14232c,metalness:.12,roughness:.88}));ground.rotation.x=-Math.PI/2;ground.position.y=-.18;this.scene.add(ground);
    this.accent=new THREE.Mesh(new THREE.RingGeometry(2.025,2.038,64),new THREE.MeshBasicMaterial({color:new THREE.Color(barrierSkin(id).colors[2])}));
    this.accent.rotation.x=-Math.PI/2;this.accent.position.y=-.004;this.scene.add(this.accent);
    this.model=new BarrierPreviewModel(id,this.detail);this.scene.add(this.model.holder);
    this.reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches??false;this.autoRotate=!this.reducedMotion;
    this.frameCamera();
    const dom=renderer.domElement;dom.style.touchAction='none';dom.dataset.previewKind='live-barrier-3d';
    dom.addEventListener('pointerdown',this.onDown);dom.addEventListener('wheel',this.onWheel,{passive:false});dom.addEventListener('dblclick',this.resetView);
    window.addEventListener('pointermove',this.onMove);window.addEventListener('pointerup',this.onUp);window.addEventListener('pointercancel',this.onUp);window.addEventListener('blur',this.clearPointers);window.addEventListener('resize',this.onResize);
    if(typeof ResizeObserver!=='undefined'){this.observer=new ResizeObserver(this.onResize);this.observer.observe(container);}
    this.loop();
  }
  private frameCamera(){
    const d=barrierPreviewDistance(this.camera.aspect);
    this.camera.position.set(0,1.09+Math.sin(this.elevation)*d,Math.cos(this.elevation)*d);
    this.camera.lookAt(0,1.09,0);this.camera.updateProjectionMatrix();
  }
  private setZoom(z:number){this.camera.zoom=THREE.MathUtils.clamp(z,.78,1.75);this.camera.updateProjectionMatrix();}
  zoom(delta:number){this.setZoom(this.camera.zoom*Math.exp(delta));}
  private onWheel=(e:WheelEvent)=>{e.preventDefault();this.zoom(-e.deltaY*.001);};
  resetView=()=>{this.yaw=.22;this.elevation=.10;this.setZoom(1);this.frameCamera();};
  inspect(view:'front'|'angle'|'rear'){
    this.yaw=view==='front'?0:view==='rear'?Math.PI:.52;this.elevation=.10;this.setZoom(1);this.frameCamera();
  }
  setAutoRotate(value:boolean){this.autoRotate=value;}
  setSkin(id:BarrierSkinId){if(this.disposed)return;this.model.setSkin(id,this.detail);this.accent.material.color.set(barrierSkin(id).colors[2]);}
  private onDown=(e:PointerEvent)=>{
    this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    try{this.renderer.domElement.setPointerCapture(e.pointerId);}catch{/* optional */}
  };
  private onMove=(e:PointerEvent)=>{
    const last=this.pointers.get(e.pointerId);if(!last)return;
    if(this.pointers.size===2){
      const other=[...this.pointers.entries()].find(([key])=>key!==e.pointerId)?.[1];
      if(other){const before=Math.hypot(last.x-other.x,last.y-other.y),after=Math.hypot(e.clientX-other.x,e.clientY-other.y);if(before>1)this.setZoom(this.camera.zoom*after/before);}
    }else if(this.pointers.size===1){
      this.yaw+=(e.clientX-last.x)*.01;
      this.elevation=THREE.MathUtils.clamp(this.elevation+(e.clientY-last.y)*.004,.01,.48);this.frameCamera();
    }
    this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  };
  private onUp=(e:PointerEvent)=>{this.pointers.delete(e.pointerId);};
  private clearPointers=()=>this.pointers.clear();
  private onResize=()=>{if(this.disposed)return;const w=this.container.clientWidth||640,h=this.container.clientHeight||410;this.camera.aspect=w/h;this.frameCamera();this.renderer.setSize(w,h);};
  private loop=()=>{
    if(this.disposed)return;
    const now=performance.now(),dt=Math.min(.05,Math.max(0,(now-this.lastTime)/1000));this.lastTime=now;
    if(this.autoRotate&&!this.pointers.size)this.yaw+=.24*dt;
    this.model.holder.rotation.y=this.yaw;this.model.update(now*.001,this.detail&&!this.reducedMotion);
    this.renderer.render(this.scene,this.camera);
    this.timer=this.software?afterDraw(this.renderer,this.loop):requestAnimationFrame(this.loop);
  };
  dispose(){
    if(this.disposed)return;this.disposed=true;this.observer?.disconnect();this.pointers.clear();
    if(this.timer!==null){if(this.software)clearTimeout(this.timer);else cancelAnimationFrame(this.timer);}
    const dom=this.renderer.domElement;
    dom.removeEventListener('pointerdown',this.onDown);dom.removeEventListener('wheel',this.onWheel);dom.removeEventListener('dblclick',this.resetView);
    window.removeEventListener('pointermove',this.onMove);window.removeEventListener('pointerup',this.onUp);window.removeEventListener('pointercancel',this.onUp);window.removeEventListener('blur',this.clearPointers);window.removeEventListener('resize',this.onResize);
    this.model.dispose();disposeTree(this.scene);this.env.dispose();releaseConfiguredRenderer(this.renderer);
  }
}
