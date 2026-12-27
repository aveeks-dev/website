import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const C = {
  night: 0x1d1830, wall: 0x54456b, walnut: 0x6b3f26, putty: 0xe9dcc0, puttyDark: 0xc9b896,
  tomato: 0xe4452b, maize: 0xffc72e, ice: 0xcfe6f2, ink: 0x1b1722, steel: 0x8d8a94, navy: 0x24365f, sage: 0x7d9b84,
};

const mats = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: number, roughness = 0.6, metalness = 0): THREE.MeshStandardMaterial {
  const key = `${color}|${roughness}|${metalness}`;
  let m = mats.get(key);
  if (!m) mats.set(key, (m = new THREE.MeshStandardMaterial({ color, roughness, metalness })));
  return m;
}

type V3 = [number, number, number];
export function put<T extends THREE.Object3D>(o: T, parent: THREE.Object3D, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]): T {
  o.position.set(...p);
  o.rotation.set(...r);
  parent.add(o);
  return o;
}
function shadow(m: THREE.Mesh) {
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
const boxes = new Map<string, THREE.BufferGeometry>();
export function rbox(w: number, h: number, d: number, r: number, m: THREE.Material): THREE.Mesh {
  // three keyboards' worth of identical keycaps: build each shape once
  const key = `${w},${h},${d},${r}`;
  let g = boxes.get(key);
  if (!g) boxes.set(key, (g = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01))));
  return shadow(new THREE.Mesh(g, m));
}
export function cyl(rt: number, rb: number, h: number, m: THREE.Material, seg = 32): THREE.Mesh {
  return shadow(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m));
}
export function ball(r: number, m: THREE.Material): THREE.Mesh {
  return shadow(new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), m));
}
export function lathe(points: [number, number][], m: THREE.Material): THREE.Mesh {
  return shadow(new THREE.Mesh(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 48), m));
}

export interface Surface {
  canvas: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
}
export function surface(w: number, h: number): Surface {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { canvas, g, tex };
}

/** A strip of embossed label-maker tape. */
export function tape(text: string, height = 0.24, color = '#c4311c'): THREE.Mesh {
  const s = surface(16, 72);
  const font = '800 40px "Martian Mono Variable", monospace';
  s.g.font = font;
  const chars = [...text.toUpperCase()];
  const step = 36;
  s.canvas.width = chars.length * step + 44;
  s.g.fillStyle = color;
  s.g.fillRect(0, 0, s.canvas.width, 72);
  const sheen = s.g.createLinearGradient(0, 0, 0, 72);
  sheen.addColorStop(0, 'rgba(255,255,255,.22)');
  sheen.addColorStop(0.25, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,.22)');
  s.g.fillStyle = sheen;
  s.g.fillRect(0, 0, s.canvas.width, 72);
  s.g.font = font;
  s.g.textAlign = 'center';
  s.g.textBaseline = 'middle';
  chars.forEach((c, i) => {
    const y = 38 + Math.sin(i * 12.9) * 1.1;
    s.g.fillStyle = 'rgba(255,255,255,.35)';
    s.g.fillText(c, 22 + (i + 0.5) * step, y + 2);
    s.g.fillStyle = '#fffaf0';
    s.g.fillText(c, 22 + (i + 0.5) * step, y);
  });
  const w = (height * s.canvas.width) / 72;
  const geo = new THREE.BoxGeometry(w, height, 0.02);
  for (let i = 0; i < 16; i++) geo.attributes.uv.setXY(i, 0.01, 0.5); // plain edges, no squashed lettering
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: s.tex, roughness: 0.35 }));
  m.castShadow = true;
  return m;
}

