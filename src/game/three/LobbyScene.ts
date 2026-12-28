import {buildDropPlane} from './vehicleBuilder';
import {Details} from './landscape';
import {buildLobbyScenery} from './lobbyScenery';
import {buildCinematicLobbyStage,useCinematicLobbyStage,ATRIUM_LIGHT} from './cinematicLobbyStage';
import { loadOperator } from './operator';
import {detachFieldOperator} from './fieldOperator';
import { disposeTree } from '../animation/skin';
import * as THREE from 'three';
import {
  CHARACTERS,
  OUTFIT_BUNDLES,
  PETS,
  WEAPONS,
  type EmoteDef,
  type FriendEntry,
  type GraphicsPreset,
} from '../catalog';
import { afterDraw, createConfiguredRenderer,releaseConfiguredRenderer, createTexturePack, setupStudioEnvironment, type ProceduralTexturePack } from './materials';
import { animateHumanRig, buildCompanionPet, buildHumanRig, type HumanRig } from './characterBuilder';
import {EmotePlayback,type EmoteFrame} from '../animation/emotePlayback';

export interface LobbyDisplayState {
  characterId: string;
  outfitId: string;
  weaponId: string;
  evoLevel: number;
  petId: string;
  squadMembers: FriendEntry[];
  graphicsPreset: GraphicsPreset;
  resolutionScale?:number;
}

export class LobbyScene {
  private container: HTMLElement;
  private resizeObserver?: ResizeObserver;
  private renderer: THREE.WebGLRenderer;
  private isSoftwareGl: boolean;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private tex: ProceduralTexturePack;
  private envTex: THREE.Texture;
  private backdrop?: THREE.Texture;
  private dust = new THREE.Group();
  private title = false;
  private framing = 0;

  private heroGroup = new THREE.Group();
  private heroRig: HumanRig | null = null;
  private petMesh: THREE.Group | null = null;
  private squadRigs: HumanRig[] = [];

  private emotes = new EmotePlayback();
  private emoteObserver?: (frame:EmoteFrame|null)=>void;
  private lastEmoteReport = 0;
  private reportedEmote = '';
  private aura = new THREE.Group();
  private auraRing = new THREE.Mesh(new THREE.RingGeometry(.84,.92,64),new THREE.MeshBasicMaterial({
    color:0xffffff,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending
  }));
  private auraPoints = new THREE.Points(new THREE.BufferGeometry(),new THREE.PointsMaterial({
    color:0xffffff,transparent:true,opacity:0,size:.032,depthWrite:false,blending:THREE.AdditiveBlending
  }));
  private aircraft?: ReturnType<typeof buildDropPlane>;
  inspect(front:number,zoom:number){
    this.userYaw=front;
    this.zoomGoal=zoom;
  }
  private userYaw = -0.24;
  private pointers=new Map<number,{x:number;y:number}>();
  private suspended=false;
  private loopEpoch=0;
  private zoom = 0;
  private zoomGoal = 0;
  private current?: LobbyDisplayState;
  private modelKey = '';
  private glow = new THREE.PointLight(0x5ddaff, 1.5, 4);
  private onZoom = (e: WheelEvent) => {
    this.zoomGoal = THREE.MathUtils.clamp(this.zoomGoal - e.deltaY * .001, 0, 1);
  };

  private disposed = false;
  private timerHandle: number | null = null;
  private lastTime = performance.now();

