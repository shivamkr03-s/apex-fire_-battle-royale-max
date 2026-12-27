import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { GraphicsPreset } from '../catalog';

export function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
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

export interface ProceduralTexturePack {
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

export function createTexturePack(renderer: THREE.WebGLRenderer, terrain = true): ProceduralTexturePack {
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

  // Keep a procedural fallback on the GPU until the local surface atlas decodes.
  let disposed = false;
  for (const map of [sandstone, tarmac, grass, cobble]) map.repeat.set(1, 1);
  const atlas = new Image();
  atlas.onload = () => {
    if (disposed) return;
    const size = atlas.naturalWidth / 2;
    [sandstone, tarmac, grass, cobble].forEach((tex, index) => {
      const canvas = tex.image as HTMLCanvasElement;
      canvas.width = canvas.height = 512;
      canvas.getContext('2d')!.drawImage(atlas, (index % 2) * size + 3, Math.floor(index / 2) * size + 3, size - 6, size - 6, 0, 0, 512, 512);
      tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping;
      tex.repeat.set(1, 1);
      tex.needsUpdate = true;
    });
  };
  if (terrain) atlas.src = '/terrain-cinematic.jpg';

  // Tileable capillary waves for grazing reflections on the ocean.
  const water = makeCanvasTex(256, (ctx, s) => {
    if (!terrain) return;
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
  }, false, 48, maxA);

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
