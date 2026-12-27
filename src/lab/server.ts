import * as THREE from 'three';
import { C, Rope, clamp, cyl, ease, live, mat, put, rbox, sticky, surface, tape } from './kit.ts';

export type Slot = 'empty' | 'full' | 'writing' | 'torn' | 'back';

export interface Server {
  group: THREE.Group;
  hit: THREE.Object3D;
  plugHit: THREE.Object3D;
  plugWorld: THREE.Vector3;
  readonly plugged: boolean;
  setPlugged(on: boolean): void;
  setScreen(lines: string[], opts?: { big?: string; color?: string }): void;
  setSlots(s: Slot[]): void;
  nudge: number;
  update(t: number, dt: number, mains: number): void;
}

export function buildServer(scene: THREE.Object3D): Server {
  const group = put(new THREE.Group(), scene, [-4.6, 0, -1.55], [0, 0.3, 0]);
  const body = mat(C.putty, 0.5), dark = mat(0x2a2530, 0.75), trim = mat(C.puttyDark, 0.55);
  put(rbox(2.7, 3.5, 2.5, 0.14, body), group, [0, 1.87, 0]);
  for (const x of [-1, 1]) for (const z of [-0.9, 0.9]) put(cyl(0.14, 0.12, 0.14, dark), group, [x, 0.07, z]);
  // recessed face
  put(rbox(2.36, 3.14, 0.1, 0.06, trim), group, [0, 1.87, 1.24]);
  put(rbox(2.12, 1.2, 0.12, 0.07, dark), group, [0, 2.72, 1.27]);

  const s = surface(640, 352);
  const screenMat = new THREE.MeshBasicMaterial({ map: s.tex, toneMapped: false });
  put(new THREE.Mesh(new THREE.PlaneGeometry(1.94, 1.05), screenMat), group, [0, 2.72, 1.337]);

  // log drawers: one per write-ahead-log frame
  const COLS = 8, ROWS = 3;
  const leds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.05, 0.03), new THREE.MeshBasicMaterial({ toneMapped: false }), COLS * ROWS);
  group.add(leds);
  const at = new THREE.Matrix4(), ledColor = new THREE.Color();
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const x = -0.9 + c * 0.257, y = 1.78 - r * 0.34;
      put(rbox(0.225, 0.29, 0.1, 0.025, mat(0x3a3440, 0.6)), group, [x, y, 1.3]);
      put(rbox(0.15, 0.03, 0.04, 0.01, mat(C.steel, 0.35, 0.8)), group, [x, y - 0.075, 1.36]);
      leds.setMatrixAt(r * COLS + c, at.makeTranslation(x, y + 0.06, 1.355));
    }
  for (let i = 0; i < 7; i++) put(rbox(1.5, 0.045, 0.05, 0.015, dark), group, [-0.3, 0.66 - i * 0.07, 1.29]);
  put(cyl(0.11, 0.11, 0.08, mat(C.tomato, 0.3)), group, [0.85, 0.48, 1.31], [Math.PI / 2, 0, 0]);
  // top: a handle and vents, plus its name
  for (let i = 0; i < 9; i++) put(rbox(0.07, 0.02, 1.5, 0.01, dark), group, [-0.6 + i * 0.15, 3.625, 0]);
  put(tape('Burrow', 0.23), group, [-0.55, 3.28, 1.3], [0, 0, 0.015]);

  // wall outlet + plug
  const outlet = put(new THREE.Group(), scene, [-2.62, 2.0, -3.97]);
  put(rbox(0.95, 0.95, 0.09, 0.06, mat(0xf4ecd8, 0.4)), outlet);
  put(cyl(0.34, 0.34, 0.04, mat(0xd9ceb4, 0.5)), outlet, [0, 0, 0.05], [Math.PI / 2, 0, 0]);
  const hole = mat(0x120e12, 1);
  put(cyl(0.045, 0.045, 0.03, hole, 12), outlet, [-0.12, 0, 0.075], [Math.PI / 2, 0, 0]);
  put(cyl(0.045, 0.045, 0.03, hole, 12), outlet, [0.12, 0, 0.075], [Math.PI / 2, 0, 0]);
  put(tape('Do not unplug', 0.21, '#1f1a24'), scene, [-2.62, 2.78, -3.98], [0, 0, -0.03]);

  const red = new THREE.MeshStandardMaterial({ color: C.tomato, roughness: 0.32, emissive: C.tomato, emissiveIntensity: 0 });
  const plug = live(new THREE.Group());
  scene.add(plug);
  put(cyl(0.3, 0.33, 0.24, red), plug, [0, 0, 0.17], [Math.PI / 2, 0, 0]);
  put(cyl(0.17, 0.27, 0.4, red), plug, [0, 0, 0.47], [Math.PI / 2, 0, 0]);
  put(cyl(0.09, 0.12, 0.26, mat(0x7c1f12, 0.6)), plug, [0, 0, 0.78], [Math.PI / 2, 0, 0]);
  const prong = mat(0xe6d9a8, 0.2, 1);
  put(cyl(0.035, 0.035, 0.3, prong, 10), plug, [-0.12, 0, -0.06], [Math.PI / 2, 0, 0]);
  put(cyl(0.035, 0.035, 0.3, prong, 10), plug, [0.12, 0, -0.06], [Math.PI / 2, 0, 0]);
  const plugHit = put(new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), new THREE.MeshBasicMaterial({ visible: false })), plug, [0, 0, 0.35]);

  const home = new THREE.Vector3(-2.62, 2.0, -3.9);
  const tail = new THREE.Vector3(0, 0, 0.88);
  const rope = new Rope(new THREE.Vector3(-4.0, 0.5, -2.95), home.clone().add(tail), 4.4, 0.062, mat(0x7c1f12, 0.55), 26, 0.07);
  scene.add(live(rope.mesh));
  const hit = put(new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.8, 2.7), new THREE.MeshBasicMaterial({ visible: false })), group, [0, 1.9, 0]);

  let plugged = true;
  let anim = 1; // time since last change, 0..1
  const from = new THREE.Vector3(), fromQ = new THREE.Quaternion();
  const homeQ = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1), dir = new THREE.Vector3();
  plug.position.copy(home);
  let slots: Slot[] = Array(COLS * ROWS).fill('empty');

  const api: Server = {
    group, hit, plugHit, plugWorld: plug.position, nudge: 0,
    get plugged() { return plugged; },
    setPlugged(on) {
      if (on === plugged) return;
      plugged = on;
      anim = 0;
      from.copy(plug.position);
      fromQ.copy(plug.quaternion);
      rope.wake();
      if (!on) {
        // yank: throw the free end toward the viewer
        rope.b = null;
        const e = rope.end;
        for (let i = rope.p.length - 6; i < rope.p.length; i++) (rope as any).prev[i].copy(rope.p[i]).add(new THREE.Vector3(-0.02, -0.05, -0.15));
        void e;
      }
    },
    setScreen(lines, { big, color = '#ffb347' } = {}) {
      const { g } = s;
      g.fillStyle = '#1a0f0a';
      g.fillRect(0, 0, 640, 352);
      const glow = g.createRadialGradient(320, 170, 20, 320, 170, 380);
      glow.addColorStop(0, 'rgba(255,150,50,.16)');
      glow.addColorStop(1, 'rgba(255,150,50,0)');
      g.fillStyle = glow;
      g.fillRect(0, 0, 640, 352);
      g.fillStyle = color;
      let y = 58;
      if (big) {
        g.font = '800 58px "Martian Mono Variable", monospace';
        g.fillText(big, 30, 86);
        y = 146;
      }
      g.font = '500 27px "Martian Mono Variable", monospace';
      lines.forEach((l, i) => g.fillText(l.slice(0, 35), 30, y + i * 44));
      g.fillStyle = 'rgba(0,0,0,.2)';
      for (let i = 0; i < 352; i += 4) g.fillRect(0, i, 640, 1.5);
      s.tex.needsUpdate = true;
    },
    setSlots(next) { slots = Array.from({ length: COLS * ROWS }, (_, i) => next[i] ?? 'empty'); },
    update(t, dt, mains) {
      anim = Math.min(1, anim + dt / 0.55);
      if (plugged) {
        const k = ease(anim);
        plug.position.lerpVectors(from.lengthSq() ? from : home, home, anim < 1 ? k : 1);
        plug.position.z += anim < 1 ? Math.sin(Math.PI * k) * 0.9 : 0;
        plug.quaternion.slerpQuaternions(fromQ, homeQ, k);
        plug.position.z += Math.max(0, Math.sin(t * 9)) * 0.05 * api.nudge;
        rope.b = plug.position.clone().add(tail.clone().applyQuaternion(plug.quaternion));
        if (anim < 1 || api.nudge) rope.wake();
      } else {
        dir.subVectors(rope.beforeEnd, rope.end).normalize();
        plug.quaternion.setFromUnitVectors(zAxis, dir);
        plug.position.copy(rope.end).addScaledVector(dir, -0.88);
        if (plug.position.y < 0.3) plug.position.y = 0.3;
      }
      rope.update(dt);
      red.emissiveIntensity = (0.25 + 0.35 * Math.sin(t * 9) ** 2) * api.nudge;
      const flick = mains > 0.02 ? 0.93 + Math.sin(t * 50) * 0.02 : 0;
      screenMat.color.setScalar(clamp(mains, 0, 1) * flick * 1.15);
      slots.forEach((st, i) => {
        const blink = st === 'writing' ? 0.4 + 0.6 * Math.sin(t * 14 + i) ** 2 : 1;
        const col = st === 'empty' ? 0x18131a : st === 'torn' ? 0xff2a12 : st === 'back' ? 0x9fe0ff : 0xffa726;
        leds.setColorAt(i, ledColor.setHex(col).multiplyScalar(st === 'empty' ? 1 : mains * blink * (st === 'full' ? 0.9 : 1.6)));
      });
      leds.instanceColor!.needsUpdate = true;
    },
  };
  api.setScreen(['starting up']);
  void sticky;
  return api;
}
