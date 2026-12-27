import * as THREE from 'three';
import { C, clamp, cyl, live, mat, put, rbox, surface, tape } from './kit.ts';

const L = 3.9, W = 2.1, R = 0.55; // ice size and corner radius
export interface Rink {
  group: THREE.Group; hit: THREE.Object3D; ice: THREE.Mesh; puck: THREE.Object3D;
  shoot(vx: number, vz: number): void;
  readonly moving: boolean; reset(): void;
  aim(v: { x: number; z: number } | null): void;
  onEnd: (r: { goal: boolean; saved: boolean; speeds: number[]; banks: number; distance: number }) => void;
  onHit: (hard: number) => void;
  update(t: number, dt: number, mains: number): void;
}

export function buildRink(scene: THREE.Object3D): Rink {
  const group = put(new THREE.Group(), scene, [7.0, 0, 0.35], [0, -0.2, 0]);
  const wood = mat(0x8a5733, 0.55);
  put(rbox(L + 0.55, 0.3, W + 0.55, 0.1, wood), group, [0, 0.17, 0]);
  for (const x of [-1.8, 1.8]) for (const z of [-0.95, 0.95]) put(cyl(0.12, 0.1, 0.1, mat(0x26212c, 0.8)), group, [x, 0.0, z]);

  const s = surface(1024, 552);
  const base = document.createElement('canvas');
  base.width = 1024; base.height = 552;
  {
    const g = base.getContext('2d')!;
    const px = (x: number) => (x / L + 0.5) * 1024;
    g.fillStyle = '#e6f1f6'; g.fillRect(0, 0, 1024, 552);
    let sd = 5; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    g.strokeStyle = 'rgba(120,160,185,.16)';
    for (let i = 0; i < 160; i++) { g.lineWidth = 0.6 + r(); g.beginPath(); const x = r() * 1024, y = r() * 552; g.moveTo(x, y); g.quadraticCurveTo(x + r() * 90 - 45, y + r() * 90 - 45, x + r() * 170 - 85, y + r() * 120 - 60); g.stroke(); }
    const line = (x: number, w: number, c: string) => { g.fillStyle = c; g.fillRect(px(x) - w / 2, 0, w, 552); };
    line(0, 11, '#d13a2c'); line(-0.62, 11, '#2b5fa8'); line(0.62, 11, '#2b5fa8'); line(-1.62, 4, '#d13a2c'); line(1.62, 4, '#d13a2c');
    g.strokeStyle = '#2b5fa8'; g.lineWidth = 5; g.beginPath(); g.arc(512, 276, 74, 0, 7); g.stroke();
    g.strokeStyle = '#d13a2c';
    for (const x of [-1.2, 1.2]) for (const y of [140, 412]) { g.beginPath(); g.arc(px(x), y, 58, 0, 7); g.stroke(); g.fillStyle = '#d13a2c'; g.beginPath(); g.arc(px(x), y, 8, 0, 7); g.fill(); }
    for (const d of [-1, 1]) { g.fillStyle = 'rgba(90,160,215,.4)'; g.strokeStyle = '#d13a2c'; g.beginPath(); g.arc(px(1.62 * d), 276, 58, d > 0 ? Math.PI / 2 : -Math.PI / 2, d > 0 ? Math.PI * 1.5 : Math.PI / 2); g.fill(); g.stroke(); }
  }
  s.g.drawImage(base, 0, 0);
  const shape = (w: number, h: number, r: number) => {
    const p = new THREE.Shape();
    p.moveTo(-w + r, -h); p.lineTo(w - r, -h); p.absarc(w - r, -h + r, r, -Math.PI / 2, 0, false);
    p.lineTo(w, h - r); p.absarc(w - r, h - r, r, 0, Math.PI / 2, false);
    p.lineTo(-w + r, h); p.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false);
    p.lineTo(-w, -h + r); p.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5, false);
    return p;
  };
  const iceGeo = new THREE.ShapeGeometry(shape(L / 2, W / 2, R), 16);
  const p = iceGeo.attributes.position, uv = iceGeo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / L + 0.5, p.getY(i) / W + 0.5);
  const ice = live(put(new THREE.Mesh(iceGeo, new THREE.MeshStandardMaterial({ map: s.tex, roughness: 0.16, metalness: 0.02 })), group, [0, 0.335, 0], [-Math.PI / 2, 0, 0]));
  ice.receiveShadow = true;
  const ring = shape(L / 2 + 0.09, W / 2 + 0.09, R + 0.09);
  ring.holes.push(shape(L / 2, W / 2, R));
  const wall = (h: number, y: number, m: THREE.Material) => { const w = put(new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: h, bevelEnabled: false, curveSegments: 16 }), m), group, [0, y, 0], [-Math.PI / 2, 0, 0]); w.castShadow = w.receiveShadow = true; return w; };
  wall(0.2, 0.32, mat(0xf4f0e6, 0.4)); wall(0.035, 0.52, mat(C.navy, 0.4)); wall(0.035, 0.3, mat(C.maize, 0.4));

  const red = mat(C.tomato, 0.35);
  const goal = (d: number) => {
    const g = put(new THREE.Group(), group, [1.62 * d, 0.34, 0], [0, d > 0 ? Math.PI / 2 : -Math.PI / 2, 0]);
    for (const x of [-0.27, 0.27]) put(cyl(0.025, 0.025, 0.3, red, 10), g, [x, 0.15, 0]);
    put(cyl(0.025, 0.025, 0.56, red, 10), g, [0, 0.3, 0], [0, 0, Math.PI / 2]);
    const net = put(new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.26, 0.2, 9, 5, 3), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.5 })), g, [0, 0.14, 0.12]);
    void net;
  };
  goal(1); goal(-1);
  const figure = (color: number, x: number, z: number, ry: number) => {
    const f = put(new THREE.Group(), group, [x, 0.34, z], [0, ry, 0]);
    put(cyl(0.1, 0.11, 0.03, mat(0x26212c, 0.6), 20), f, [0, 0.015, 0]);
    put(rbox(0.15, 0.17, 0.09, 0.03, mat(0x26304f, 0.6)), f, [0, 0.12, 0]);
    put(rbox(0.21, 0.2, 0.12, 0.045, mat(color, 0.5)), f, [0, 0.29, 0]);
    put(new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), mat(color, 0.35)), f, [0, 0.45, 0]).castShadow = true;
    put(rbox(0.022, 0.34, 0.022, 0.008, mat(0xd3a565, 0.6)), f, [0.13, 0.17, 0.12], [0.5, 0, 0.25]);
    return f;
  };
  figure(C.maize, -0.95, 0.42, 1.3); figure(C.maize, -0.35, -0.6, 1.7); figure(C.tomato, 0.55, 0.62, -1.4); figure(C.tomato, 0.8, -0.42, -1.8);
  const goalie = live(figure(C.tomato, 1.5, 0, -Math.PI / 2));
  goalie.scale.set(1.1, 0.92, 1.1);

  const puck = live(put(cyl(0.082, 0.082, 0.05, mat(0x141216, 0.45), 24), group, [-1.1, 0.362, 0]));
  const arrow = live(put(new THREE.Mesh(new THREE.PlaneGeometry(1, 0.05), new THREE.MeshBasicMaterial({ color: C.tomato, transparent: true, opacity: 0.85, toneMapped: false })), group, [0, 0.345, 0], [-Math.PI / 2, 0, 0]));
  arrow.visible = false;
  put(tape('Rink', 0.18, '#24365f'), group, [-1.75, 0.18, W / 2 + 0.285]);

  let vx = 0, vz = 0, moving = false, banks = 0, distance = 0, clock = 0;
  let speeds: number[] = [];
  const hit = put(new THREE.Mesh(new THREE.BoxGeometry(L + 0.6, 0.9, W + 0.6), new THREE.MeshBasicMaterial({ visible: false })), group, [0, 0.4, 0]);
  const toPx = (x: number, z: number): [number, number] => [(x / L + 0.5) * 1024, (z / W + 0.5) * 552];
  const heat = (v: number) => `hsla(${clamp(48 - v * 9, 2, 48)}, 95%, 52%, .9)`;
  const finish = (goalScored: boolean, saved: boolean) => {
    moving = false; vx = vz = 0;
    api.onEnd({ goal: goalScored, saved, speeds, banks, distance });
  };
  const api: Rink = {
    group, hit, ice, puck, onEnd: () => {}, onHit: () => {},
    get moving() { return moving; },
    reset() {
      moving = false; vx = vz = 0;
      puck.position.set(-1.1, 0.362, 0);
      s.g.drawImage(base, 0, 0); s.tex.needsUpdate = true;
    },
    aim(v) {
      arrow.visible = !!v && !moving;
      if (!v) return;
      const len = Math.hypot(v.x, v.z);
      arrow.scale.x = Math.max(0.01, len);
      arrow.position.set(puck.position.x + v.x / 2, 0.345, puck.position.z + v.z / 2);
      arrow.rotation.set(-Math.PI / 2, 0, -Math.atan2(v.z, v.x));
    },
    shoot(ax, az) {
      api.reset();
      const sp = Math.hypot(ax, az), k = sp > 7.5 ? 7.5 / sp : 1;
      vx = ax * k; vz = az * k;
      moving = sp > 0.15; banks = 0; distance = 0; speeds = []; clock = 0;
      arrow.visible = false;
    },
    update(t, dt) {
      goalie.position.z = Math.sin(t * 1.7) * 0.2;
      if (!moving) return;
      const n = 6, h = Math.min(dt, 0.04) / n;
      for (let i = 0; i < n && moving; i++) {
        const ox = puck.position.x, oz = puck.position.z;
        let x = ox + vx * h, z = oz + vz * h;
        const lx = L / 2 - 0.085, lz = W / 2 - 0.085, r = R - 0.085;
        // rounded-corner boards
        const cx = Math.abs(x) - (lx - r), cz = Math.abs(z) - (lz - r);
        let nx = 0, nz = 0;
        if (cx > 0 && cz > 0) { const d = Math.hypot(cx, cz); if (d > r) { nx = (-Math.sign(x) * cx) / d; nz = (-Math.sign(z) * cz) / d; x += nx * (d - r); z += nz * (d - r); } }
        else if (Math.abs(x) > lx) { nx = -Math.sign(x); x = Math.sign(x) * lx; }
        else if (Math.abs(z) > lz) { nz = -Math.sign(z); z = Math.sign(z) * lz; }
        const vn = vx * nx + vz * nz;
        if (vn < 0) { vx -= 1.78 * vn * nx; vz -= 1.78 * vn * nz; banks++; api.onHit(-vn); }
        // goalie and skaters are simple pegs
        for (const [px, pz, pr] of [[goalie.position.x, goalie.position.z, 0.15], [0.55, 0.62, 0.11], [0.8, -0.42, 0.11], [-0.35, -0.6, 0.11], [-0.95, 0.42, 0.11]]) {
          const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
          if (d < pr + 0.08 && d > 0) {
            const ux = dx / d, uz = dz / d, v = vx * ux + vz * uz;
            if (v < 0) { vx -= 1.6 * v * ux; vz -= 1.6 * v * uz; api.onHit(-v); }
            x = px + ux * (pr + 0.081); z = pz + uz * (pr + 0.081);
          }
        }
        const sp = Math.hypot(vx, vz);
        distance += Math.hypot(x - ox, z - oz);
        const [a, b] = toPx(ox, oz), [c, d] = toPx(x, z);
        s.g.strokeStyle = heat(sp); s.g.lineWidth = 7; s.g.lineCap = 'round';
        s.g.beginPath(); s.g.moveTo(a, b); s.g.lineTo(c, d); s.g.stroke();
        if (ox < 1.62 && x >= 1.62 && Math.abs(z) < 0.23) { puck.position.set(1.72, 0.362, z); finish(true, false); break; }
        puck.position.set(x, 0.362, z);
        const drag = Math.exp(-0.42 * h); vx *= drag; vz *= drag;
        const slow = Math.max(0, 1 - (0.35 * h) / Math.max(sp, 0.001)); vx *= slow; vz *= slow;
        if (sp < 0.12) finish(false, false);
      }
      clock += dt;
      if (clock > 0.05) { speeds.push(Math.hypot(vx, vz)); clock = 0; }
      s.tex.needsUpdate = true;
    },
  };
  return api;
}
