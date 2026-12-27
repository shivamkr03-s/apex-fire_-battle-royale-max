import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { disposeTree } from '../animation/skin';

class AssetManager {
  private loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  private models = new Map<string, Promise<THREE.Group | null>>();
  progress = { loaded: 0, total: 0, failed: 0 };
  operator(url: string, weave: THREE.Texture, patina?:THREE.Texture) {
    const pending = this.models.get(url);
    if (pending) return pending;
    this.progress.total++;
    const promise = this.load(url, weave, patina);
    this.models.set(url, promise);
    return promise;
  }
  private async load(url: string, weave: THREE.Texture, patina?:THREE.Texture) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const { scene, animations } = await this.loader.loadAsync(url);
        if (!['hips','torso','head','headWorldAnchor',...['left','right'].flatMap(side =>
          ['Arm','Forearm','Leg','Shin','Ankle'].map(name => side+name))].every(name => scene.getObjectByName(name)) ||
          !scene.getObjectByProperty('isSkinnedMesh', true)) {
          disposeTree(scene);
          throw new Error('Missing operator skeleton');
        }
        // The live solver supplies the primary pose using actual speed, sight and terrain.
        scene.animations = animations.map(clip=>new THREE.AnimationClip(clip.name,clip.duration,
          clip.tracks.filter(track=>!/^(hips|torso|head|(left|right)(Arm|Forearm|Leg|Shin|Ankle))\./.test(track.name))));
        scene.traverse(o => {
          if (o instanceof THREE.SkinnedMesh && o.material.name === 'fabric' && !o.material.map) {
            o.material.map = o.material.bumpMap = o.material.roughnessMap = weave;
            o.material.bumpScale = .002;
          }
          if(patina&&o instanceof THREE.SkinnedMesh&&o.material.name==='hardware'){
            o.material.bumpMap=o.material.roughnessMap=patina;
            o.material.bumpScale=.00065;
          }
        });
        this.progress.loaded++;
        return scene;
      } catch (error) {
        if (attempt) console.warn('Using the built-in operator', error);
      }
    }
    this.progress.failed++;
    this.models.delete(url);
    return null;
  }
  dispose() {
    for (const model of this.models.values()) void model.then(m => m && disposeTree(m));
    this.models.clear();
  }
}
export const assets = new AssetManager();
