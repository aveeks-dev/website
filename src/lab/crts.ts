import * as THREE from 'three';
import { C, Rope, clamp, cyl, live, mat, put, rbox, surface, tape, type Surface } from './kit.ts';

export interface Term {
  group: THREE.Group;
  hit: THREE.Object3D;
  s: Surface;
  screen: THREE.MeshBasicMaterial;
  tube: THREE.Mesh;
  port: THREE.Vector3;
}
export interface Link { a: number; b: number; rope: Rope; hit: THREE.Mesh; cut: boolean }
export interface Crts {
  terms: Term[];
  links: Link[];
  setCut(i: number, cut: boolean): void;
  draw(i: number, text: string, opts: DrawOpts): void;
  packets(list: { link: number; t: number; dir: 1 | -1; color: number }[]): void;
  update(t: number, dt: number, mains: number): void;
}
export interface DrawOpts { caret?: number | null; authors?: string[]; status?: string; active?: boolean; title: string }

export const INK = ['#ffb84d', '#8fd8ff', '#ff9a8a'];

export function buildCrts(scene: THREE.Object3D): Crts {
  const spots: [number, number, number][] = [[-1.55, -1.75, 0.24], [1.0, -2.15, 0], [3.55, -1.75, -0.24]];
  const shells = [C.putty, 0xd9d2c5, C.putty];
  const terms: Term[] = spots.map(([x, z, ry], i) => {
    const g = put(new THREE.Group(), scene, [x, 0, z], [0, ry, 0]);
    const shell = mat(shells[i], 0.48), dark = mat(0x26212c, 0.7);
    put(cyl(0.52, 0.66, 0.16, shell), g, [0, 0.1, 0]);
    put(rbox(2.12, 1.72, 1.1, 0.16, shell), g, [0, 1.05, 0.1]);
    put(rbox(1.62, 1.34, 0.9, 0.2, shell), g, [0, 1.05, -0.6]);
    put(rbox(1.8, 1.32, 0.12, 0.12, dark), g, [0, 1.12, 0.62]);
    const s = surface(640, 448);
    const screen = new THREE.MeshBasicMaterial({ map: s.tex, toneMapped: false });
    const geo = new THREE.PlaneGeometry(1.62, 1.14, 18, 14);
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const u = pos.getX(k) / 0.81, v = pos.getY(k) / 0.57;
      pos.setZ(k, 0.075 * (1 - 0.5 * u * u - 0.5 * v * v));
    }
    geo.computeVertexNormals();
    const tube = live(put(new THREE.Mesh(geo, screen), g, [0, 1.12, 0.685]));
    // glass reflection
    const gl = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.045, roughness: 0.12 });
    put(new THREE.Mesh(geo, gl), g, [0, 1.12, 0.695]);
    put(tape(['Left', 'Middle', 'Right'][i], 0.15, ['#b06a10', '#2a5f86', '#b03a2a'][i]), g, [-0.6, 0.31, 0.665]);
    put(cyl(0.05, 0.05, 0.05, mat(C.tomato, 0.4)), g, [0.8, 0.31, 0.67], [Math.PI / 2, 0, 0]);
    // keyboard
    const kb = put(new THREE.Group(), g, [0, 0, 1.45], [0.07, 0, 0]);
    put(rbox(1.75, 0.13, 0.62, 0.05, shell), kb, [0, 0.12, 0]);
    const key = mat(0xf5ecd9, 0.6), alt = mat(C.puttyDark, 0.6);
    const keys = new THREE.InstancedMesh(new THREE.BoxGeometry(0.105, 0.06, 0.105), key, 48);
    const m4 = new THREE.Matrix4();
    let n = 0;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++) keys.setMatrixAt(n++, m4.makeTranslation(-0.74 + c * 0.131 + r * 0.015, 0.21, -0.2 + r * 0.128));
    keys.castShadow = true;
    kb.add(keys);
    put(rbox(0.8, 0.05, 0.1, 0.02, alt), kb, [0, 0.21, 0.275]);
    const hit = put(new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.9, 1.6), new THREE.MeshBasicMaterial({ visible: false })), g, [0, 1.0, 0.1]);
    g.updateMatrixWorld();
    return { group: g, hit, s, screen, tube, port: new THREE.Vector3() };
  });

  const linkMat = [mat(0x2b2431, 0.5), mat(0x2b2431, 0.5), mat(0x2b2431, 0.5)];
  // sockets sit on the desk just in front of each terminal
  const socket = (i: number, side: number) => terms[i].group.localToWorld(new THREE.Vector3(side * 1.02, 0.42, 0.45));
  const pairs: [number, number, THREE.Vector3, THREE.Vector3, number][] = [
    [0, 1, socket(0, 1), socket(1, -1), 1.15],
    [1, 2, socket(1, 1), socket(2, -1), 1.15],
    [0, 2, socket(0, 0.55), socket(2, -0.55), 4.7],
  ];
  const sock = mat(0xc9a24a, 0.3, 0.8);
  const links: Link[] = pairs.map(([a, b, pa, pb, len], i) => {
    const l = Math.max(len, pa.distanceTo(pb) * 1.16);
    const rope = new Rope(pa, pb, l, 0.045, linkMat[i], i === 2 ? 26 : 14, 0.06);
    scene.add(live(rope.mesh));
    for (const p of [pa, pb]) put(cyl(0.07, 0.07, 0.12, sock, 14), scene, [p.x, p.y, p.z], [Math.PI / 2, 0, 0]);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(i === 2 ? 0.42 : 0.3, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    scene.add(hit);
    return { a, b, rope, hit, cut: false };
  });

  const pulses = Array.from({ length: 24 }, () => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    m.visible = false;
    scene.add(live(m));
    return m;
  });

  return {
    terms, links,
    setCut(i, cut) {
      const l = links[i];
      if (l.cut === cut) return;
      l.cut = cut;
      l.rope.b = cut ? null : pairs[i][3].clone();
      l.rope.wake();
    },
    draw(i, text, { caret = null, authors, status = '', active = false, title }) {
      const { g, tex } = terms[i].s;
      const ink = INK[i];
      g.fillStyle = '#150f17';
      g.fillRect(0, 0, 640, 448);
      const glow = g.createRadialGradient(320, 220, 40, 320, 220, 420);
      glow.addColorStop(0, active ? 'rgba(255,190,110,.17)' : 'rgba(255,190,110,.07)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = glow;
      g.fillRect(0, 0, 640, 448);
      g.font = '600 24px "Martian Mono Variable", monospace';
      g.fillStyle = ink;
      g.fillText(title, 50, 66);
      g.textAlign = 'right';
      g.globalAlpha = 0.75;
      g.fillText(status, 590, 66);
      g.globalAlpha = 1;
      g.textAlign = 'left';
      g.fillRect(50, 82, 540, 3);
      // wrap by character cell so carets are exact
      const CW = 32, LH = 62, COLS = 17;
      g.font = '500 48px "Martian Mono Variable", monospace';
      let row = 0, col = 0;
      const cell = (ch: string, k: number) => {
        if (k === caret && active) { g.fillStyle = '#fff4dc'; g.fillRect(48 + col * CW, 109 + row * LH, 5, 52); }
        if (!ch) return;
        const who = authors?.[k];
        g.fillStyle = who ? INK['LMR'.indexOf(who[0])] ?? '#f4e4c8' : '#f4e4c8';
        g.save(); g.scale(0.8, 1);
        g.fillText(ch, (50 + col * CW) / 0.8, 150 + row * LH);
        g.restore();
      };
      const chars = [...text];
      let wordEnd = 0;
      for (let k = 0; k < chars.length; k++) {
        if (chars[k] !== ' ' && (k === 0 || chars[k - 1] === ' ')) {
          wordEnd = k;
          while (wordEnd < chars.length && chars[wordEnd] !== ' ') wordEnd++;
          if (col + (wordEnd - k) > COLS && col > 0 && wordEnd - k <= COLS) { col = 0; row++; }
        }
        if (col >= COLS && chars[k] === ' ') { cell(' ', k); continue; } // a space at the edge stays there
        if (col >= COLS) { col = 0; row++; }
        if (row > 4) break;
        cell(chars[k], k);
        col++;
      }
      if (row <= 4) cell('', chars.length);
      g.fillStyle = 'rgba(0,0,0,.2)';
      for (let y = 0; y < 448; y += 4) g.fillRect(0, y, 640, 1.5);
      tex.needsUpdate = true;
    },
    packets(list) {
      pulses.forEach((m, i) => {
        const p = list[i];
        m.visible = !!p;
        if (!p) return;
        links[p.link].rope.at(p.dir > 0 ? p.t : 1 - p.t, m.position);
        (m.material as THREE.MeshBasicMaterial).color.setHex(p.color).multiplyScalar(1.6);
      });
    },
    update(t, dt, mains) {
      // a tube losing power collapses to a line, then a dot
      terms.forEach((m) => { m.tube.visible = mains > 0.015; m.tube.scale.set(clamp(mains * 4, 0.02, 1), clamp((mains - 0.1) * 1.3, 0.012, 1), 1); });
      terms.forEach((m, i) => m.screen.color.setScalar(clamp(mains * 1.15 - i * 0.04, 0, 1.15) * (0.96 + Math.sin(t * 43 + i * 2) * 0.015)));
      links.forEach((l) => {
        l.rope.update(dt);
        l.rope.at(l.cut ? 0.8 : 0.5, l.hit.position);
      });
    },
  };
}