/** A sticky note with a curled lower edge. */
export function sticky(lines: string[], color = '#ffdf6b', size = 0.95, px = 44): THREE.Mesh {
  const s = surface(320, 320);
  s.g.fillStyle = color;
  s.g.fillRect(0, 0, 320, 320);
  const shade = s.g.createLinearGradient(0, 0, 0, 320);
  shade.addColorStop(0, 'rgba(90,50,0,.16)');
  shade.addColorStop(0.2, 'rgba(90,50,0,0)');
  s.g.fillStyle = shade;
  s.g.fillRect(0, 0, 320, 320);
  s.g.fillStyle = '#2b2233';
  s.g.font = `600 ${px}px "Shantell Sans Variable", cursive`;
  lines.forEach((l, i) => s.g.fillText(l, 26, 74 + i * px * 1.22));
  const geo = new THREE.PlaneGeometry(size, size, 1, 10);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = 0.5 - pos.getY(i) / size;
    pos.setZ(i, t * t * 0.16 * size);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: s.tex, roughness: 0.9, side: THREE.DoubleSide }));
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function woodTexture(base = '#7a4a2c'): THREE.CanvasTexture {
  const s = surface(1024, 512);
  const { g } = s;
  g.fillStyle = base;
  g.fillRect(0, 0, 1024, 512);
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 420; i++) {
    const y = r() * 512;
    const dark = r() > 0.45;
    g.strokeStyle = dark ? `rgba(38,16,6,${0.05 + r() * 0.17})` : `rgba(226,154,96,${0.03 + r() * 0.1})`;
    g.lineWidth = 0.6 + r() * 2.6;
    g.beginPath();
    const a = r() * 7, f = 0.002 + r() * 0.004, p = r() * 9;
    for (let x = 0; x <= 1024; x += 16) g.lineTo(x, y + Math.sin(x * f + p) * a + Math.sin(x * f * 3.1 + p) * a * 0.3);
    g.stroke();
  }
  // plank seams
  for (const y of [128, 256, 384]) {
    g.fillStyle = 'rgba(20,8,4,.55)';
    g.fillRect(0, y, 1024, 2);
    g.fillStyle = 'rgba(255,190,130,.12)';
    g.fillRect(0, y + 2, 1024, 1);
  }
  s.tex.wrapS = s.tex.wrapT = THREE.RepeatWrapping;
  return s.tex;
}

/** A hanging cable. Verlet points, a floor to land on, and a tube that follows. */
export class Rope {
  readonly mesh: THREE.Mesh;
  readonly p: THREE.Vector3[];
  private readonly prev: THREE.Vector3[];
  private readonly seg: number;
  private quiet = 0;
  a: THREE.Vector3;
  /** null once this end has come loose */
  b: THREE.Vector3 | null;
  /** Fixed exit directions so a cable leaves its socket straight. */
  constructor(a: THREE.Vector3, b: THREE.Vector3, length: number, private radius: number, material: THREE.Material, private count = 22, private floor = 0.05) {
    this.a = a.clone();
    this.b = b.clone();
    this.seg = length / (count - 1);
    this.p = Array.from({ length: count }, (_, i) => {
      const v = a.clone().lerp(b, i / (count - 1));
      v.y = Math.max(floor, v.y - Math.sin((Math.PI * i) / (count - 1)) * 0.4);
      v.z += Math.sin((Math.PI * i) / (count - 1)) * 0.3;
      return v;
    });
    this.prev = this.p.map((v) => v.clone());
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 9 * 3), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 9 * 3), 3));
    const idx: number[] = [];
    for (let i = 0; i < count - 1; i++)
      for (let j = 0; j < 8; j++) {
        const q = i * 9 + j;
        idx.push(q, q + 9, q + 1, q + 1, q + 9, q + 10);
      }
    geo.setIndex(idx);
    this.mesh = new THREE.Mesh(geo, material);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    for (let i = 0; i < 240; i++) this.step(1 / 60);
    this.skin();
  }
  wake() { this.quiet = 0; }
  get end() { return this.p[this.count - 1]; }
  get beforeEnd() { return this.p[this.count - 3]; }
  step(dt: number) {
    const g = -14 * dt * dt;
    let moved = 0;
    for (let i = 0; i < this.count; i++) {
      const p = this.p[i], o = this.prev[i];
      const vx = (p.x - o.x) * 0.982, vy = (p.y - o.y) * 0.982, vz = (p.z - o.z) * 0.982;
      moved = Math.max(moved, Math.abs(vx) + Math.abs(vy) + Math.abs(vz));
      o.copy(p);
      p.x += vx; p.y += vy + g; p.z += vz;
      if (p.y < this.floor) {
        p.y = this.floor;
        o.x += (p.x - o.x) * 0.5; o.z += (p.z - o.z) * 0.5;
      }
      if (p.z < -3.86) p.z = -3.86;
    }
    const d = new THREE.Vector3();
    for (let k = 0; k < 26; k++) {
      this.p[0].copy(this.a);
      if (this.b) this.p[this.count - 1].copy(this.b);
      for (let i = 0; i < this.count - 1; i++) {
        const u = this.p[i], v = this.p[i + 1];
        d.subVectors(v, u);
        const len = d.length() || 1e-6;
        d.multiplyScalar(((len - this.seg) / len) * 0.5);
        u.add(d); v.sub(d);
      }
      // a little stiffness
      for (let i = 1; i < this.count - 1; i++) {
        d.addVectors(this.p[i - 1], this.p[i + 1]).multiplyScalar(0.5).sub(this.p[i]);
        this.p[i].addScaledVector(d, 0.06);
      }
    }
    this.p[0].copy(this.a);
    if (this.b) this.p[this.count - 1].copy(this.b);
    this.quiet = moved < 0.0012 ? this.quiet + 1 : 0;
  }
  update(dt: number) {
    if (this.quiet > 40) return;
    this.step(Math.min(dt, 1 / 40));
    this.skin();
  }
  at(t: number, out = new THREE.Vector3()) {
    const f = THREE.MathUtils.clamp(t, 0, 1) * (this.count - 1);
    const i = Math.min(this.count - 2, Math.floor(f));
    return out.lerpVectors(this.p[i], this.p[i + 1], f - i);
  }
  private skin() {
    const pos = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const nor = this.mesh.geometry.attributes.normal as THREE.BufferAttribute;
    const t = new THREE.Vector3(), n = new THREE.Vector3(0.3, 0.1, 1), b = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i < this.count; i++) {
      t.subVectors(this.p[Math.min(this.count - 1, i + 1)], this.p[Math.max(0, i - 1)]).normalize();
      n.addScaledVector(t, -n.dot(t)).normalize();
      b.crossVectors(t, n);
      for (let j = 0; j <= 8; j++) {
        const a = (j / 8) * Math.PI * 2;
        v.set(0, 0, 0).addScaledVector(n, Math.cos(a)).addScaledVector(b, Math.sin(a));
        nor.setXYZ(i * 9 + j, v.x, v.y, v.z);
        pos.setXYZ(i * 9 + j, this.p[i].x + v.x * this.radius, this.p[i].y + v.y * this.radius, this.p[i].z + v.z * this.radius);
      }
    }
    pos.needsUpdate = nor.needsUpdate = true;
  }
}

