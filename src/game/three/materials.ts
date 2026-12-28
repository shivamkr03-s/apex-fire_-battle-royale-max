import {photoTileCache} from '../rendering/photoTileCache';
import {texturePlan,needsTerrainTextures,type TextureScope} from '../rendering/texturePlan';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { GraphicsPreset } from '../catalog';

// The extra adapter probe is expensive and creates a transient GPU context.
// Cache a valid result for this page session; a failed probe may be retried later.
export function cacheGraphicsProbe(probe:()=>boolean|undefined):()=>boolean {
  let cached:boolean|undefined;
  return ()=>{
    if(cached!==undefined)return cached;
    try{const found=probe();if(found!==undefined)cached=found;}catch{/* unsupported renderer */}
    return cached??true;
  };
}
export const detectSoftwareGl=cacheGraphicsProbe(()=>{
  if(typeof document==='undefined')return undefined;
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl2',{powerPreference:'high-performance'});
  if(!gl)return undefined;
  try{
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    const param=ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER;
    const gpu=String(gl.getParameter(param)??'');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }finally{gl.getExtension('WEBGL_lose_context')?.loseContext();}
});

// Contexts are per-renderer; release them when their scene unmounts so repeated
// mode/lobby/preview transitions don't depend on delayed browser GC.
const releasedRenderers=new WeakSet<object>();
export function releaseConfiguredRenderer(renderer:Pick<THREE.WebGLRenderer,'dispose'|'forceContextLoss'|'domElement'>):void {
  if(releasedRenderers.has(renderer))return;
  releasedRenderers.add(renderer);
  try{renderer.dispose();}finally{
    try{renderer.forceContextLoss();}catch{/* browsers may deny the extension */}
    renderer.domElement.remove();
  }
}

export function createConfiguredRenderer(
  container: HTMLElement,
  preset: GraphicsPreset = 'high', scale=0,
): { renderer: THREE.WebGLRenderer; isSoftwareGl: boolean } {
  const isSoftwareGl = detectSoftwareGl();
  const useAA = !isSoftwareGl && preset !== 'low';
  const renderer = new THREE.WebGLRenderer({
    antialias: useAA,
    powerPreference: 'high-performance',
  });
  const gl=renderer.getContext();
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  const adapter=String(gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER)??'WebGL renderer');
  renderer.domElement.dataset.gpuAdapter=adapter;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  const maxPr = preset === 'low' ? 1 : preset === 'medium' ? 1.25 : preset === 'high' ? 1.6 : 2;
  const native=window.devicePixelRatio||1;
  renderer.setPixelRatio(scale>0?Math.min(3,native*scale):isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, maxPr));
  renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);

  renderer.shadowMap.enabled = !isSoftwareGl && preset !== 'low';
  renderer.shadowMap.type = THREE.PCFShadowMap;

  container.innerHTML = '';
  container.appendChild(renderer.domElement);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';

  return { renderer, isSoftwareGl };
}

export function setupStudioEnvironment(renderer: THREE.WebGLRenderer, scene: THREE.Scene): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const target = pmrem.fromScene(room, 0.04);
  const envTex = target.texture;
  envTex.addEventListener('dispose', () => target.dispose());
  room.dispose();
  scene.environment = envTex;
  scene.environmentIntensity = .42;
  pmrem.dispose();
  return envTex;
}

