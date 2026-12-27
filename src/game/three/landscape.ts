import * as THREE from 'three';
import type { MapId } from '../catalog';
import type { ObstacleBox } from './worldBuilder';
import {landmarkAsset} from './landmarkVisual';

function rng(seed: number) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
}

// Fixed to the eye, so the horizon remains continuous during the plane drop.
export function addSky(scene: THREE.Scene, map: MapId) {
  const warm = map !== 'skydeck_arena';
  const haze = new THREE.Color(warm ? 0xd4ac8c : 0xc2dce8);
  scene.fog = new THREE.FogExp2(haze, (map === 'ember_coast'||map==='suryagarh') ? .00105 : map === 'emerald_island' ? .0056 : .009);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      clock: { value: 0 }, horizon: { value: haze },
      zenith: { value: new THREE.Color(warm ? 0x25496a : 0x1f5b88) },
    },
    vertexShader: `
      varying vec3 dir;
      void main(){
        dir = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix)*position,1.);
        gl_Position = p.xyww;
      }`,
    fragmentShader: `
      varying vec3 dir;
      uniform vec3 horizon,zenith; uniform float clock;
      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx)*.1031);
        q += dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 ray = normalize(dir);
        float h = max(ray.y,0.);
        vec3 c = mix(horizon,zenith,1.-exp(-4.*h));
        vec2 uv = ray.xz/(h+.055)*1.4;
        uv.x += clock*.009;
        float f = .52*noise(uv)+.27*noise(uv*2.13)+.14*noise(uv*4.53)+.07*noise(uv*9.5);
        float clouds=smoothstep(.49,.76,f)*smoothstep(.025,.20,h);
        vec3 cloudColor=mix(vec3(.46,.54,.67),vec3(1.,.82,.62),smoothstep(.47,.74,f));
        c=mix(c,cloudColor,clouds*.86);
        float sun = max(dot(ray,normalize(vec3(64.,34.,56.))),0.);
        c += vec3(1.,.67,.34)*(.28*pow(sun,8.)+.68*pow(sun,150.)+2.*smoothstep(.9995,.9999,sun));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), material);
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  scene.add(sky);
  return material.uniforms.clock;
}

// World-space UV density on each face keeps concrete, asphalt and grass
// at the same physical scale on a narrow wall and a whole island.
export function tile(geo: THREE.BufferGeometry, metres: number) {
  const { position: p, normal: n, uv } = geo.attributes;
  for (let i = 0; i < p.count; i++) {
    const top = Math.abs(n.getY(i)) > .7;
    uv.setXY(i, (Math.abs(n.getX(i)) > .7 ? p.getZ(i) : p.getX(i)) / metres, (top ? p.getZ(i) : p.getY(i)) / metres);
  }
  return geo;
}

let crown: THREE.BufferGeometry | undefined;
function palmLeaves() {
  if (crown) return crown;
  const rand = rng(140), points: number[] = [], colors: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 20; i++) {
    const a = i * 2.4, length = 2.1 + rand() * 1.48;
    const radial = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    const tangent = radial.clone().cross(up);
    const tilt = i / 20 * 1.22 - .26;
    const color = new THREE.Color().setHSL(.205 + rand() * .054, .41, .19 + rand() * .126);
    const rib = (t: number) => radial.clone().multiplyScalar(t * length)
      .addScaledVector(up, length * (tilt * t - .98 * t * t + .41 * t));
    for (let j = 0; j < 26; j++) {
      const t = j / 26, start = rib(t), end = rib(t + 1 / 26);
      for (const s of [-1, 1]) {
        const w = (.09 + .34 * Math.sin(t * Math.PI)) * (.8 + rand() * .4);
        const tip = end.clone().addScaledVector(tangent, w * s).addScaledVector(radial, w * .75).addScaledVector(up, -w * .9);
        const base = start.clone().addScaledVector(tangent, s * .025);
        for (const v of [start, base, end, base, tip, end]) {
          points.push(v.x, v.y, v.z);
          const f = (v === tip ? 1.5 : .69) + t * .4;
          colors.push(color.r * f, color.g * f, color.b * f);
        }
      }
    }
  }
  crown = new THREE.BufferGeometry();
  crown.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  crown.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  crown.computeVertexNormals();
  return crown;
}

const fronds = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .89 });
export function addPalmTree(group: THREE.Group, x: number, y: number, z: number, scale = 1) {
  const palm = new THREE.Group();
  const trunkGeo = new THREE.CylinderGeometry(.127, .245, 6.6, 9, 48);
  const p = trunkGeo.attributes.position;
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i) + 3.3;
    const v = .56 + .34 * Math.sin(h * 22.84);
    colors.push(.29 * v, .18 * v, .091 * v);
    p.setX(i, p.getX(i) + .014 * h * h);
  }
  trunkGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, new THREE.MeshStandardMaterial({ vertexColors: true }));
  trunk.position.y = 3.26;
  const leaves = new THREE.Mesh(palmLeaves(), fronds);
  leaves.position.set(.61, 6.52, 0);
  leaves.castShadow = trunk.castShadow = true;
  palm.add(trunk, leaves);
  palm.position.set(x, y, z);
  palm.rotation.y = x * 2.5 + z;
  palm.scale.setScalar(scale);
  group.add(palm);
}

// Trim, window frames, roofs and painted lines are batched into one draw call.
export class Details {
  matrices: THREE.Matrix4[] = [];
  colors: THREE.Color[] = [];
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, roll = 0) {
    const m = new THREE.Matrix4().makeRotationZ(roll);
    m.scale(new THREE.Vector3(w, h, d)).setPosition(x, y, z);
    this.matrices.push(m);
    this.colors.push(new THREE.Color(color));
  }
  build(parent: THREE.Object3D, material?: THREE.MeshStandardMaterial, chunkSize=0) {
    const geo=new THREE.BoxGeometry();
    const mat=material??new THREE.MeshStandardMaterial({roughness:.71});
    const chunks=new Map<string,number[]>();
    this.matrices.forEach((m,i)=>{
      const key=chunkSize?Math.floor(m.elements[12]/chunkSize)+':'+Math.floor(m.elements[14]/chunkSize):'all';
      const list=chunks.get(key)??[];list.push(i);chunks.set(key,list);
    });
    for(const list of chunks.values()){
      const batch=new THREE.InstancedMesh(geo,mat,list.length);
      list.forEach((i,k)=>{batch.setMatrixAt(k,this.matrices[i]);batch.setColorAt(k,this.colors[i]);});
      batch.castShadow=batch.receiveShadow=true;
      batch.computeBoundingSphere();
      parent.add(batch);
    }
  }
}

function facade(b: Details, o: ObstacleBox) {
  const x = (o.minX + o.maxX) / 2, z = (o.minZ + o.maxZ) / 2, w = o.maxX - o.minX, d = o.maxZ - o.minZ, h = o.maxY;
  const iron = 0x393d3b, edge = 0x888778, glass = 0x273c42;
  if (o.id.includes('cont') || /_c[12]$/.test(o.id)) {
    for (const s of [-1, 1]) {
      for (const y of [.07, h - .07]) b.box(x, y, z, w + .068, .115, d + .068, iron);
      for (let k = .2; k < d; k += .32) b.box(x + s * w / 2, h / 2, o.minZ + k, .079, h - .2, .079, iron);
      for (const f of [-1, 1]) {
        b.box(x + s * w * .49, h / 2, z + f * d / 2, .104, h, .106, iron);
        b.box(x + s * w * .26, h / 2, z + f * (d / 2 + .05), .05, h - .25, .07, edge);
        b.box(x + s * w * .26, h * .42, z + f * (d / 2 + .09), .25, .05, .05, iron);
      }
      b.box(x, h / 2, z + s * d / 2, .04, h, .068, iron);
    }
    return;
  }
  if (h < 4) {
    if (!o.id.startsWith('holo') && o.id !== 'center_planter') {
      b.box(x, h + .023, z, w + .064, .062, d + .064, edge);
      const count = Math.floor(Math.max(w, d) / 4);
      for (let i = 0; i < count; i++) {
        const offset = (i + .5) / count - .5;
        b.box(x + (w > d ? w * offset : 0), h * .5, z + (d > w ? d * offset : 0), w > d ? .16 : w + .11, h + .09, d > w ? .16 : d + .11, edge);
      }
    }
    return;
  }
  const home = o.id.startsWith('house') || o.id.startsWith('vill');
  const warehouse = o.id.startsWith('mill') || o.id === 'mil_hangar';
  const roof = home ? 0x773c2c : iron;
  b.box(x, h, z, w + .52, .19, d + .52, roof);
  b.box(x, .24, z, w + .1, .48, d + .1, 0x58574d);
  if (home || warehouse) {
    for (const s of [-1, 1]) b.box(x + s * w * .25, h + (home ? .78 : .39), z, w * .54, .15, d + .76, roof, -s * .2);
  } else {
    b.box(x - w * .19, h + .47, z, w * .37, .82, d * .29, edge);
    b.box(x - w * .19, h + 1.67, z, .046, 2.64, .046, iron);
  }
  for (let face = 0; face < 4; face++) {
    const side = face % 2 === 1, sign = face < 2 ? 1 : -1, span = side ? d : w;
    const put = (u: number, y: number, out: number, width: number, height: number, depth: number, col: number) =>
      b.box(x + (side ? sign * (w / 2 + out) : u), y, z + (side ? u : sign * (d / 2 + out)), side ? depth : width, height, side ? width : depth, col);
    put(0, h - .25, .02, span, .19, .13, iron);
    const bays = Math.floor(span / 2.65);
    for (let i = 0; i < bays; i++) {
      const u = ((i + .5) / bays - .5) * span;
      put(u - span / (2 * bays), h / 2, .012, .135, h, .144, iron);
      if (i === Math.floor(bays / 2) && !side) {
        const dh = warehouse ? 3.9 : 2.47, dw = warehouse ? 4.72 : 1.34;
        put(u, dh / 2, .05, dw + .2, dh + .15, .108, iron);
        put(u, dh / 2, .119, dw, dh, .048, warehouse ? edge : 0x674934);
        if (warehouse) for (let j = 1; j < 16; j++) put(u, j * dh / 16, .15, dw, .029, .04, iron);
        else put(u + .43, 1.1, .16, .16, .049, .078, 0xc9ad75);
        put(u, dh + .13, .17, dw + .5, .105, .42, iron);
        continue;
      }
      for (let y = h - 1.56; y > 1.28; y -= 2.94) {
        put(u, y, .043, 1.73, 1.44, .087, iron);
        put(u, y, .097, 1.54, 1.24, .032, glass);
        put(u, y, .131, .052, 1.26, .04, edge);
        put(u, y + .29, .132, 1.55, .045, .04, edge);
        put(u, y - .73, .12, 1.93, .114, .24, edge);
      }
    }
  }
}

export function dressMap(group: THREE.Group, obstacles: ObstacleBox[], map: MapId, contact: THREE.Texture, rockTexture?:THREE.Texture) {
  const b = new Details(), rand = rng(823), island = map === 'emerald_island' || (map === 'ember_coast'||map==='suryagarh');
  const shadowMat = new THREE.MeshBasicMaterial({ map: contact, transparent: true, opacity: .93, depthWrite: false });
  const shadowGeo=new THREE.PlaneGeometry(1,1);
  const shadows=new THREE.InstancedMesh(shadowGeo,shadowMat,obstacles.length);
  const tShadow=new THREE.Object3D();tShadow.rotation.x=-Math.PI/2;
  obstacles.forEach((o,i)=>{
    if(o.mesh&&landmarkAsset(o.id)){const detail=new Details(),decor=new THREE.Group();facade(detail,o);detail.build(decor);group.add(decor);o.mesh.userData.landmarkFallback=decor;}else facade(b,o);
    tShadow.position.set((o.maxX+o.minX)/2,.013,(o.maxZ+o.minZ)/2);
    tShadow.scale.set((o.maxX-o.minX)*1.6+1.7,(o.maxZ-o.minZ)*1.6+1.7,1);
    tShadow.updateMatrix();shadows.setMatrixAt(i,tShadow.matrix);
  });
  shadows.name='ground-contact-shadows';shadows.userData.airHidden=true;
  shadows.computeBoundingSphere();group.add(shadows);

  if (island) {
    for (let t = -110; t < 111; t += 6) {
      if (Math.abs(t) < 6) continue;
      b.box(t, .014, 0, 2.9, .008, .132, 0xf4db89);
      b.box(0, .014, t, .132, .008, 2.9, 0xf4db89);
    }
    for (const s of [-1, 1]) for (const f of [-1, 1]) {
      b.box(s * 59, .014, f * 4.46, 107, .008, .13, 0xe2dac5);
      b.box(f * 4.46, .014, s * 59, .13, .008, 107, 0xe2dac5);
    }
    for (let i = 0; i < 44; i++) {
      const a = rand() * 6.28, r = 78 + rand() * 45;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.min(Math.abs(x), Math.abs(z)) > 10) addPalmTree(group, x, 0, z, .73 + rand() * .94);
    }
  }
  if (map === 'mill_yard' || map === 'skydeck_arena') {
    for (const s of [-1, 1]) {
      b.box(s * 14, .012, 0, .122, .014, 69, 0xe4ab4e);
      for (let i = -5; i <= 5; i++) b.box(s * 11, .012, i * 6, 6, .014, .092, 0xe6dbb6);
    }
    for (let i = 0; i < 64; i++) {
      const a = i * 2.4, r = 71 + rand() * 50, height = 5 + rand() * (map === 'mill_yard' ? 18 : 39);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      b.box(x, height * .5 - 1, z, 9, height, 10, rand() > .5 ? 0x647175 : 0x93928a);
      for (let y = 4; y < height - 1; y += 3.5) b.box(x, y, z, 9.07, 1.25, 10.1, 0x394b54);
    }
  }

  // Silhouettes outside the playable perimeter, never on a firing lane.
  const rock = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ map:rockTexture??null,roughness:.96,color:0xb9b1a2 }), 76);
  const t = new THREE.Object3D();
  for (let i = 0; i < 76; i++) {
    const a = i * 2.4, r = ((map === 'ember_coast'||map==='suryagarh') ? (map==='suryagarh'?1320:1050) : island ? 218 : 120) + rand() * 34;
    t.position.set(Math.cos(a) * r, -7, Math.sin(a) * r);
    t.rotation.set(rand() * .25, a, rand() * .45);
    t.scale.set(19 + rand() * 37, 11 + rand() * 32, 24 + rand() * 19);
    t.updateMatrix();
    rock.setMatrixAt(i, t.matrix);
    rock.setColorAt(i, new THREE.Color(rand() > .47 ? 0x72756a : 0x897b68));
  }
  group.add(rock);
  b.build(group);

  if (!island && map !== 'coastal_village') return;
  const blades: number[] = [], shades: number[] = [];
  for (let i = 0; i < (island ? 3900 : 580); i++) {
    const a = rand() * 6.28, r = Math.sqrt(rand()) * (island ? 124 : 44);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (island ? Math.min(Math.abs(x), Math.abs(z)) < 5.46 : r < 17) continue;
    const height = .068 + rand() * .29;
    for (let j = 0; j < 9; j++) {
      const u = x + rand() * .48, v = z + rand() * .48;
      const dx = Math.cos(j * 2.4) * .032, dz = Math.sin(j * 2.4) * .032;
      blades.push(u - dx, 0, v - dz, u + dx, 0, v + dz, u + dz * 5, height * (.62 + rand() * .6), v - dx * 5);
      shades.push(.048, .059, .014, .062, .081, .025, .32, .37, .109);
    }
  }
  const patch = new THREE.BufferGeometry();
  patch.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3));
  patch.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  const grass = new THREE.Mesh(patch, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true }));
  grass.material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.x += sin(position.x*.75+position.z+wind*1.8)*position.y*.23;');
    shader.vertexShader='uniform float wind;\n'+shader.vertexShader;
    shader.uniforms.wind=grass.userData.wind;
  };
  grass.userData.wind={value:0};
  grass.name='grass';grass.userData.airHidden=true;
  group.add(grass);
}
