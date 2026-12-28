import * as THREE from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import type {GraphicsPreset,MapId} from '../catalog';

// Measured brightest pixel of the locally packed CC0 HDRI. Align its solar
// direction with the previous game's azimuth and the actual directional light.
export const SKY_CAPTURE_U=(307.5)/512,SKY_CAPTURE_V=1-(44.5)/256;
export const SKY_AZIMUTH=Math.atan2(56,64);
export const SKY_YAW=(SKY_CAPTURE_U-.5)*Math.PI*2-SKY_AZIMUTH;
const elevation=(SKY_CAPTURE_V-.5)*Math.PI;
export const SUN_DIRECTION=new THREE.Vector3(Math.cos(elevation)*Math.cos(SKY_AZIMUTH),Math.sin(elevation),Math.cos(elevation)*Math.sin(SKY_AZIMUTH));
export const SUN_OFFSET=SUN_DIRECTION.clone().multiplyScalar(96);
type Palette={horizon:number;zenith:number;hemi:number;ground:number;sun:number;density:number;intensity:number;ambient:number;photo:number};
const palettes:Record<MapId,Palette>={
 'emerald_island':{horizon:0xbacdd0,zenith:0x285c83,hemi:0xc5e2f2,ground:0x8a795f,sun:0xffe9cf,density:.0056,intensity:2.75,ambient:.52,photo:.92},
 'ember_coast':{horizon:0xd1beb1,zenith:0x335a7b,hemi:0xbfd7ed,ground:0x9b806a,sun:0xffdcb5,density:.00105,intensity:2.8,ambient:.48,photo:.86},
 'suryagarh':{horizon:0xd7c8b5,zenith:0x385b7a,hemi:0xc7deed,ground:0x9c875c,sun:0xffe1bf,density:.00105,intensity:2.95,ambient:.48,photo:.86},
 'coastal_village':{horizon:0xc4d9db,zenith:0x286391,hemi:0xc9e8f7,ground:0x9a8769,sun:0xffead2,density:.009,intensity:2.7,ambient:.52,photo:.92},
 'mill_yard':{horizon:0xc3c2b7,zenith:0x456c89,hemi:0xc0d5e7,ground:0x928a76,sun:0xffe1c3,density:.009,intensity:2.65,ambient:.49,photo:.87},
 'meridian_court':{horizon:0xd1c6b4,zenith:0x35617c,hemi:0xcbdce5,ground:0x9e8b70,sun:0xffe0bd,density:.0075,intensity:2.78,ambient:.51,photo:.9},
 'skydeck_arena':{horizon:0xc2dce8,zenith:0x1f5b88,hemi:0xd5eeff,ground:0x8c9aa5,sun:0xfff0da,density:.009,intensity:2.7,ambient:.53,photo:.96}
};
export const skyPalette=(map:MapId)=>palettes[map];
export function outdoorWeather(map:MapId,time:number){
 const base=skyPalette(map),cloud=map==='suryagarh'?.5-.5*Math.cos(Math.max(0,Number.isFinite(time)?time:0)*.038):0;
 return {cloud,fog:base.density+cloud*.00145,sun:base.intensity-cloud*1.1,ambient:base.ambient+cloud*.035,photo:base.photo*(1-.17*cloud)};
}
/** Low-memory sky-derived lighting fallback; avoids PMREM-rendering a white
 * studio room in an outdoor match. The renderer filters this equirectangular
 * texture lazily. No network or GPU calls are made by this construction. */
