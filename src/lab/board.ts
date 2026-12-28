import * as THREE from 'three';
import { C, clamp, cyl, mat, put, rbox, surface, tape } from './kit.ts';

const COLS = 30, ROWS = 6, CW = 42, CH = 66;
const WHEEL = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:-./&!?,';

export interface Board {
  hit: THREE.Object3D;
  group: THREE.Group;
  set(lines: string[]): void;
  readonly busy: boolean;
  onFlap: (n: number) => void;
  update(t: number, dt: number, mains: number): void;
}

/** A split-flap departure board. Each cell steps through its wheel, like the real thing. */
export function buildBoard(scene: THREE.Object3D): Board {
  const group = put(new THREE.Group(), scene, [2.35, 5.55, -3.75]);
  const W = 6.9, H = (W - 0.4) * ((ROWS * (CH + 10) + 20) / (COLS * (CW + 4) + 20)) + 0.4;
  put(rbox(W + 0.3, H + 0.75, 0.42, 0.1, mat(0x2c2734, 0.5, 0.2)), group, [0, 0.16, 0]);
  put(tape('Termtrail  /  Departures', 0.24, '#1d4d63'), group, [-1.4, H / 2 + 0.27, 0.225]);
  for (const x of [-2.6, 2.6]) put(cyl(0.05, 0.05, 1.6, mat(C.steel, 0.3, 0.9), 12), group, [x, H / 2 + 1.2, 0]);
  const s = surface(COLS * (CW + 4) + 20, ROWS * (CH + 10) + 20);
  const m = new THREE.MeshStandardMaterial({ map: s.tex, roughness: 0.6, emissive: 0xffffff, emissiveMap: s.tex, emissiveIntensity: 0.25 });
  put(new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, H), m), group, [0, 0, 0.215]);
  const hit = put(new THREE.Mesh(new THREE.BoxGeometry(W, H + 0.6, 0.6), new THREE.MeshBasicMaterial({ visible: false })), group);

  const cur = new Uint8Array(COLS * ROWS), goal = new Uint8Array(COLS * ROWS);
  const phase = new Float32Array(COLS * ROWS), wait = new Float32Array(COLS * ROWS);
  const glyph = new Map<string, HTMLCanvasElement>();
  const tile = (ci: number, row: number) => {
    const key = `${ci}|${row === 0 ? 0 : 1}`;
    let c = glyph.get(key);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = CW; c.height = CH;
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 0, CH);
    grad.addColorStop(0, '#37313c'); grad.addColorStop(0.49, '#2c2730'); grad.addColorStop(0.5, '#242028'); grad.addColorStop(1, '#2d2832');
    g.fillStyle = grad;
    g.beginPath(); g.roundRect(0, 0, CW, CH, 5); g.fill();
    g.fillStyle = row === 0 ? '#ffc72e' : '#f7ecd4';
    g.font = '600 46px "Bricolage Grotesque Variable", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(WHEEL[ci], CW / 2, CH / 2 + 3);
    glyph.set(key, c);
    return c;
  };
  const paint = (i: number) => {
    const r = Math.floor(i / COLS), c = i % COLS;
    const x = 10 + c * (CW + 4), y = 10 + r * (CH + 10), half = CH / 2;
    const g = s.g, now = tile(cur[i], r);
    g.fillStyle = '#131016';
    g.fillRect(x - 2, y - 2, CW + 4, CH + 4);
    const p = phase[i];
    if (p <= 0) g.drawImage(now, x, y);
    else {
      const next = tile((cur[i] + 1) % WHEEL.length, r);
      g.drawImage(next, 0, 0, CW, half, x, y, CW, half);
      g.drawImage(now, 0, half, CW, half, x, y + half, CW, half);
      if (p < 0.5) { const h = half * (1 - p * 2); g.drawImage(now, 0, 0, CW, half, x, y + half - h, CW, h); }
      else { const h = half * (p * 2 - 1); g.drawImage(next, 0, half, CW, half, x, y + half, CW, h); }
    }
    g.fillStyle = 'rgba(0,0,0,.75)';
    g.fillRect(x, y + half - 1, CW, 2);
  };
  s.g.fillStyle = '#131016';
  s.g.fillRect(0, 0, s.canvas.width, s.canvas.height);
  let painted = false, busy = false;
  const api: Board = {
    hit, group, onFlap: () => {},
    get busy() { return busy; },
    set(lines) {
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          const ch = (lines[r] ?? '').toUpperCase()[c] ?? ' ';
          const i = r * COLS + c;
          goal[i] = Math.max(0, WHEEL.indexOf(ch));
          wait[i] = r * 0.05 + c * 0.012 + Math.random() * 0.08;
        }
      busy = true;
    },
    update(_t, dt, mains) {
      m.emissiveIntensity = 0.06 + 0.34 * mains;
      if (!painted) { for (let i = 0; i < cur.length; i++) paint(i); painted = true; s.tex.needsUpdate = true; }
      if (!busy || mains < 0.5) return;
      let n = 0, left = 0;
      for (let i = 0; i < cur.length; i++) {
        if (cur[i] === goal[i] && phase[i] === 0) continue;
        left++;
        if (wait[i] > 0) { wait[i] -= dt; continue; }
        phase[i] += dt * 26;
        while (phase[i] >= 1) {
          cur[i] = (cur[i] + 1) % WHEEL.length;
          phase[i] = cur[i] === goal[i] ? 0 : phase[i] - 1;
          n++;
        }
        paint(i);
      }
      if (n) api.onFlap(n);
      busy = left > 0;
      s.tex.needsUpdate = true;
    },
  };
  void clamp;
  return api;
}
