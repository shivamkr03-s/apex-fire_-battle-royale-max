import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

// Bake a rest-pose model once per loadout. Bones stay separate for each player.
export function bindOperator(source: THREE.Group) {
  const model = new THREE.Group();
  const bones: THREE.Bone[] = [];
  const batches = new Map<string, { material: THREE.MeshStandardMaterial; geometry: THREE.BufferGeometry[] }>();
  function bind(node: THREE.Object3D, parent: THREE.Object3D) {
    const bone = new THREE.Bone();
    bone.name = node.name || 'hips';
    bone.position.copy(node.position);
    const index = bones.push(bone) - 1;
    parent.add(bone);
    for (const part of node.children) {
      if (!(part instanceof THREE.Mesh)) {
        bind(part, bone);
        continue;
      }
      const geo = part.geometry as THREE.BufferGeometry;
      const mat = part.material as THREE.MeshStandardMaterial;
      const key = mat.name==='complexion'?'complexion':mat.map ? 'fabric' : mat.metalness > .4 ? 'hardware' : 'leather';
      if (!batches.has(key)) {
        mat.name = key;
        batches.set(key, { material: mat, geometry: [] });
      }
      const p = geo.attributes.position;
      const weights = new Float32Array(p.count * 4);
      const joints = new Uint16Array(p.count * 4);
      for (let i = 0; i < p.count; i++) {
        // Blend only the soft material around the joint. Plates and boots stay rigid.
        const h = p.getY(i);
        const blend = /Forearm|Shin/.test(bone.name) ? .48 * THREE.MathUtils.smoothstep(h, -.075, .026)
          : /Leg|Arm/.test(bone.name) ? .27 * THREE.MathUtils.smoothstep(h, -.04, .07) : 0;
        joints[i*4] = index;
        joints[i*4+1] = Math.max(0, bones.indexOf(parent as THREE.Bone));
        weights[i*4] = 1 - blend;
        weights[i*4+1] = blend;
      }
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4));
      geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
      geo.applyMatrix4(part.matrixWorld);
      batches.get(key)!.geometry.push(geo);
    }
  }
  source.updateMatrixWorld(true);
  bind(source, model);
  model.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  for (const [name, { geometry, material }] of batches) {
    const skin = new THREE.SkinnedMesh(mergeGeometries(geometry), material);
    skin.name = name;
    skin.castShadow = skin.receiveShadow = true;
    skin.bind(skeleton);
    skin.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .92, 0), 1.6);
    model.add(skin);
  }
  return model;
}

export function copyOperator(template: THREE.Group) {
  const model = clone(template) as THREE.Group;
  const hips = model.getObjectByName('hips')!;
  // Keep the skin below the same parent as the control bones for bounds and disposal.
  const meshes: THREE.SkinnedMesh[]=[];
  model.traverse(n=>{if(n instanceof THREE.SkinnedMesh)meshes.push(n);});
  for (const child of meshes) {
    if (child instanceof THREE.SkinnedMesh) {
      hips.attach(child);
      child.castShadow = child.receiveShadow = true;
      child.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.8);
    }
  }
  hips.removeFromParent();
  return hips as THREE.Group;
}

export function disposeTree(root: THREE.Object3D) {
  const used = new Set<{ dispose(): void }>();
  root.traverse(o => {
    if (o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line) {
      used.add(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) used.add(m);
    }
    if (o instanceof THREE.SkinnedMesh) used.add(o.skeleton);
    if (o instanceof THREE.InstancedMesh) used.add(o);
    if (o instanceof THREE.DirectionalLight) used.add(o.shadow);
  });
  used.forEach(resource => resource.dispose());
}