export function proceduralOutdoorEnvironment(map:MapId){
 const p=skyPalette(map),w=64,h=32,data=new Uint16Array(w*h*4);
 const ground=new THREE.Color(p.ground).multiplyScalar(.38),horizon=new THREE.Color(p.horizon).multiplyScalar(.78),zenith=new THREE.Color(p.zenith).multiplyScalar(1.35);
 for(let y=0;y<h;y++){
  const height=Math.sin(((y+.5)/h-.5)*Math.PI);
  const c=height<0?ground.clone().lerp(horizon,Math.exp(height*8)):horizon.clone().lerp(zenith,Math.sqrt(height));
  for(let x=0;x<w;x++){
   const i=(y*w+x)*4;data[i]=THREE.DataUtils.toHalfFloat(c.r);data[i+1]=THREE.DataUtils.toHalfFloat(c.g);data[i+2]=THREE.DataUtils.toHalfFloat(c.b);data[i+3]=THREE.DataUtils.toHalfFloat(1);
  }
 }
 const t=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.HalfFloatType);
 t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.LinearSRGBColorSpace;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
}
type SkyMesh=THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>;
const skyByScene=new WeakMap<THREE.Scene,SkyMesh>();
const fetchHDR=()=>new HDRLoader().loadAsync('/outdoor-sky.hdr');
export type OutdoorEnvironment={ready:Promise<boolean>;dispose:()=>void};
/** Fallback is immediate, real photographed sky only on native Medium+.
 * Every renderer owns its texture; late results after disposal are discarded. */
export function setupOutdoorEnvironment(scene:THREE.Scene,map:MapId,preset:GraphicsPreset,software:boolean,load:()=>Promise<THREE.DataTexture>=fetchHDR):OutdoorEnvironment{
 const fallback=proceduralOutdoorEnvironment(map),sky=scene.getObjectByName('outdoor-sky') as SkyMesh|undefined;
 scene.environment=fallback;scene.environmentIntensity=skyPalette(map).ambient;scene.environmentRotation.y=SKY_YAW;
 if(sky){skyByScene.set(scene,sky);sky.material.uniforms.photoSky.value=fallback;sky.material.uniforms.photoReady.value=0;}
 let photo:THREE.DataTexture|null=null,disposed=false;
 const ready=preset==='low'||software?Promise.resolve(false):load().then(t=>{
  if(disposed){t.dispose();return false;}
  if(!(t.image.width>0&&t.image.height>0)){t.dispose();return false;}
  t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.LinearSRGBColorSpace;
  photo=t;scene.environment=t;if(sky){sky.material.uniforms.photoSky.value=t;sky.material.uniforms.photoReady.value=1;}
  return true;
 }).catch(()=>false);
 return {ready,dispose:()=>{
  if(disposed)return;disposed=true;if(scene.environment===fallback||scene.environment===photo)scene.environment=null;
  if(sky){sky.material.uniforms.photoSky.value=null;sky.material.uniforms.photoReady.value=0;}
  skyByScene.delete(scene);photo?.dispose();fallback.dispose();
 }};
}
export function createOutdoorLights(scene:THREE.Scene,map:MapId){
 // A slightly lower diffuse fill on coastal maps reveals actual architectural
 // and photo-rock relief under the existing directional key, without changing
 // fog, sun direction, shadow camera or rendering pipeline.
 const p=skyPalette(map),coastal=['emerald_island','ember_coast','suryagarh','coastal_village'].includes(map),hemi=new THREE.HemisphereLight(p.hemi,p.ground,coastal?.78:.95),sun=new THREE.DirectionalLight(p.sun,p.intensity);
 sun.position.copy(SUN_OFFSET);scene.add(hemi,sun,sun.target);return {hemi,sun};
}
export function updateOutdoorWeather(scene:THREE.Scene,sun:THREE.DirectionalLight,map:MapId,time:number){
 const v=outdoorWeather(map,time);
 const sky=skyByScene.get(scene);
 if(sky){sky.material.uniforms.photoGain.value=v.photo;sky.material.uniforms.weatherCloud.value=v.cloud;}
 scene.environmentIntensity=v.ambient;
 if(scene.fog instanceof THREE.FogExp2)scene.fog.density=v.fog;
 sun.intensity=v.sun;
}
