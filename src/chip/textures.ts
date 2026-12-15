// Canvas textures for the evaluation board and the package lid. Everything is
// drawn in world units (the package is 4 units across) and rasterized at load.

import { rng } from "../die/layout";

export const HALF = 6; // the textured board covers x, z in [-HALF, HALF]
export const LEADS = 16; // per side
export const PITCH = 0.2;
export const BODY = 4.0;
export const FOOT = { from: 2.18, to: 2.44 };

type Ctx = CanvasRenderingContext2D;
type Mat = { c: string; r: number; m: number; h: number };

const MASK: Mat = { c: "#0b0e0d", r: 0.52, m: 0, h: 0.12 };
const TRACE: Mat = { c: "#141c19", r: 0.34, m: 0, h: 0.5 };
const GOLD: Mat = { c: "#d9ac5a", r: 0.26, m: 1, h: 0.66 };
const SILK: Mat = { c: "#c9c8c1", r: 0.9, m: 0, h: 0.74 };
const BARE: Mat = { c: "#20271f", r: 0.7, m: 0, h: 0.05 };
const HOLE: Mat = { c: "#030303", r: 0.95, m: 0, h: 0 };

function canvas(n: number) {
  const c = document.createElement("canvas");
  c.width = c.height = n;
  return c;
}

const gray = (v: number) => {
  const c = Math.round(Math.max(0, Math.min(1, v)) * 255);
  return `rgb(${c},${c},${c})`;
};

type Board = { color: HTMLCanvasElement; props: HTMLCanvasElement; height: HTMLCanvasElement };

// Lead i on a side sits at this offset along the side.
export const along = (i: number) => (i - (LEADS - 1) / 2) * PITCH;

// Local side coordinates (a along, d outward) to world x, z.
// Sides: 0 far (-z), 1 right (+x), 2 near (+z), 3 left (-x).
export function sideToWorld(side: number, a: number, d: number): [number, number] {
  switch (side) {
    case 0:
      return [a, -d];
    case 1:
      return [d, a];
    case 2:
      return [a, d];
    default:
      return [-d, a];
  }
}