export function afterDraw(renderer: THREE.WebGLRenderer, cb: () => void): number {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (!gl || typeof gl.fenceSync !== 'function') {
    return window.setTimeout(cb, 80);
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  let timer = 0;
  const poll = () => {
    const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
    if (state === gl.UNSIGNALED) {
      timer = window.setTimeout(poll, 5);
    } else {
      if (sync) gl.deleteSync(sync);
      timer = window.setTimeout(cb, 8);
    }
  };
  timer = window.setTimeout(poll, 5);
  return timer;
}

export interface PhotoSurface { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; }
export interface ProceduralTexturePack {
  photo?:Record<'sandstone'|'tarmac'|'grass'|'cobble'|'concrete',PhotoSurface>;
  coastalPhoto?:Record<'whitePlaster'|'bluePlaster'|'palmBark',PhotoSurface>;
  ready?:Promise<void>;
  foliage?:THREE.CanvasTexture;
  sandstone: THREE.CanvasTexture;
  cobble: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  tarmac: THREE.CanvasTexture;
  bumpNoise: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvasTex(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  isColor: boolean,
  repeat: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = maxAnisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  return tex;
}

export function createTexturePack(renderer: THREE.WebGLRenderer, terrain:TextureScope = true): ProceduralTexturePack {
  const maxA = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 1);

  const sandstone = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#d4a36a';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(180,115,55,0.18)' : 'rgba(250,215,165,0.16)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 8 + Math.random() * 20, 3 + Math.random() * 6);
    }
    ctx.strokeStyle = 'rgba(120,70,30,0.28)';
    ctx.lineWidth = 2;
    for (let y = 0; y < s; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s, y);
      ctx.stroke();
    }
  }, true, 4, maxA);

  const cobble = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 0, s, s);
    const step = 32;
    for (let y = 0; y < s; y += step) {
      for (let x = 0; x < s; x += step) {
        const shade = 95 + Math.floor(Math.random() * 38);
        ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
        const ox = (y / step) % 2 === 0 ? 0 : step / 2;
        ctx.fillRect((x + ox) % s + 2, y + 2, step - 4, step - 4);
      }
    }
  }, true, 12, maxA);

  const wood = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#8b5e34';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? '#7c522c' : '#94663b';
      ctx.fillRect(0, y + 1, s, 30);
      ctx.fillStyle = 'rgba(40,20,5,0.22)';
      for (let g = 0; g < 18; g++) {
        ctx.fillRect(Math.random() * s, y + Math.random() * 28, 30 + Math.random() * 60, 1.5);
      }
    }
  }, true, 4, maxA);

  const grass = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#3f6a34';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = i % 3 === 0 ? '#4d7c3f' : i % 3 === 1 ? '#325629' : '#6b7037';
      ctx.fillRect(Math.random() * s, Math.random() * s, 4, 4);
    }
  }, true, 18, maxA);

  const tarmac = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 700; i++) {
      const v = 45 + Math.floor(Math.random() * 32);
      ctx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
      ctx.fillRect(Math.random() * s, Math.random() * s, 3, 3);
    }
  }, true, 10, maxA);

  const bumpNoise = makeCanvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 1200; i++) {
      const g = Math.floor(Math.random() * 255);
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.fillRect(Math.random() * s, Math.random() * s, 3, 3);
    }
  }, false, 6, maxA);

  // Photo-derived CC0 albedo + physically based normal/roughness maps,
  // locally bundled. Use neutral maps until decoding completes.
  let disposed=false;
  const concrete=makeCanvasTex(256,(ctx,s)=>{ctx.fillStyle='#aaaaaa';ctx.fillRect(0,0,s,s);},true,1,maxA);
  const keys=['sandstone','tarmac','grass','cobble','concrete'] as const;
  const albedo=[sandstone,tarmac,grass,cobble,concrete];
  for(const map of albedo)map.repeat.set(1,1);
  const neutral=(normal:boolean)=>makeCanvasTex(256,(ctx,s)=>{ctx.fillStyle=normal?'#8080ff':'#dedede';ctx.fillRect(0,0,s,s);},false,1,maxA);
  const photo=Object.fromEntries(keys.map((key,i)=>[key,{map:albedo[i],normalMap:neutral(true),roughnessMap:neutral(false)}])) as NonNullable<ProceduralTexturePack['photo']>;
  const cache=photoTileCache(document);
  const loadAtlas=async(url:string,channel:'map'|'normalMap'|'roughnessMap',size:number)=>{
    const selected=texturePlan(terrain,channel);
    const specs=selected.map(key=>{const i=keys.indexOf(key);return {id:key,size,column:i%3,row:Math.floor(i/3)};});
    const tiles=await cache.acquire(url,specs);
    if(disposed)return;
    selected.forEach((key,i)=>{
      const canvas=tiles[i];if(!canvas)return;
      const tex=photo[key][channel];
      tex.image=canvas;tex.wrapS=tex.wrapT=THREE.MirroredRepeatWrapping;tex.needsUpdate=true;
    });
  };
  const coastalKeys=['whitePlaster','bluePlaster','palmBark'] as const;
  const coastalPhoto=needsTerrainTextures(terrain)?Object.fromEntries(coastalKeys.map((key,i)=>[key,{
    map:makeCanvasTex(256,(ctx,size)=>{ctx.fillStyle=['#d0cec0','#668c9b','#9d8c79'][i];ctx.fillRect(0,0,size,size);},true,1,maxA),
    normalMap:neutral(true),roughnessMap:neutral(false)
  }])) as NonNullable<ProceduralTexturePack['coastalPhoto']>:undefined;
  const loadCoastalAtlas=async(url:string,channel:'map'|'normalMap'|'roughnessMap',size:number)=>{
    if(!coastalPhoto)return;
    const tiles=await cache.acquire(url,coastalKeys.map((key,column)=>({id:key,size,column,row:0})));
    if(disposed)return;
    for(const [i,key] of coastalKeys.entries()){
      if(!tiles[i])continue;
      const t=coastalPhoto[key][channel];t.image=tiles[i]!;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.needsUpdate=true;
    }
  };
  const foliage=makeCanvasTex(512,(ctx,size)=>{
    ctx.clearRect(0,0,size,size);ctx.fillStyle='#536a38';ctx.beginPath();ctx.ellipse(size/2,size/2,size*.43,size*.42,0,0,Math.PI*2);ctx.fill();
  },true,1,maxA);
  foliage.wrapS=foliage.wrapT=THREE.ClampToEdgeWrapping;
  const loadFoliage=async()=>{
    const [canvas]=await cache.acquire('/ph-foliage-cluster.png',[{id:'foliage',size:512}]);
    if(!disposed&&canvas){foliage.image=canvas;foliage.needsUpdate=true;}
  };
  const ready=terrain?Promise.all([
    ...(needsTerrainTextures(terrain)?[loadFoliage()]:[]),
    loadAtlas('/ph-diff.jpg','map',512),
    loadAtlas('/ph-normal.jpg','normalMap',256),
    loadAtlas('/ph-rough.jpg','roughnessMap',256),
    ...(coastalPhoto?[
      loadCoastalAtlas('/coastal-surfaces-diff.jpg','map',512),
      loadCoastalAtlas('/coastal-surfaces-normal.jpg','normalMap',256),
      loadCoastalAtlas('/coastal-surfaces-rough.jpg','roughnessMap',256)
    ]:[]),
  ]).then(()=>{}):Promise.resolve();

  // Tileable capillary waves for grazing reflections on the ocean.
  const water = makeCanvasTex(256, (ctx, s) => {
    if (!needsTerrainTextures(terrain)) return;
    const pixels = ctx.createImageData(s, s);
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const u = i / s * Math.PI * 2, v = j / s * Math.PI * 2;
      const wave = Math.sin(5 * u + 17 * v + Math.cos(u * 4)) * .42 +
        Math.sin(-9 * u + 12 * v + Math.sin(11 * v + u)) * .31 +
        Math.sin(17 * u + 27 * v + 2 * Math.cos(8 * u - 6 * v)) * .23;
      const gray = Math.floor(128 + wave * 126);
      pixels.data.set([gray, gray, gray, 255], (j * s + i) * 4);
    }
    ctx.putImageData(pixels, 0, 0);
  }, false, 1, maxA);

  // Soft radial contact shadow
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(c);

  return {
    photo,coastalPhoto,ready,foliage,
    sandstone,
    cobble,
    wood,
    grass,
    tarmac,
    bumpNoise,
    water,
    contactShadow,
    dispose: () => {
      disposed = true;
      concrete.dispose();foliage.dispose();
      for(const surface of Object.values(photo)){surface.normalMap.dispose();surface.roughnessMap.dispose();}
      if(coastalPhoto)for(const surface of Object.values(coastalPhoto)){surface.map.dispose();surface.normalMap.dispose();surface.roughnessMap.dispose();}
      sandstone.dispose();
      cobble.dispose();
      wood.dispose();
      grass.dispose();
      tarmac.dispose();
      bumpNoise.dispose();
      water.dispose();
      contactShadow.dispose();
    },
  };
}
