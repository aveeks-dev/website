import * as THREE from 'three';
import { C, bake, ball, clamp, cyl, damp, live, mat, put, rbox, surface } from './kit.ts';

export type Mood = 'ok' | 'happy' | 'worried' | 'sleepy' | 'shock';
export interface Robot { group: THREE.Group; hit: THREE.Object3D; headWorld: THREE.Vector3; mood: Mood; /** Glow in a blackout. */ lantern: number; look(p: THREE.Vector3): void; hop(): void; talk(s: number): void; drive(x: number, z: number): void; update(t: number, dt: number, mains: number): void }

/** The bench robot. Runs on its own battery, so it is the only thing awake in a blackout. */
export function buildRobot(scene: THREE.Object3D): Robot {
  const group = live(put(new THREE.Group(), scene, [4.75, 0, 1.5], [0, -0.2, 0]));
  const shell = mat(C.maize, 0.42), dark = mat(0x2a2530, 0.6), steel = mat(C.steel, 0.35, 0.8);
  for (const x of [-0.48, 0.48]) {
    put(rbox(0.24, 0.36, 0.98, 0.16, dark), group, [x, 0.2, 0]);
    for (const z of [-0.3, 0, 0.3]) put(cyl(0.1, 0.1, 0.27, steel, 16), group, [x, 0.18, z], [0, 0, Math.PI / 2]);
  }
  const body = put(new THREE.Group(), group, [0, 0.36, 0]);
  put(rbox(0.86, 0.72, 0.72, 0.14, shell), body, [0, 0.36, 0]);
  put(rbox(0.5, 0.3, 0.05, 0.03, mat(C.putty, 0.6)), body, [0, 0.32, 0.36]);
  for (let i = 0; i < 3; i++) put(cyl(0.035, 0.035, 0.04, mat([C.tomato, C.sage, C.navy][i], 0.4), 14), body, [-0.14 + i * 0.14, 0.36, 0.395], [Math.PI / 2, 0, 0]);
  const arms = [-1, 1].map((sx) => {
    const a = live(put(new THREE.Group(), body, [sx * 0.5, 0.52, 0]));
    put(ball(0.1, steel), a);
    put(cyl(0.05, 0.05, 0.42, steel, 12), a, [0, -0.24, 0]);
    put(rbox(0.17, 0.16, 0.2, 0.05, dark), a, [0, -0.5, 0]);
    return a;
  });
  put(cyl(0.1, 0.1, 0.16, steel), body, [0, 0.79, 0]);
  const head = live(put(new THREE.Group(), body, [0, 1.18, 0]));
  put(rbox(1.16, 0.78, 0.72, 0.2, shell), head);
  put(rbox(0.96, 0.58, 0.08, 0.13, dark), head, [0, 0, 0.35]);
  for (const x of [-0.62, 0.62]) put(cyl(0.14, 0.14, 0.1, steel), head, [x, 0, 0], [0, 0, Math.PI / 2]);
  const antenna = live(put(new THREE.Group(), head, [0.26, 0.38, 0]));
  put(cyl(0.018, 0.018, 0.4, steel, 8), antenna, [0, 0.2, 0]);
  const tipMat = new THREE.MeshBasicMaterial({ color: C.tomato, toneMapped: false });
  put(new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), tipMat), antenna, [0, 0.43, 0]);
  const s = surface(320, 192);
  const face = new THREE.MeshBasicMaterial({ map: s.tex, toneMapped: false });
  put(new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.52), face), head, [0, 0, 0.394]);
  const glow = new THREE.PointLight(0xffc76b, 0, 9, 1.5);
  put(glow, head, [0, 0.05, 1.0]);
  const hit = put(new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 1.2), new THREE.MeshBasicMaterial({ visible: false })), group, [0, 1.05, 0]);

  bake(body); bake(head); arms.forEach(bake);
  const target = new THREE.Vector3(0, 3, 14), tmp = new THREE.Vector3();
  const HOME_YAW = -0.2;
  const path: THREE.Vector2[] = [];
  let turn = HOME_YAW;
  let yaw = 0, pitch = 0, hop = 0, talking = 0, blinkAt = 2, last = '';
  const drawFace = (m: Mood, lid: number, ex: number, ey: number, mouth: number) => {
    const key = [m, lid.toFixed(1), ex.toFixed(0), ey.toFixed(0), mouth.toFixed(1)].join();
    if (key === last) return;
    last = key;
    const g = s.g;
    g.fillStyle = '#17110f';
    g.fillRect(0, 0, 320, 192);
    g.fillStyle = g.strokeStyle = '#ffd27a';
    g.lineWidth = 13;
    g.lineCap = 'round';
    for (const x of [98, 222]) {
      const cx = x + ex, cy = 80 + ey;
      g.beginPath();
      if (m === 'happy') g.arc(cx, cy + 14, 25, Math.PI * 1.1, Math.PI * 1.9), g.stroke();
      else if (m === 'sleepy') g.moveTo(cx - 24, cy + 6), g.lineTo(cx + 24, cy + 6), g.stroke();
      else {
        const rad = m === 'shock' ? 32 : 25;
        g.ellipse(cx, cy, rad * (m === 'shock' ? 1 : 0.86), Math.max(4, rad * (1 - lid)), 0, 0, 7);
        g.fill();
      }
      if (m === 'worried') { g.beginPath(); const d = x < 160 ? 1 : -1; g.moveTo(cx - 26 * d, cy - 34); g.lineTo(cx + 20 * d, cy - 47); g.stroke(); }
    }
    g.lineWidth = 9;
    g.beginPath();
    if (mouth > 0.05) g.ellipse(160, 146, 17, 4 + mouth * 14, 0, 0, 7), g.fill();
    else if (m === 'worried' || m === 'shock') g.arc(160, 164, 18, Math.PI * 1.2, Math.PI * 1.8), g.stroke();
    else g.arc(160, 130, 20, Math.PI * 0.2, Math.PI * 0.8), g.stroke();
    s.tex.needsUpdate = true;
  };
  const api: Robot = {
    group, hit, headWorld: new THREE.Vector3(), mood: 'ok', lantern: 20,
    look: (p) => { target.copy(p); },
    hop: () => { hop = 1; },
    talk: (sec) => { talking = sec; },
    drive(x, z) {
      path.length = 0;
      const p = group.position;
      if (Math.hypot(p.x - x, p.z - z) < 0.05) return;
      // everything breakable is at the back, so take the front edge of the desk
      const lane = 3.35;
      if (Math.abs(p.x - x) > 1) path.push(new THREE.Vector2(p.x + Math.sign(x - p.x) * 0.5, lane), new THREE.Vector2(x - Math.sign(x - p.x) * 0.5, lane));
      path.push(new THREE.Vector2(x, z));
    },
    update(t, dt, mains) {
      let want = HOME_YAW - group.position.x * 0.02;
      if (path.length) {
        const g = path[0], dx = g.x - group.position.x, dz = g.y - group.position.z, d = Math.hypot(dx, dz);
        const step = Math.min(d, dt * 6.2);
        want = Math.atan2(dx, dz);
        if (d > 1e-4) { group.position.x += (dx / d) * step; group.position.z += (dz / d) * step; }
        if (d - step < 0.02) path.shift();
      }
      let diff = (want - turn) % (Math.PI * 2);
      if (diff > Math.PI) diff -= Math.PI * 2; else if (diff < -Math.PI) diff += Math.PI * 2;
      turn += diff * Math.min(1, dt * 9);
      group.rotation.y = turn;
      body.rotation.x = damp(body.rotation.x, path.length ? 0.13 : 0, 8, dt);
      group.updateMatrixWorld();
      head.getWorldPosition(api.headWorld);
      tmp.copy(target).sub(api.headWorld);
      const wantYaw = clamp(Math.atan2(tmp.x, tmp.z) - group.rotation.y, -1.1, 1.1);
      const wantPitch = clamp(-Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z)), -0.5, 0.35);
      yaw = damp(yaw, wantYaw, 7, dt);
      pitch = damp(pitch, wantPitch, 7, dt);
      head.rotation.set(pitch, yaw, Math.sin(t * 0.9) * 0.025);
      body.rotation.y = yaw * 0.25;
      antenna.rotation.z = Math.sin(t * 2.3) * 0.06 + hop * Math.sin(t * 40) * 0.2;
      hop = Math.max(0, hop - dt * 2.2);
      group.position.y = Math.abs(Math.sin(hop * Math.PI * 2)) * 0.26 * hop;
      const flap = api.mood === 'shock' ? 2.3 + Math.sin(t * 24) * 0.16 : api.mood === 'happy' ? 1.7 + Math.sin(t * 9) * 0.35 : 0.14 + Math.sin(t * 1.4) * 0.04;
      arms.forEach((a, i) => (a.rotation.z = damp(a.rotation.z, (i ? 1 : -1) * flap, 9, dt)));
      if (t > blinkAt) blinkAt = t + 2 + Math.random() * 4;
      const lid = blinkAt - t < 0.12 ? 0.9 : 0;
      talking = Math.max(0, talking - dt);
      drawFace(api.mood, lid, clamp((wantYaw - yaw) * 40 + yaw * 10, -16, 16), clamp(pitch * 18, -9, 9), talking > 0 ? Math.abs(Math.sin(t * 13)) : 0);
      glow.intensity = 1.2 + api.lantern * (1 - mains);
      tipMat.color.setHex(C.tomato).multiplyScalar(mains > 0.5 ? 1 : 0.4 + (Math.sin(t * 6) > 0 ? 2 : 0));
    },
  };
  return api;
}