export function boardTextures(size: number): Board {
  const color = canvas(size);
  const props = canvas(size / 2);
  const height = canvas(size / 2);
  const ctxs = [color, props, height].map((c) => {
    const x = c.getContext("2d")!;
    const k = c.width / (HALF * 2);
    x.setTransform(k, 0, 0, k, HALF * k, HALF * k);
    return x;
  });
  const [cc, pc, hc] = ctxs;

  const style = (m: Mat) => {
    cc.fillStyle = cc.strokeStyle = m.c;
    pc.fillStyle = pc.strokeStyle = `rgb(0,${Math.round(m.r * 255)},${Math.round(m.m * 255)})`;
    hc.fillStyle = hc.strokeStyle = gray(m.h);
  };
  const fill = (m: Mat, path: (c: Ctx) => void) => {
    style(m);
    for (const c of ctxs) {
      c.beginPath();
      path(c);
      c.fill();
    }
  };
  const line = (m: Mat, w: number, pts: [number, number][]) => {
    style(m);
    for (const c of ctxs) {
      c.lineWidth = w;
      c.lineJoin = "round";
      c.lineCap = "round";
      c.beginPath();
      pts.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z)));
      c.stroke();
    }
  };
  const box = (m: Mat, x: number, z: number, w: number, h: number) => fill(m, (c) => c.rect(x - w / 2, z - h / 2, w, h));
  const circle = (m: Mat, x: number, z: number, r: number) => fill(m, (c) => c.arc(x, z, r, 0, Math.PI * 2));
  const via = (x: number, z: number, r = 0.055) => {
    circle(GOLD, x, z, r);
    circle(HOLE, x, z, r * 0.48);
  };
  const text = (s: string, x: number, z: number, px: number, weight = 700, align: CanvasTextAlign = "center", spacing = 0) => {
    style(SILK);
    for (const c of ctxs) {
      c.save();
      c.translate(x, z);
      c.scale(1 / 100, 1 / 100);
      c.font = `${weight} ${px * 100}px Archivo, "Arial Narrow", sans-serif`;
      c.textAlign = align;
      c.textBaseline = "middle";
      if ("letterSpacing" in c) (c as Ctx & { letterSpacing: string }).letterSpacing = `${spacing * 100}px`;
      c.fillText(s, 0, 0);
      c.restore();
    }
  };

  const r = rng(7);
  fill(MASK, (c) => c.rect(-HALF * 2, -HALF * 2, HALF * 4, HALF * 4));

  // Routing: every lead fans out at 45 degrees, then runs off the board or drops into a via.
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < LEADS; i++) {
      const a = along(i);
      const d1 = 2.72 + r() * 0.12;
      const a2 = a * 1.62;
      const d2 = d1 + Math.abs(a2 - a);
      const ends = i % 3 === 1;
      const d3 = ends ? d2 + 0.35 + r() * 1.3 : HALF + 1;
      const pts: [number, number][] = [
        [a, FOOT.to + 0.06],
        [a, d1],
        [a2, d2],
        [a2, d3],
      ].map(([aa, dd]) => sideToWorld(side, aa, dd));
      line(TRACE, ends ? 0.055 : 0.06, pts);
      if (ends) {
        const [vx, vz] = sideToWorld(side, a2, d3);
        via(vx, vz);
      }
    }
  }

  // A few wide power runs and a ground pour toward the board edge.
  for (const [sx, sz] of [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ]) {
    line(TRACE, 0.22, [
      [sx * 3.0, sz * 3.0],
      [sx * 4.2, sz * 4.2],
      [sx * 4.2, sz * 5.6],
    ]);
    for (let k = 0; k < 6; k++) via(sx * (4.45 + (k % 2) * 0.22), sz * (4.5 + Math.floor(k / 2) * 0.24), 0.06);
  }

  // Lead pads.
  for (let side = 0; side < 4; side++)
    for (let i = 0; i < LEADS; i++) {
      const a = along(i);
      const [x, z] = sideToWorld(side, a, (FOOT.from + FOOT.to) / 2 + 0.02);
      const horizontal = side === 0 || side === 2;
      box(GOLD, x, z, horizontal ? 0.115 : 0.42, horizontal ? 0.42 : 0.115);
    }

  // Decoupling capacitors in the corners.
  const caps: { x: number; z: number; rot: number; name: string }[] = [];
  let n = 1;
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    caps.push({ x: sx * 3.0, z: sz * 3.0, rot: (sx * sz * Math.PI) / 4, name: `C${n++}` });
    caps.push({ x: sx * 3.75, z: sz * 2.78, rot: Math.PI / 2, name: `C${n++}` });
    caps.push({ x: sx * 2.78, z: sz * 3.75, rot: 0, name: `C${n++}` });
  }
  for (const c of caps) {
    for (const s of [-1, 1]) {
      const px = c.x + Math.cos(c.rot) * s * 0.17;
      const pz = c.z + Math.sin(c.rot) * s * 0.17;
      fill(GOLD, (x) => {
        x.save();
        x.translate(px, pz);
        x.rotate(c.rot);
        x.rect(-0.07, -0.09, 0.14, 0.18);
        x.restore();
      });
    }
  }

  // Fiducials: bare copper dots in a clearing of the mask.
  for (const [fx, fz] of [
    [-5.3, -5.3],
    [5.3, 5.3],
    [5.3, -5.3],
  ]) {
    circle(BARE, fx, fz, 0.3);
    circle(GOLD, fx, fz, 0.13);
  }

  // Silkscreen.
  const o = 2.62;
  const chamfer = 0.3;
  line(SILK, 0.035, [
    [-o + chamfer, -o],
    [o, -o],
    [o, o],
    [-o, o],
    [-o, -o + chamfer],
    [-o + chamfer, -o],
  ]);
  circle(SILK, -o - 0.18, -o + 0.48, 0.07);
  text("U1", -o - 0.32, -o - 0.28, 0.24, 700, "center");
  for (const c of caps) {
    const away = Math.hypot(c.x, c.z);
    const nx = c.x / away;
    const nz = c.z / away;
    text(c.name, c.x + nx * 0.42, c.z + nz * 0.42, 0.14, 700);
  }
  text("PS-1 EVALUATION MODULE", 0, 4.62, 0.3, 800, "center", 0.04);
  text("REV C   TEMPE, ARIZONA   2026", 0, 5.04, 0.15, 600, "center", 0.05);
  text("AGENTS  VOICE  EVALUATION", 0, -4.72, 0.15, 600, "center", 0.06);
  text("J1", -5.25, 1.6, 0.18, 700);
  text("TP1", 5.2, -1.9, 0.14, 700);
  // A test point and a header footprint at the edges, for scale.
  circle(GOLD, 5.2, -1.55, 0.13);
  for (let k = 0; k < 5; k++) {
    const z = 0.4 + k * 0.28;
    circle(GOLD, -5.25, z, 0.1);
    circle(HOLE, -5.25, z, 0.05);
  }
  line(SILK, 0.025, [
    [-5.45, 0.2],
    [-5.05, 0.2],
    [-5.05, 1.6 - 0.18],
    [-5.45, 1.6 - 0.18],
    [-5.45, 0.2],
  ]);

  return { color, props, height };
}