  constructor(container: HTMLElement, initial: LobbyDisplayState, title = false) {
    this.title = title;
    this.framing = title ? 1 : 0;
    this.container = container;
    const { renderer, isSoftwareGl } = createConfiguredRenderer(container, initial.graphicsPreset,initial.resolutionScale);
    this.renderer = renderer;
    this.isSoftwareGl = isSoftwareGl;

    this.scene = new THREE.Scene();
    const cinematic=useCinematicLobbyStage(initial.graphicsPreset,isSoftwareGl);
    this.scene.background = new THREE.Color(cinematic?0x8499aa:0xf6b974);
    // Low/software has the original lightweight coastal presentation. Native
    // Medium and above use a real 3D architectural stage, not a flat picture.
    if(!cinematic){
      this.backdrop = new THREE.TextureLoader().load('/oasis-cinematic.jpg', image => {
        if (this.disposed) return;
        this.scene.background = image;
      });
      this.backdrop.colorSpace = THREE.SRGBColorSpace;
    }

    const w = container.clientWidth || 1280;
    const h = container.clientHeight || 720;
    this.camera = new THREE.PerspectiveCamera(32, w / h, 0.1, 220);
    this.frameBackdrop();

    this.envTex = setupStudioEnvironment(renderer, this.scene);
    this.tex = createTexturePack(renderer, cinematic?'stage':'lobby');

    // Neutral warm studio key and cool atmospheric fill on the atrium;
    // preserve the original sunset lights in the legacy low/software scene.
    const hemi = new THREE.HemisphereLight(cinematic?0xc5e2f7:0xafdcfa, cinematic?0x586873:0x526473, cinematic ? ATRIUM_LIGHT.hemi : .86);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(cinematic?0xffe6d0:0xffc58a, cinematic?ATRIUM_LIGHT.key:3.7);
    sun.position.set(5, 6, cinematic?4:-4);
    if (!isSoftwareGl && initial.graphicsPreset !== 'low') {
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.normalBias = .007;
      sun.shadow.bias = -.00008;
      sun.shadow.camera.near = 1;
      sun.shadow.camera.far = 40;
      const d = 4;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
    }
    this.scene.add(sun);

    const rimLight = new THREE.DirectionalLight(cinematic?0xa4cfff:0xffe4cb, cinematic?ATRIUM_LIGHT.rim:1.8);
    rimLight.position.set(-5, 4, cinematic?-6:6);
    this.scene.add(rimLight);
    this.glow.position.set(-1.45, 1.86, -.65);
    this.scene.add(this.glow);
    const kicker = new THREE.DirectionalLight(cinematic?0xe4f1ff:0x77ccff, cinematic?ATRIUM_LIGHT.fill:2.2);
    kicker.position.set(-3, 2, cinematic?2:-2);
    this.scene.add(kicker);
    this.scene.environmentIntensity = cinematic ? ATRIUM_LIGHT.environment : .78;

    if(cinematic)buildCinematicLobbyStage(this.scene,this.tex,initial.graphicsPreset);
    else {
      // Coastal command deck: an open horizon, real 3D circular dais, illuminated
      // edge markers and industrial surface materials. Keep the operator unobstructed.
      const deckGeo=new THREE.PlaneGeometry(18,15,1,1);
      const deckUv=deckGeo.attributes.uv;for(let i=0;i<deckUv.count;i++)deckUv.setXY(i,deckUv.getX(i)*6,deckUv.getY(i)*5);
      const deck = new THREE.Mesh(deckGeo,new THREE.MeshStandardMaterial({color:0xa1adb0,map:this.tex.tarmac,normalMap:this.tex.photo?.tarmac.normalMap,roughnessMap:this.tex.photo?.tarmac.roughnessMap,normalScale:new THREE.Vector2(.62,.62),roughness:.9,metalness:.12}));
      deck.position.set(0,-.105,-3);
      deck.rotation.x=-Math.PI/2;
      deck.receiveShadow=true;
      this.scene.add(deck);

      const platform=new THREE.Mesh(new THREE.CylinderGeometry(1.63,1.78,.095,72),new THREE.MeshStandardMaterial({
        color:0x34414b,map:this.tex.cobble,roughness:.66,metalness:.43,bumpMap:this.tex.bumpNoise,bumpScale:.025
      }));
      platform.position.y=-.05;
      platform.receiveShadow=true;
      this.scene.add(platform);

      const ring=(inner:number,outer:number,color:number,opacity=1)=>{
        const m=new THREE.Mesh(new THREE.RingGeometry(inner,outer,96),new THREE.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:false}));
        m.rotation.x=-Math.PI/2;m.position.y=.003;this.scene.add(m);
      };
      ring(1.43,1.46,0x62e8f5);
      ring(1.57,1.60,0xffbb5a,.92);
      ring(1.13,1.14,0x83d8e5,.36);
      const apron=new Details();
      // Low industrial safety rails frame the horizon rather than hiding the matte.
      for(const side of [-1,1]){
        for(let i=0;i<6;i++){
          const x=side*(4.2+i*.82),z=-4.8-i*.40;
          apron.box(x,.34,z,.10,.70,.10,0x364750);
          apron.box(x,.73,z,.45,.09,.12,0x72b3c4);
        }
        for(let i=0;i<5;i++){
          const x=side*(2.9+i*.90);
          apron.box(x,-.09,-2.7,.45,.03,.12,0xffbe66);
        }
      }
      // Thin pavement seams and directional markings create physical scale.
      for(let i=-4;i<=4;i++){const x=i*2;apron.box(x,-.101,-2.8,.025,.018,11,0x20292f);}
      for(let i=-3;i<=2;i++){const z=i*2;apron.box(0,-.101,z,16,.018,.025,0x20292f);}
      for(const side of [-1,1])for(let i=0;i<5;i++)apron.box(side*2.15,-.085,-3+i*.65,.13,.012,.38,0xd7aa5b);
      apron.build(this.scene);
      if(w/h>1.1)buildLobbyScenery(this.scene,()=>this.disposed);
      const ledMat=new THREE.MeshBasicMaterial({color:0x88f4ff});
      const leds=new THREE.InstancedMesh(new THREE.BoxGeometry(.065,.012,.13),ledMat,24);
      const matrix=new THREE.Matrix4();
      for(let i=0;i<24;i++){
        const angle=2*Math.PI*i/24;
        matrix.makeRotationY(-angle);matrix.setPosition(1.51*Math.cos(angle),.007,1.51*Math.sin(angle));leds.setMatrixAt(i,matrix);
      }
      this.scene.add(leds);
      this.aircraft=buildDropPlane(typeof window!=='undefined'&&window.innerWidth>=700);
      this.aircraft.group.scale.setScalar(.55);
      this.aircraft.group.position.set(-13,5.4,-32);
      this.aircraft.group.rotation.y=.75;
      this.scene.add(this.aircraft.group);
    }

    const dustGeo = new THREE.BufferGeometry();
    const xyz = Array.from({ length: cinematic?72:120 }, () => [
      Math.random() * 8 - 4, Math.random() * 3, Math.random() * 4 - 3,
    ]).flat();
    dustGeo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
    this.dust.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({
      color: cinematic?0xb3e2f4:0xffce85, size: cinematic ? .007 : .009, transparent: true, opacity: cinematic ? .32 : .62, depthWrite: false, blending: THREE.AdditiveBlending,
    })));
    this.scene.add(this.dust);
    this.scene.add(this.heroGroup);
    this.auraRing.rotation.x=-Math.PI/2;
    this.auraRing.position.y=.018;
    this.auraPoints.geometry.setAttribute('position',new THREE.Float32BufferAttribute(
      Array.from({length:24},(_,i)=>{
        const angle=i*Math.PI*2/24;
        return [Math.cos(angle)*(.74+.08*(i%3)),.13+(i%5)*.09,Math.sin(angle)*(.74+.08*(i%3))];
      }).flat(),3));
    this.aura.add(this.auraRing,this.auraPoints);
    this.aura.visible=false;
    this.scene.add(this.aura);

    this.updateDisplay(initial);

    // Drag to rotate the hero.
    const dom = renderer.domElement;
    dom.style.touchAction='none';
    dom.addEventListener('wheel', this.onZoom);
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    window.addEventListener('resize', this.onResize);
    if(typeof ResizeObserver!=='undefined'){this.resizeObserver=new ResizeObserver(()=>this.onResize());this.resizeObserver.observe(container);}

    this.loop();
  }

  private onPointerDown = (e: PointerEvent) => {
    this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    try{this.renderer.domElement.setPointerCapture(e.pointerId);}catch{/* optional browser support */}
  };

  private onPointerMove = (e: PointerEvent) => {
    const last=this.pointers.get(e.pointerId);
    if(!last)return;
    if(this.pointers.size===2){
      const other=[...this.pointers.entries()].find(([id])=>id!==e.pointerId)?.[1];
      if(other){
        const before=Math.hypot(last.x-other.x,last.y-other.y);
        const after=Math.hypot(e.clientX-other.x,e.clientY-other.y);
        this.zoomGoal=THREE.MathUtils.clamp(this.zoomGoal+(after-before)*.004,0,1);
      }
    }else if(this.pointers.size===1)this.userYaw+=(e.clientX-last.x)*.01;
    this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  };

  private onPointerUp = (e:PointerEvent) => {
    this.pointers.delete(e.pointerId);
  };

  /** Keep the last lobby image while the vault owns the active 3D preview. */
  public setSuspended(value:boolean){
    if(this.disposed||this.suspended===value)return;
    this.suspended=value;
    this.loopEpoch++;
    if(this.timerHandle!==null){
      if(this.isSoftwareGl)clearTimeout(this.timerHandle);
      else cancelAnimationFrame(this.timerHandle);
      this.timerHandle=null;
    }
    this.pointers.clear();
    if(value){this.emotes.reset();this.aura.visible=false;}
    else{this.lastTime=performance.now();this.loop();}
  }

  public setTitle(value: boolean) {
    this.title = value;
  }

  private frameBackdrop() {
    if(!this.backdrop)return;
    const ratio = this.camera.aspect / (1672 / 941);
    this.backdrop.repeat.set(Math.min(1, ratio), Math.min(1, 1 / ratio));
    this.backdrop.offset.set((1 - this.backdrop.repeat.x) / 2, (1 - this.backdrop.repeat.y) * .24);
  }

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || 1280;
    const h = this.container.clientHeight || 720;
    if(Math.abs(this.camera.aspect-w/h)<1e-8&&this.renderer.domElement.clientWidth===w&&this.renderer.domElement.clientHeight===h){const size=this.renderer.getSize(new THREE.Vector2());if(size.x===w&&size.y===h)return;}
    this.camera.aspect = w / h;
    this.frameBackdrop();
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public triggerEmote(emote: EmoteDef): void {
    this.emotes.play(emote);
  }

  public stopEmote(){this.emotes.stop();}

  public observeEmote(cb:(frame:EmoteFrame|null)=>void){
    this.emoteObserver=cb;
    cb(this.emotes.frame);
  }

  private animateAura(frame:EmoteFrame|null){
    this.aura.visible=!!frame&&frame.weight>.002;
    if(!frame)return;
    this.auraRing.material.color.set(frame.emote.auraColor);
    this.auraRing.material.opacity=frame.weight*(.28+.12*Math.sin(frame.elapsed*5));
    this.auraRing.scale.setScalar(1+.17*Math.sin(frame.phase*Math.PI));
    this.auraPoints.material.color.set(frame.emote.auraColor);
    this.auraPoints.material.opacity=frame.weight*.66;
    this.auraPoints.rotation.y=frame.elapsed*.8;
    this.auraPoints.position.y=.15*Math.sin(frame.phase*Math.PI);
  }

  public updateDisplay(state: LobbyDisplayState): void {
    this.current = state;
    const high = state.graphicsPreset !== 'low';
    const key = state.characterId + state.outfitId + high;
    if (key !== this.modelKey) {
      this.modelKey = key;
      void loadOperator(state.characterId, state.outfitId, high)?.then(() => {
        if (!this.disposed && this.current && this.modelKey === key) this.updateDisplay(this.current);
      });
    }
    if(this.heroRig)detachFieldOperator(this.heroRig);for(const rig of this.squadRigs)detachFieldOperator(rig);
    disposeTree(this.heroGroup);
    while (this.heroGroup.children.length > 0) {
      this.heroGroup.remove(this.heroGroup.children[0]);
    }
    this.squadRigs = [];

    const hero = CHARACTERS.find((c) => c.id === state.characterId) || CHARACTERS[0];
    const outfit = OUTFIT_BUNDLES.find((o) => o.id === state.outfitId) || OUTFIT_BUNDLES[0];
    const weapon = WEAPONS.find((w) => w.id === state.weaponId) || WEAPONS[0];
    const pet = PETS.find((p) => p.id === state.petId) || PETS[0];

    this.heroRig = buildHumanRig(hero, outfit, weapon, state.evoLevel, {
      contactShadowTex: this.tex.contactShadow,
      detailed: high,
      gallery: true,
    });
    this.heroRig.root.rotation.y = this.userYaw;
    this.heroGroup.add(this.heroRig.root);

    this.petMesh = buildCompanionPet(pet);
    this.petMesh.position.set(-0.71, 0, 0.12);
    this.petMesh.traverse(obj => { if (obj instanceof THREE.Mesh) obj.castShadow = true; });
    this.petMesh.rotation.y = 0.4;
    this.heroGroup.add(this.petMesh);

    // Optional squadmates flank the hero.
    const offsets = [
      new THREE.Vector3(-1.85, 0, -0.75),
      new THREE.Vector3(1.85, 0, -0.75),
      new THREE.Vector3(2.9, 0, -1.55),
    ];
    state.squadMembers.slice(0, 3).forEach((member, idx) => {
      const mHero = CHARACTERS.find((c) => c.id === member.characterId) || CHARACTERS[1];
      const mOutfit = OUTFIT_BUNDLES.find((o) => o.id === member.outfitId) || OUTFIT_BUNDLES[7];
      const mWep = WEAPONS.find((w) => w.id === member.weaponId) || WEAPONS[1];
      const rig = buildHumanRig(mHero, mOutfit, mWep, 7, { contactShadowTex: this.tex.contactShadow, gallery: true });
      rig.root.position.copy(offsets[idx]);
      rig.root.rotation.y = idx === 0 ? 0.35 : -0.35;
      this.heroGroup.add(rig.root);
      this.squadRigs.push(rig);
    });
  }

  private loop = () => {
    if (this.disposed || this.suspended) return;
    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    const time = now * 0.001;
    for(const p of this.aircraft?.propellers??[])p.rotation.z=time*13;

    const emote=this.emotes.step(dt);
    this.animateAura(emote);
    const report=emote?.emote.id??'';
    if(this.emoteObserver&&(report!==this.reportedEmote||now-this.lastEmoteReport>=90)){
      this.reportedEmote=report;
      this.lastEmoteReport=now;
      this.emoteObserver(emote);
    }

    if (this.heroRig) {
      this.heroRig.root.rotation.y = this.userYaw;
      animateHumanRig(this.heroRig, {
        time,
        moveSpeed: 0,
        isAiming: false,
        isCrouching: false,
        isJumping: false,
        isKnocked: false,
        fireKick: 0,
        emote: emote?.emote.animType??null,
        emotePhase:emote?.phase,
        emoteElapsed:emote?.elapsed,
        emoteWeight:emote?.weight,
      });
    }

    if (this.petMesh) {
      const mixer=this.petMesh.userData.petMixer as THREE.AnimationMixer|undefined;
      if(mixer){this.petMesh.scale.y=1;mixer.update(dt);}else this.petMesh.scale.y = 1 + Math.sin(time * 2.7) * .013;
    }

    for (let i = 0; i < this.squadRigs.length; i++) {
      animateHumanRig(this.squadRigs[i], {
        time: time + i * 1.1,
        moveSpeed: 0,
        isAiming: false,
        isCrouching: false,
        isJumping: false,
        isKnocked: false,
        fireKick: 0,
      });
    }

    this.dust.position.set(Math.sin(time * .21) * .47, Math.cos(time * .39) * .16, 0);
    this.framing = THREE.MathUtils.damp(this.framing, this.title ? 1 : 0, 5, dt);
    const wide = this.camera.aspect > 1.1;
    const title = this.framing;
    this.zoom = THREE.MathUtils.damp(this.zoom,this.zoomGoal,9,dt);
    this.glow.intensity = (this.backdrop?2.3:.85) + .18 * Math.sin(time * 1.1);
    const zoom = this.zoom * (1-title);
    const distance = -zoom*2.3 + (this.squadRigs.length ? Math.max(5.1, 10 / this.camera.aspect) : 4.14) - title * (wide ? 1.46 : .17);
    const center = wide ? -.19 * title * distance * this.camera.aspect * .573 : 0;
    const height = wide ? .91 + title * .26 : .91 - title * .25;
    this.camera.position.set(center + .045 * Math.sin(time * .37), 1.22 + .014 * Math.cos(time * .55), distance);
    this.camera.lookAt(center, height+zoom*.43, 0);
    if (this.petMesh) this.petMesh.visible = title < .5 || !wide;

    const model=this.heroRig?.root.children.find(n=>n.name==='field-operator-visual');
    const visibleVariant=model?.userData.variant??'fallback';
    if(this.renderer.domElement.dataset.operatorVisual!==visibleVariant)this.renderer.domElement.dataset.operatorVisual=visibleVariant;
    this.renderer.render(this.scene, this.camera);

    const epoch=this.loopEpoch;
    const next=()=>{if(epoch===this.loopEpoch)this.loop();};
    if (this.isSoftwareGl) this.timerHandle = afterDraw(this.renderer,next);
    else this.timerHandle = requestAnimationFrame(next);
  };

  public dispose(): void {
    this.disposed = true;
    this.loopEpoch++;
    this.emoteObserver=undefined;
    this.pointers.clear();
    if (this.timerHandle !== null) {
      if (this.isSoftwareGl) clearTimeout(this.timerHandle);
      else cancelAnimationFrame(this.timerHandle);
    }
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel',this.onPointerUp);
    window.removeEventListener('resize', this.onResize);
    this.resizeObserver?.disconnect();this.resizeObserver=undefined;
    this.renderer.domElement.removeEventListener('wheel',this.onZoom);
    if(this.heroRig)detachFieldOperator(this.heroRig);for(const rig of this.squadRigs)detachFieldOperator(rig);
    disposeTree(this.scene);
    this.backdrop?.dispose();
    this.tex.dispose();
    this.envTex.dispose();
    releaseConfiguredRenderer(this.renderer);
  }
}
