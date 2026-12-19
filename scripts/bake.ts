import { writeFileSync, mkdirSync } from 'node:fs';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { Mesh } from 'three';
import { CHARACTERS, OUTFIT_BUNDLES } from '../src/game/catalog';
import { sculptOperator } from '../src/game/three/operator';
import { movementClips } from '../src/game/animation/Motion';

Object.assign(globalThis, {FileReader: class {
  result?: ArrayBuffer;
  onloadend?: () => void;
  async readAsArrayBuffer(blob: Blob) { this.result = await blob.arrayBuffer(); this.onloadend?.(); }
}});
mkdirSync('public/assets/characters', {recursive:true});
for (const high of [true,false]) {
  const scene = sculptOperator(CHARACTERS[0], OUTFIT_BUNDLES[0], high);
  let tris = 0;
  scene.traverse(n => {
    if (n instanceof Mesh) {
      // Textile weave is shared between skins and applied at runtime.
      n.material.map = n.material.bumpMap = n.material.roughnessMap = null;
      tris += n.geometry.index.count / 3;
    }
  });
  const path = 'public/assets/characters/phantom-' + (high ? 'studio' : 'field') + '.glb';
  const glb = await new GLTFExporter().parseAsync(scene, {binary:true, animations:movementClips});
  writeFileSync(path, new Uint8Array(glb as ArrayBuffer));
  console.log(path, tris, 'triangles');
}