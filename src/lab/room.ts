import * as THREE from 'three';
import { C, ball, clamp, cyl, lathe, mat, put, rbox, sticky, surface, tape, woodTexture } from './kit.ts';

export interface Room {
  group: THREE.Group;
  lampHit: THREE.Object3D;
  booksHit: THREE.Object3D;
  toggleLamp(): boolean;
  update(t: number, dt: number, mains: number): void;
}

function nightView(): THREE.CanvasTexture {
  const s = surface(768, 640);
  const g = s.g;
  const sky = g.createLinearGradient(0, 0, 0, 640);
  sky.addColorStop(0, '#0d1433');
  sky.addColorStop(0.62, '#2b3a72');
  sky.addColorStop(0.86, '#6a6f9f');
  sky.addColorStop(1, '#8a86a8');
  g.fillStyle = sky;
  g.fillRect(0, 0, 768, 640);
  const moon = g.createRadialGradient(560, 140, 20, 560, 140, 230);
  moon.addColorStop(0, 'rgba(226,236,255,.75)');
  moon.addColorStop(0.16, 'rgba(190,206,255,.28)');
  moon.addColorStop(1, 'rgba(160,180,255,0)');
  g.fillStyle = moon;
  g.fillRect(0, 0, 768, 640);
  g.fillStyle = '#eef3ff';
  g.beginPath();
  g.arc(560, 140, 40, 0, 7);
  g.fill();
  g.fillStyle = 'rgba(170,186,225,.5)';
  for (const [x, y, r] of [[548, 130, 9], [574, 152, 12], [566, 120, 6]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  let seed = 11;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // two layers of rooftops, and one tall tower
  for (const [color, base, hmin, hmax] of [['#33406f', 500, 40, 120], ['#161c3b', 560, 40, 150]] as const) {
    let x = -10;
    while (x < 780) {
      const w = 46 + r() * 74, h = hmin + r() * (hmax - hmin);
      g.fillStyle = color;
      g.fillRect(x, base - h, w, 640);
      if (r() > 0.4) { g.beginPath(); g.moveTo(x - 4, base - h); g.lineTo(x + w / 2, base - h - 26); g.lineTo(x + w + 4, base - h); g.fill(); }
      g.fillStyle = 'rgba(232,240,255,.7)';
      g.fillRect(x, base - h, w, 3);
      if (color === '#161c3b')
        for (let i = 0; i < 9; i++) if (r() > 0.55) { g.fillStyle = r() > 0.3 ? '#ffc766' : '#ffe2a6'; g.fillRect(x + 8 + (i % 3) * 14, base - h + 16 + Math.floor(i / 3) * 22, 6, 9); }
      x += w + r() * 10;
    }
  }
  g.fillStyle = '#1b2247';
  g.fillRect(232, 226, 58, 400);
  g.beginPath(); g.moveTo(226, 228); g.lineTo(261, 170); g.lineTo(296, 228); g.fill();
  g.fillStyle = '#ffe9b8';
  g.beginPath(); g.arc(261, 262, 17, 0, 7); g.fill();
  g.strokeStyle = '#1b2247'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(261, 262); g.lineTo(261, 249); g.moveTo(261, 262); g.lineTo(257, 254); g.stroke();
  return s.tex;
}

function plasterTexture() {
  const s = surface(512, 512);
  s.g.fillStyle = '#808080';
  s.g.fillRect(0, 0, 512, 512);
  let seed = 3;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) {
    s.g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.05)';
    s.g.beginPath();
    s.g.ellipse(r() * 512, r() * 512, 4 + r() * 22, 2 + r() * 8, r() * 3, 0, 7);
    s.g.fill();
  }
  s.tex.wrapS = s.tex.wrapT = THREE.RepeatWrapping;
  s.tex.repeat.set(5, 3);
  s.tex.colorSpace = THREE.NoColorSpace;
  return s.tex;
}

