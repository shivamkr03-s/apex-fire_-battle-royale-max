import { writeFileSync, mkdirSync } from 'node:fs';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import {animateHumanRig,buildHumanRig} from '../src/game/three/characterBuilder';
import {WEAPONS} from '../src/game/catalog';
import { Mesh, QuaternionKeyframeTrack, VectorKeyframeTrack } from 'three';
import { CHARACTERS, OUTFIT_BUNDLES } from '../src/game/catalog';
import { sculptOperator } from '../src/game/three/operator';
import { movementClips } from '../src/game/animation/Motion';

Object.assign(globalThis, {FileReader: class {
  result?: ArrayBuffer;
  onloadend?: () => void;
  async readAsArrayBuffer(blob: Blob) { this.result = await blob.arrayBuffer(); this.onloadend?.(); }
}});
mkdirSync('public/assets/characters', {recursive:true});
// Bake the same IK and gait used during play for external animation viewers.
const actions=movementClips.map(clip=>{
  const out=clip.clone();
  const rig=buildHumanRig(CHARACTERS[0],OUTFIT_BUNDLES[0],WEAPONS[0],1,{detailed:false});
  const speed=clip.name==='stride'?.72:clip.name==='sprint'?1.33:0;
  const names=['hips','torso','head',...['left','right'].flatMap(s=>['Leg','Shin','Ankle','Arm','Forearm'].map(k=>s+k))];
  const samples=names.map(()=>[] as number[]),positions:number[]=[];
  const times=Array.from({length:49},(_,i)=>i*clip.duration/48);
  times.forEach((time,i)=>{
    const fraction=i/48;
    rig.motion.speed=speed;
    rig.motion.crouch=Number(clip.name==='crouch');
    rig.stride=2*Math.PI*fraction-(i?Math.min(.08,clip.duration/48)*(5+speed*6):0);
    animateHumanRig(rig,{time,moveSpeed:speed,isCrouching:!!rig.motion.crouch,isAiming:false,isKnocked:false,isJumping:false,
      fireKick:0,reload:clip.name==='reload'?fraction:0,heal:clip.name==='heal'?fraction:0});
    names.forEach((name,k)=>samples[k].push(...rig.hips.getObjectByName(name)!.quaternion.toArray()));
    positions.push(...rig.hips.position.toArray());
  });
  samples.forEach((v,k)=>{
    for(let j=0;j<4;j++)v[v.length-4+j]=v[j];
    out.tracks.push(new QuaternionKeyframeTrack(names[k]+'.quaternion',times,v));
  });
  out.tracks.push(new VectorKeyframeTrack('hips.position',times,positions));
  return out;
});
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
  const glb = await new GLTFExporter().parseAsync(scene, {binary:true, animations:actions});
  writeFileSync(path, new Uint8Array(glb as ArrayBuffer));
  console.log(path, tris, 'triangles');
}