import * as THREE from 'three';

// Cross sections from bottom to top, in metres. Offset the centre to model
// curved profiles without adding a separate mesh at each bend.
type Ring = [y: number, radiusX: number, radiusZ: number, z?: number, x?: number];
type Tint = THREE.ColorRepresentation;
const signedPow = (v: number, p: number) => Math.sign(v) * Math.pow(Math.abs(v), p);

/** Bake the details on a rigid part into one indexed, vertex-coloured mesh. */
export class Surface {
  private positions: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];
  private uv: number[] = [];

  private segments: number;
  constructor(segments = 16) { this.segments = segments; }

  profile(tint: Tint, rings: Ring[], squareness = 1, roll = 0, pivotY = 0, pivotX = 0) {
    const n = this.segments;
    const color = new THREE.Color(tint);
    const cs = Math.cos(roll), sn = Math.sin(roll);
    const start = this.positions.length / 3;
    rings.forEach(([y, rx, rz, z = 0, x = 0], j) => {
      const shade = j === 0 ? 0.54 : j === 1 ? 0.83 : 1;
      for (let k = 0; k <= n; k++) {
        const a = k / n * Math.PI * 2 + Math.PI;
        const u = x + rx * signedPow(Math.sin(a), squareness) - pivotX;
        const v = y - pivotY;
        this.positions.push(pivotX + cs * u - sn * v, pivotY + sn * u + cs * v, z + rz * signedPow(Math.cos(a), squareness));
        this.colors.push(color.r * shade, color.g * shade, color.b * shade);
        this.uv.push(k / n, y * 3);
        if (j && k) {
          const i = start + j * (n + 1) + k;
          this.indices.push(i - n - 2, i - n - 1, i, i - n - 2, i, i - 1);
        }
      }
    });
    const last = start + (rings.length - 1) * (n + 1);
    for (let i = 1; i < n - 1; i++) {
      this.indices.push(start, start + i + 1, start + i, last, last + i, last + i + 1);
    }
  }

  pad(tint: Tint, x: number, y: number, z: number, w: number, h: number, d: number, roll = 0) {
    const a = w / 2, b = h / 2, c = d / 2, r = Math.min(a, b, c) * 0.35;
    this.profile(tint, [[y - b, a - r, c - r, z, x], [y - b + r, a, c, z, x], [y + b - r, a, c, z, x], [y + b, a - r, c - r, z, x]], 0.38, roll, y, x);
  }

  oval(tint: Tint, x: number, y: number, z: number, a: number, b: number, c: number, roll = 0) {
    const rings: Ring[] = [];
    for (let i = -4; i <= 4; i++) {
      const t = i * Math.PI / 8;
      rings.push([y + b * Math.sin(t), a * Math.cos(t), c * Math.cos(t), z, x]);
    }
    this.profile(tint, rings, 1, roll, y, x);
  }

  mesh(parent: THREE.Object3D, metalness = 0.08, roughness = 0.8) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness, roughness });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
}