export function buildRoom(scene: THREE.Scene): Room {
  const group = new THREE.Group();
  scene.add(group);

  const wall = put(new THREE.Mesh(new THREE.PlaneGeometry(60, 26), new THREE.MeshStandardMaterial({ color: C.wall, roughness: 0.95, bumpMap: plasterTexture(), bumpScale: 1.6 })), group, [0, 6, -4]);
  wall.receiveShadow = true;

  const wood = woodTexture();
  wood.repeat.set(2, 1);
  const deskMat = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.52 });
  put(rbox(24, 0.5, 8.6, 0.12, deskMat), group, [0, -0.25, 0.3]);
  put(rbox(23.4, 1.5, 0.3, 0.05, deskMat), group, [0, -1.25, 4.2]);
  put(cyl(0.1, 0.1, 0.08, mat(C.maize, 0.3, 0.9)), group, [-3.5, -1.2, 4.4], [Math.PI / 2, 0, 0]);
  put(cyl(0.1, 0.1, 0.08, mat(C.maize, 0.3, 0.9)), group, [3.5, -1.2, 4.4], [Math.PI / 2, 0, 0]);
  // a cutting mat to frame the middle of the bench
  const cm = surface(1024, 512);
  cm.g.fillStyle = '#2d4a55'; cm.g.fillRect(0, 0, 1024, 512);
  cm.g.strokeStyle = 'rgba(214,232,226,.22)'; cm.g.lineWidth = 1.5;
  for (let i = 0; i <= 32; i++) { cm.g.globalAlpha = i % 4 ? 0.45 : 1; cm.g.strokeRect(24 + i * 30.5, 24, 0, 464); if (i <= 15) cm.g.strokeRect(24, 24 + i * 31, 976, 0); }
  cm.g.globalAlpha = 1; cm.g.lineWidth = 4; cm.g.strokeRect(24, 24, 976, 464);
  const matTop = put(rbox(7.4, 0.05, 3.3, 0.02, new THREE.MeshStandardMaterial({ color: 0x2d4a55, roughness: 0.85 })), group, [1.0, 0.025, 1.7], [0, 0.015, 0]);
  const matFace = put(new THREE.Mesh(new THREE.PlaneGeometry(7.3, 3.2), new THREE.MeshStandardMaterial({ map: cm.tex, roughness: 0.85 })), matTop, [0, 0.027, 0], [-Math.PI / 2, 0, 0]);
  matFace.receiveShadow = true;

  // window
  const win = put(new THREE.Group(), group, [8.6, 5.7, -3.95]);
  const glass = put(new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.6), new THREE.MeshBasicMaterial({ map: nightView(), toneMapped: false })), win, [0, 0, -0.02]);
  (glass.material as THREE.MeshBasicMaterial).color.setScalar(0.85);
  const frame = mat(0xd8c9ab, 0.7);
  for (const [w, h, x, y] of [[4.7, 0.24, 0, 1.9], [4.9, 0.28, 0, -1.95], [0.24, 3.8, -2.2, 0], [0.24, 3.8, 2.2, 0], [0.12, 3.6, 0, 0], [4.2, 0.12, 0, 0.1]] as const) put(rbox(w, h, 0.3, 0.04, frame), win, [x, y, 0.12]);
  put(rbox(5.2, 0.14, 0.7, 0.04, frame), win, [0, -2.08, 0.3]);
  const drift = mat(0xeaf2ff, 0.9);
  for (let i = 0; i < 7; i++) { const b = put(ball(0.32, drift), win, [-1.8 + i * 0.6, -1.86, 0.0]); b.scale.set(1.3, 0.35 + (i % 3) * 0.1, 0.4); b.castShadow = false; }
  const N = 130;
  const flakes = new Float32Array(N * 3), speed = new Float32Array(N);
  for (let i = 0; i < N; i++) { flakes.set([Math.random() * 4.1 - 2.05, Math.random() * 3.5 - 1.75, 0.02 + Math.random() * 0.06], i * 3); speed[i] = 0.18 + Math.random() * 0.35; }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(flakes, 3));
  put(new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.05, transparent: true, opacity: 0.9 })), win);

  // lamp: cast base, two arms, enamel shade
  const lamp = put(new THREE.Group(), group, [-7.5, 0, -1.9]);
  const enamel = mat(C.tomato, 0.32);
  const brass = mat(0xc9a24a, 0.3, 0.9);
  put(cyl(0.72, 0.8, 0.18, enamel), lamp, [0, 0.09, 0]);
  const arm = (from: THREE.Vector3, to: THREE.Vector3) => {
    const m = cyl(0.055, 0.055, from.distanceTo(to), brass, 12);
    m.position.copy(from).lerp(to, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    lamp.add(m);
  };
  const j0 = new THREE.Vector3(0, 0.15, 0), j1 = new THREE.Vector3(-0.8, 2.5, 0), j2 = new THREE.Vector3(1.05, 4.0, 0.75);
  arm(j0, j1); arm(j1, j2);
  put(ball(0.13, brass), lamp, [j1.x, j1.y, j1.z]);
  const head = put(new THREE.Group(), lamp, [j2.x, j2.y, j2.z], [0.35, 0, 0.42]);
  const shade = lathe([[0.16, 0.42], [0.2, 0.4], [0.26, 0.2], [0.72, -0.34], [0.78, -0.42], [0.74, -0.42], [0.24, 0.16], [0.1, 0.3]], new THREE.MeshStandardMaterial({ color: C.tomato, roughness: 0.3, side: THREE.DoubleSide }));
  shade.castShadow = false;
  head.add(shade);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false });
  const bulb = put(new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16), bulbMat), head, [0, -0.14, 0]);
  const lampHit = put(new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), new THREE.MeshBasicMaterial({ visible: false })), head);

  // shelf of small honest things on the left
  const hook = put(new THREE.Group(), group, [5.9, 2.5, -3.6]);
  put(rbox(2.4, 0.14, 0.9, 0.03, deskMat), hook);
  [[0.24, 1.2, C.navy], [0.3, 1.0, C.tomato], [0.2, 1.3, C.sage], [0.26, 1.1, C.maize]].forEach(([w, h, c], i) => put(rbox(w, h, 0.7, 0.02, mat(c, 0.8)), hook, [-0.9 + i * 0.32, h / 2 + 0.07, 0]));

  const booksHit = put(new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.5, 0.9), new THREE.MeshBasicMaterial({ visible: false })), hook, [-0.45, 0.8, 0.05]);

  // mug
  const mug = put(new THREE.Group(), group, [-3.5, 0, 1.9], [0, -2.4, 0]);
  const glaze = mat(C.navy, 0.28);
  mug.add(lathe([[0, 0], [0.36, 0], [0.4, 0.05], [0.4, 0.86], [0.37, 0.88], [0.34, 0.86], [0.34, 0.1], [0, 0.1]], glaze));
  const handle = put(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 12, 28, Math.PI), glaze), mug, [0.4, 0.46, 0], [0, 0, -Math.PI / 2]);
  handle.castShadow = true;
  put(new THREE.Mesh(new THREE.CircleGeometry(0.35, 32), mat(0x2a1509, 0.15)), mug, [0, 0.74, 0], [-Math.PI / 2, 0, 0]);
  const band = put(new THREE.Mesh(new THREE.CylinderGeometry(0.405, 0.405, 0.14, 48, 1, true), mat(C.maize, 0.4)), mug, [0, 0.62, 0]);
  band.receiveShadow = true;

  // pencil + screwdriver
  const pencil = put(new THREE.Group(), group, [2.9, 0.1, 2.75], [0, 0.35, Math.PI / 2]);
  put(cyl(0.055, 0.055, 1.5, mat(C.maize, 0.5), 6), pencil);
  put(cyl(0.0, 0.055, 0.2, mat(0xe7c79a, 0.8), 6), pencil, [0, 0.85, 0]);
  put(cyl(0.057, 0.057, 0.12, mat(0xd98a8a, 0.8), 12), pencil, [0, -0.81, 0]);
  const driver = put(new THREE.Group(), group, [5.6, 0.14, 3.1], [0, -0.35, Math.PI / 2]);
  put(cyl(0.13, 0.1, 0.62, mat(C.tomato, 0.25), 8), driver);
  put(cyl(0.035, 0.035, 0.9, mat(C.steel, 0.3, 0.9), 10), driver, [0, 0.75, 0]);

  // pegboard, with the tools a bench ought to have
  const peg = put(new THREE.Group(), group, [-4.75, 6.05, -3.9]);
  const holes = surface(768, 416);
  holes.g.fillStyle = '#b98a58'; holes.g.fillRect(0, 0, 768, 416);
  holes.g.fillStyle = '#3a2433';
  for (let x = 24; x < 768; x += 36) for (let y = 28; y < 416; y += 36) { holes.g.beginPath(); holes.g.arc(x, y, 4.5, 0, 7); holes.g.fill(); }
  put(rbox(5.2, 2.85, 0.12, 0.05, mat(0xb98a58, 0.9)), peg);
  put(new THREE.Mesh(new THREE.PlaneGeometry(5.1, 2.76), new THREE.MeshStandardMaterial({ map: holes.tex, roughness: 0.9 })), peg, [0, 0, 0.065]).receiveShadow = true;
  const metal = mat(C.steel, 0.35, 0.85), black = mat(0x26232b, 0.85);
  // a mini hockey stick across the top
  const stick = put(new THREE.Group(), peg, [-0.1, 0.98, 0.2], [0, 0, 0.03]);
  put(rbox(3.9, 0.13, 0.09, 0.03, mat(0xd3a565, 0.6)), stick);
  put(rbox(0.7, 0.145, 0.1, 0.03, black), stick, [-1.7, 0, 0]);
  put(rbox(0.7, 0.26, 0.08, 0.04, black), stick, [2.13, 0.16, 0], [0, 0, 0.5]);
  // two screwdrivers, a spanner, a coil of cable and a roll of tape
  [C.maize, C.navy].forEach((c, i) => { const d = put(new THREE.Group(), peg, [-2.1 + i * 0.5, 0.1, 0.2]); put(cyl(0.12, 0.1, 0.5, mat(c, 0.3), 8), d, [0, 0.25, 0]); put(cyl(0.035, 0.035, 0.85, metal, 10), d, [0, -0.4, 0]); });
  const spanner = put(new THREE.Group(), peg, [-0.95, -0.2, 0.18], [0, 0, 0.08]);
  put(rbox(0.13, 1.1, 0.06, 0.03, metal), spanner);
  for (const y of [-0.62, 0.62]) put(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.06, 10, 24, y > 0 ? 4.7 : 6.3), metal), spanner, [0, y, 0], [0, 0, y > 0 ? 2.35 : 0]);
  for (let i = 0; i < 4; i++) put(new THREE.Mesh(new THREE.TorusGeometry(0.42 + (i % 2) * 0.05, 0.05, 10, 40), mat(i % 2 ? 0xb93620 : C.tomato, 0.6)), peg, [0.15 + i * 0.02, -0.3 - i * 0.02, 0.14 + i * 0.07]);
  put(new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.12, 14, 32), mat(C.sage, 0.7)), peg, [1.15, -0.05, 0.2]);
  put(tape('works on my bench', 0.2, '#2f5d8a'), peg, [1.45, -0.95, 0.1], [0, 0, -0.02]);

  // wall notes
  put(sticky(['summer 2027', 'internship:', 'yes please'], '#ffd95c', 0.95, 37), group, [9.4, 2.35, -3.97], [0, 0, -0.06]);

  // lights
  const hemi = new THREE.HemisphereLight(0x6b78c4, 0x3a2230, 0.5);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight(0x9db8ff, 1.0);
  moon.position.set(13, 9, 5);
  moon.target.position.set(2, 0, 0);
  scene.add(moon, moon.target);
  const key = new THREE.SpotLight(0xffc98a, 0, 40, 0.95, 0.85, 1.35);
  key.position.set(-5.4, 9.4, 5.2);
  key.target.position.set(1.4, 0.4, -1.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 7;
  key.shadow.camera.near = 3;
  key.shadow.camera.far = 26;
  scene.add(key, key.target);
  const pool = new THREE.PointLight(0xffb566, 0, 11, 1.5);
  pool.position.set(-6.1, 3.7, -0.85);
  scene.add(pool);

  let on = true, level = 1;
  return {
    group,
    lampHit, booksHit,
    toggleLamp: () => (on = !on),
    update(t, dt, mains) {
      level += ((on ? 1 : 0) - level) * clamp(dt * 14, 0, 1);
      const p = level * mains;
      key.intensity = 95 * p + 14 * mains;
      pool.intensity = 10 * p;
      bulbMat.color.setRGB(0.12 + 1.5 * p, 0.1 + 1.12 * p, 0.09 + 0.62 * p);
      hemi.intensity = 0.1 + 0.42 * mains;
      moon.intensity = 0.8 - 0.25 * mains;
      bulb.scale.setScalar(1);
      const a = snowGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < N; i++) {
        let y = a.getY(i) - speed[i] * dt;
        if (y < -1.75) y = 1.75;
        a.setY(i, y);
        a.setX(i, a.getX(i) + Math.sin(t * 0.7 + i) * 0.0016);
      }
      a.needsUpdate = true;
    },
  };
}
