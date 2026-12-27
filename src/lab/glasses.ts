import * as THREE from 'three';
import { C, cyl, mat, put, rbox, tape } from './kit.ts';

export interface Glasses { group: THREE.Group; hit: THREE.Object3D; lens: THREE.Vector3; update(t: number, mains: number): void }

export function buildGlasses(scene: THREE.Object3D): Glasses {
  // a notebook to rest on
  const book = put(new THREE.Group(), scene, [0.75, 0.05, 1.75], [0, 0.16, 0]);
  put(rbox(2.5, 0.2, 1.75, 0.05, mat(0xf3ead6, 0.9)), book, [0.02, 0.12, 0]);
  put(rbox(2.6, 0.05, 1.85, 0.02, mat(C.navy, 0.7)), book, [0, 0.025, 0]);
  put(rbox(2.6, 0.05, 1.85, 0.02, mat(C.navy, 0.7)), book, [0, 0.235, 0]);
  put(tape('Noted', 0.2, '#b8860b'), book, [-0.75, 0.268, 0.68], [-Math.PI / 2, 0, 0]);
  const group = put(new THREE.Group(), book, [0.1, 0.62, -0.1], [-0.1, 0, 0]);
  const frame = new THREE.MeshStandardMaterial({ color: 0x1c1920, roughness: 0.22 });
  const lensShape = (w: number, h: number, r: number) => {
    const s = new THREE.Shape();
    s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r);
    s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h);
    s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
    return s;
  };
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.24, roughness: 0.05, metalness: 0, clearcoat: 1 });
  for (const x of [-0.56, 0.56]) {
    const outer = lensShape(0.5, 0.36, 0.2);
    outer.holes.push(lensShape(0.41, 0.27, 0.16));
    const rim = put(new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth: 0.09, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 4, curveSegments: 12 }), frame), group, [x, 0, 0]);
    rim.castShadow = true;
    put(new THREE.Mesh(new THREE.ShapeGeometry(lensShape(0.42, 0.28, 0.16)), glass), group, [x, 0, 0.05]);
  }
  put(rbox(0.2, 0.08, 0.1, 0.03, frame), group, [0, 0.1, 0.05]);
  for (const x of [-1.07, 1.07]) {
    put(rbox(0.12, 0.16, 0.3, 0.04, frame), group, [x, 0.17, -0.06]);
    put(rbox(0.07, 0.12, 1.25, 0.03, frame), group, [x, 0.12, -0.75], [-0.13, 0, 0]);
  }
  put(cyl(0.05, 0.05, 0.03, mat(0x0a0a0d, 0.1)), group, [-0.98, 0.25, 0.125], [Math.PI / 2, 0, 0]);
  const led = new THREE.MeshBasicMaterial({ color: 0xff4a2a, toneMapped: false });
  put(new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), led), group, [0.98, 0.25, 0.13]);
  const hit = put(new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.2, 2.1), new THREE.MeshBasicMaterial({ visible: false })), book, [0, 0.55, 0]);
  book.updateMatrixWorld(true);
  const lens = group.localToWorld(new THREE.Vector3(0.56, 0, 0.05));
  return { group, hit, lens, update(t, mains) { led.color.setRGB(0.25 + (Math.sin(t * 3) > 0 ? 1.4 : 0), 0.08, 0.05); void mains; } };
}