export const damp = THREE.MathUtils.damp;
export const clamp = THREE.MathUtils.clamp;
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Mark something that moves or changes, so bake() leaves it alone. */
export const live = <T extends THREE.Object3D>(o: T): T => { o.userData.live = true; return o; };

/** Merge every still mesh that shares a material. Cuts hundreds of draw calls to a few dozen. */
export function bake(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const groups = new Map<string, { m: THREE.Material; cast: boolean; receive: boolean; geos: THREE.BufferGeometry[] }>();
  const gone: THREE.Mesh[] = [];
  const inv = root.matrixWorld.clone().invert(), local = new THREE.Matrix4();
  const walk = (o: THREE.Object3D) => {
    if ((o.userData.live && o !== root) || !o.visible) return;
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && !(mesh as any).isInstancedMesh && !Array.isArray(mesh.material) && mesh.material.visible && !mesh.material.transparent && mesh.children.length === 0) {
      const key = `${mesh.material.uuid}|${mesh.castShadow}|${mesh.receiveShadow}`;
      let g = groups.get(key);
      if (!g) groups.set(key, (g = { m: mesh.material, cast: mesh.castShadow, receive: mesh.receiveShadow, geos: [] }));
      const src = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      const geo = new THREE.BufferGeometry();
      for (const n of ['position', 'normal', 'uv']) geo.setAttribute(n, src.getAttribute(n));
      geo.applyMatrix4(local.multiplyMatrices(inv, mesh.matrixWorld));
      g.geos.push(geo);
      gone.push(mesh);
    }
    for (const c of o.children) walk(c);
  };
  walk(root);
  for (const m of gone) { m.removeFromParent(); m.geometry.dispose(); }
  for (const g of groups.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(g.geos), g.m);
    mesh.castShadow = g.cast;
    mesh.receiveShadow = g.receive;
    mesh.matrixAutoUpdate = false;
    root.add(mesh);
  }
}
