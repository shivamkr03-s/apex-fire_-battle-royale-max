import { disposeTree } from '../animation/skin';
import * as THREE from 'three';
import type { GraphicsPreset, WeaponDef } from '../catalog';
import { afterDraw, createConfiguredRenderer,releaseConfiguredRenderer, setupStudioEnvironment } from './materials';
import { buildWeaponMesh } from './weaponBuilder';

export class WeaponPreviewScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private isSoftwareGl: boolean;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTex: THREE.Texture;

  private weaponHolder = new THREE.Group();
  private auraRing: THREE.Mesh;
  private yaw = 0.55;
  private pitch = 0.12;
  private isDragging = false;
  private lastX = 0;
  private lastY = 0;
  private disposed = false;
  private timerHandle: number | null = null;

  constructor(container: HTMLElement, weapon: WeaponDef, evoLevel: number, preset: GraphicsPreset = 'high') {
    this.container = container;
    const { renderer, isSoftwareGl } = createConfiguredRenderer(container, preset);
    this.renderer = renderer;
    this.isSoftwareGl = isSoftwareGl;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1220);

    const w = container.clientWidth || 640;
    const h = container.clientHeight || 420;
    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.05, 50);
    this.camera.position.set(0, 0.28, 1.55);
    this.camera.lookAt(0, 0, 0);

    this.envTex = setupStudioEnvironment(renderer, this.scene);

    const key = new THREE.DirectionalLight(0xfff7ed, 2.2);
    key.position.set(2.5, 3, 2.5);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 1.3);
    rim.position.set(-2.5, 1.5, -2);
    this.scene.add(rim);

    this.auraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.54, 48),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(weapon.glowColor), side: THREE.DoubleSide, transparent: true, opacity: 0.72 }),
    );
    this.auraRing.rotation.x = -Math.PI / 2;
    this.auraRing.position.y = -0.34;
    this.scene.add(this.auraRing);

    this.scene.add(this.weaponHolder);
    this.setWeapon(weapon, evoLevel);

    const dom = renderer.domElement;
    dom.style.touchAction='none';
    dom.addEventListener('wheel',this.zoom,{passive:false});
    dom.addEventListener('dblclick',this.reset);
    dom.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('resize', this.onResize);

    this.loop();
  }

  private zoom=(e:WheelEvent)=>{
    e.preventDefault();
    this.camera.zoom=THREE.MathUtils.clamp(this.camera.zoom*Math.exp(-e.deltaY*.001),.55,3.8);
    this.camera.updateProjectionMatrix();
  };
  private reset=()=>{this.pitch=.12;this.yaw=.55;this.camera.zoom=1;this.camera.updateProjectionMatrix()};
  public setWeapon(weapon: WeaponDef, evoLevel: number): void {
    disposeTree(this.weaponHolder);
    while (this.weaponHolder.children.length > 0) {
      this.weaponHolder.remove(this.weaponHolder.children[0]);
    }
    const mesh = buildWeaponMesh(weapon, evoLevel);
    const scale = weapon.silhouette === 'pistol' ? 1.75 : weapon.silhouette === 'sniper' ? 0.92 : 1.25;
    mesh.scale.setScalar(scale);
    this.weaponHolder.add(mesh);
    (this.auraRing.material as THREE.MeshBasicMaterial).color.set(weapon.glowColor);
  }

  private onDown = (e: PointerEvent) => {
    this.isDragging = true;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  private onMove = (e: PointerEvent) => {
    if (!this.isDragging) return;
    this.yaw += (e.clientX - this.lastX) * 0.012;
    this.pitch = Math.max(-0.55, Math.min(0.55, this.pitch + (e.clientY - this.lastY) * 0.008));
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  private onUp = () => {
    this.isDragging = false;
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || 640;
    const h = this.container.clientHeight || 420;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private loop = () => {
    if (this.disposed) return;
    const t = performance.now() * 0.001;
    if (!this.isDragging) {
      this.yaw += 0.006;
    }
    this.weaponHolder.rotation.y = this.yaw;
    this.weaponHolder.rotation.x = this.pitch;
    this.weaponHolder.position.y = Math.sin(t * 2.1) * 0.025;
    this.auraRing.rotation.z = t * 0.6;

    this.renderer.render(this.scene, this.camera);
    if (this.isSoftwareGl) {
      this.timerHandle = afterDraw(this.renderer, this.loop);
    } else {
      this.timerHandle = requestAnimationFrame(this.loop);
    }
  };

  public dispose(): void {
    this.renderer.domElement.removeEventListener('wheel',this.zoom);
    this.renderer.domElement.removeEventListener('dblclick',this.reset);
    this.disposed = true;
    if (this.timerHandle !== null) {
      if (this.isSoftwareGl) clearTimeout(this.timerHandle);
      else cancelAnimationFrame(this.timerHandle);
    }
    this.renderer.domElement.removeEventListener('pointerdown', this.onDown);
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('resize', this.onResize);
    disposeTree(this.scene);
    this.envTex.dispose();
    releaseConfiguredRenderer(this.renderer);
  }
}
