import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Kind } from "./position";

type P = [number, number];

// Staunton-like silhouettes as (radius, height) profiles, one board square = 1 unit.
const base: P[] = [
  [0, 0], [0.36, 0], [0.37, 0.03], [0.36, 0.07], [0.32, 0.09], [0.31, 0.12], [0.27, 0.14],
];

function dome(cy: number, r: number, from = -60, steps = 10): P[] {
  const pts: P[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = THREE.MathUtils.degToRad(from + ((90 - from) * i) / steps);
    pts.push([Math.max(0.0001, Math.cos(a) * r), cy + Math.sin(a) * r]);
  }
  pts[pts.length - 1] = [0, cy + r];
  return pts;
}

function lathe(profile: P[], segments = 40) {
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
  );
  g.computeVertexNormals();
  return g;
}

function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

function merge(parts: THREE.BufferGeometry[]) {
  const ready = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  ready.forEach((g) => g.deleteAttribute("uv"));
  const m = mergeGeometries(ready, false)!;
  m.computeVertexNormals();
  return m;
}

function pawn() {
  return lathe([
    ...base,
    [0.2, 0.17], [0.14, 0.3], [0.115, 0.42], [0.18, 0.45], [0.18, 0.48], [0.11, 0.5],
    ...dome(0.6, 0.14, -50),
  ]);
}

function rook() {
  const body = lathe([
    ...base,
    [0.24, 0.18], [0.2, 0.3], [0.19, 0.5], [0.23, 0.55], [0.26, 0.57], [0.26, 0.74],
    [0.19, 0.74], [0.19, 0.66], [0.0001, 0.66],
  ]);
  const parts: THREE.BufferGeometry[] = [body];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const m = box(0.09, 0.08, 0.08, Math.cos(a) * 0.225, 0.78, Math.sin(a) * 0.225);
    m.rotateY(0);
    parts.push(m);
  }
  return merge(parts);
}

function bishop() {
  return lathe([
    ...base,
    [0.2, 0.18], [0.13, 0.36], [0.11, 0.5], [0.19, 0.54], [0.19, 0.57], [0.11, 0.6],
    [0.15, 0.66], [0.17, 0.72], [0.15, 0.8], [0.1, 0.87], [0.04, 0.9],
    ...dome(0.94, 0.045, -40, 6),
  ]);
}

function queen() {
  return lathe([
    ...base,
    [0.22, 0.18], [0.14, 0.4], [0.12, 0.62], [0.21, 0.66], [0.21, 0.69], [0.13, 0.72],
    [0.16, 0.8], [0.22, 0.92], [0.17, 0.94], [0.1, 0.96],
    ...dome(1.0, 0.06, -40, 6),
  ]);
}

function king() {
  const body = lathe([
    ...base,
    [0.23, 0.18], [0.15, 0.42], [0.13, 0.66], [0.22, 0.7], [0.22, 0.73], [0.14, 0.76],
    [0.17, 0.86], [0.21, 0.98], [0.0001, 1.0],
  ]);
  return merge([body, box(0.06, 0.24, 0.06, 0, 1.1, 0), box(0.18, 0.06, 0.06, 0, 1.13, 0)]);
}

function knight() {
  const foot = lathe([...base, [0.24, 0.2], [0.0001, 0.2]]);
  // Horse head profile in the (z, y) plane, muzzle pointing toward -z.
  const s = new THREE.Shape();
  s.moveTo(0.22, 0.18);
  s.lineTo(-0.2, 0.18);
  s.quadraticCurveTo(-0.12, 0.38, -0.2, 0.52);
  s.lineTo(-0.33, 0.6);
  s.quadraticCurveTo(-0.36, 0.7, -0.26, 0.74);
  s.lineTo(-0.06, 0.86);
  s.lineTo(-0.02, 0.95);
  s.lineTo(0.06, 0.86);
  s.quadraticCurveTo(0.26, 0.72, 0.22, 0.18);
  const head = new THREE.ExtrudeGeometry(s, {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 3,
    curveSegments: 10,
  });
  head.translate(0, 0, -0.1);
  // Left unrotated: the profile faces the viewer, muzzle toward -x.
  return merge([foot, head]);
}

const makers: Record<Kind, () => THREE.BufferGeometry> = {
  p: pawn, r: rook, n: knight, b: bishop, q: queen, k: king,
};

const cache = new Map<Kind, THREE.BufferGeometry>();
export function pieceGeometry(kind: Kind) {
  if (!cache.has(kind)) cache.set(kind, makers[kind]());
  return cache.get(kind)!;
}