export const capPlacements = () => {
  const out: { x: number; z: number; rot: number }[] = [];
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    out.push({ x: sx * 3.0, z: sz * 3.0, rot: (sx * sz * Math.PI) / 4 });
    out.push({ x: sx * 3.75, z: sz * 2.78, rot: Math.PI / 2 });
    out.push({ x: sx * 2.78, z: sz * 3.75, rot: 0 });
  }
  return out;
};

// The lid: gold-plated, brushed, and laser marked. The marking is frosted, so it
// is rougher and less metallic than the plating around it.
export function lidTextures(size: number) {
  const color = canvas(size);
  const props = canvas(size);
  const cc = color.getContext("2d")!;
  const pc = props.getContext("2d")!;
  const r = rng(11);

  cc.fillStyle = "#e6c88c";
  cc.fillRect(0, 0, size, size);
  pc.fillStyle = `rgb(0,${Math.round(0.22 * 255)},255)`;
  pc.fillRect(0, 0, size, size);
  // Brushing: fine streaks across the lid.
  for (let k = 0; k < 900; k++) {
    const y = r() * size;
    const h = (0.5 + r() * 1.1) * (size / 1024);
    const v = r();
    cc.fillStyle = v > 0.5 ? `rgba(255,240,205,${0.03 + r() * 0.05})` : `rgba(150,110,45,${0.03 + r() * 0.04})`;
    cc.fillRect(0, y, size, h);
    pc.fillStyle = `rgba(0,${Math.round((0.2 + r() * 0.1) * 255)},255,0.12)`;
    pc.fillRect(0, y, size, h);
  }

  const mark = (draw: (c: Ctx) => void) => {
    cc.save();
    pc.save();
    cc.fillStyle = cc.strokeStyle = "#b9ad97";
    pc.fillStyle = pc.strokeStyle = `rgb(0,${Math.round(0.74 * 255)},${Math.round(0.32 * 255)})`;
    draw(cc);
    draw(pc);
    cc.restore();
    pc.restore();
  };
  const s = size / 1024;
  const word = (t: string, x: number, y: number, px: number, weight: number, spacing: number, stretch: CanvasFontStretch = "normal") =>
    mark((c) => {
      c.font = `${weight} ${px * s}px Archivo, "Arial Narrow", sans-serif`;
      c.fontStretch = stretch;
      c.letterSpacing = `${spacing * s}px`;
      c.textBaseline = "alphabetic";
      c.fillText(t, x * s, y * s);
    });

  // Pin 1 dimple, top left.
  mark((c) => {
    c.beginPath();
    c.arc(118 * s, 118 * s, 30 * s, 0, Math.PI * 2);
    c.fill();
  });
  // The maker's mark, top right: the die drawn as a 3 × 3 grid.
  mark((c) => {
    const x = 800 * s;
    const y = 86 * s;
    const w = 124 * s;
    c.lineWidth = 10 * s;
    c.strokeRect(x, y, w, w);
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) c.fillRect(x + w * (0.18 + i * 0.24), y + w * (0.18 + j * 0.24), w * 0.16, w * 0.16);
  });
  word("PS-1", 96, 452, 268, 800, -4, "condensed");
  word("PARVA SHETA", 100, 596, 104, 700, 10, "semi-condensed");
  word("AI ENGINEER", 102, 690, 62, 600, 14, "semi-condensed");
  mark((c) => c.fillRect(102 * s, 746 * s, 820 * s, 5 * s));
  word("TEMPE AZ USA", 102, 852, 50, 600, 12, "semi-condensed");
  word("2650  C", 712, 852, 50, 600, 12, "semi-condensed");
  word("AGENTS  VOICE  EVALS", 102, 930, 40, 500, 12, "semi-condensed");

  return { color, props };
}

// Faint mottling for the purple ceramic.
export function ceramicTexture(size: number) {
  const c = canvas(size);
  const x = c.getContext("2d")!;
  const r = rng(3);
  x.fillStyle = "#6a5577";
  x.fillRect(0, 0, size, size);
  for (let k = 0; k < 2600; k++) {
    const v = r();
    x.fillStyle = v > 0.5 ? `rgba(150,128,160,${r() * 0.16})` : `rgba(40,26,48,${r() * 0.18})`;
    const rad = 0.5 + r() * 3.5;
    x.beginPath();
    x.arc(r() * size, r() * size, rad, 0, Math.PI * 2);
    x.fill();
  }
  return c;
}
