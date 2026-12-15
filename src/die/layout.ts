// The PS-1 die. Every functional block is one project, placed by hand on a
// 24 × 24 grid so the biggest pieces of work get the biggest blocks.
//
// The same drawing feeds two things:
// - dieData(): three grayscale layers packed into RGB for the 3D shader
//   (R pattern brightness, G oxide thickness, B metal).
// - dieColor(): a flat, colored die shot for the page and the no-WebGL fallback.
//
// No three.js here, so the main bundle can use it.

export type Kind = "logic" | "sram" | "analog" | "array" | "control";

export type Block = {
  id: string; // a project id, or "memory" for education
  short: string; // label on the die
  x: number;
  y: number;
  w: number;
  h: number; // grid units, y down
  kind: Kind;
};

export const GRID = 24;
export const RING = 0.088; // pad ring width, as a fraction of the die edge
export const PADS = 16; // bond pads per side: 64 in all, one per package pin

export const BLOCKS: Block[] = [
  { id: "governance", short: "Clinical agent QA", x: 0, y: 0, w: 9, h: 10, kind: "logic" },
  { id: "mia", short: "MIA runtime", x: 9, y: 0, w: 9, h: 6, kind: "logic" },
  { id: "tds", short: "Design School ops", x: 18, y: 0, w: 6, h: 10, kind: "logic" },
  { id: "sheetcopilot", short: "SheetCopilot", x: 9, y: 6, w: 5, h: 6, kind: "control" },
  { id: "intellihire", short: "IntelliHire", x: 14, y: 6, w: 4, h: 4, kind: "logic" },
  { id: "donna", short: "Donna", x: 14, y: 10, w: 4, h: 4, kind: "analog" },
  { id: "adaptivetoken", short: "AdaptiveToken", x: 18, y: 10, w: 6, h: 5, kind: "control" },
  { id: "video-search", short: "Video search", x: 0, y: 10, w: 6, h: 7, kind: "array" },
  { id: "fog", short: "Fog-of-War", x: 6, y: 10, w: 3, h: 7, kind: "array" },
  { id: "swincxr", short: "SwinCXR", x: 9, y: 12, w: 5, h: 6, kind: "array" },
  { id: "clarity", short: "Clarity", x: 14, y: 14, w: 4, h: 4, kind: "logic" },
  { id: "skychain", short: "SkyChain", x: 18, y: 15, w: 6, h: 4, kind: "logic" },
  { id: "video2dataset", short: "video2dataset", x: 0, y: 17, w: 5, h: 7, kind: "array" },
  { id: "accesscheck", short: "AccessCheck", x: 5, y: 17, w: 4, h: 7, kind: "array" },
  { id: "solara", short: "Solara Dental", x: 9, y: 18, w: 6, h: 6, kind: "analog" },
  { id: "diarization", short: "Diarization", x: 15, y: 18, w: 3, h: 6, kind: "analog" },
  { id: "memory", short: "Memory: ASU, VIT", x: 18, y: 19, w: 6, h: 5, kind: "sram" },
];

export type Rect = { x0: number; y0: number; x1: number; y1: number }; // fractions of the die, y down

const CORE = 1 - 2 * RING;
const UNIT = CORE / GRID;

export function blockRect(b: Block): Rect {
  const g = UNIT * 0.2; // half a routing channel
  return {
    x0: RING + b.x * UNIT + g,
    y0: RING + b.y * UNIT + g,
    x1: RING + (b.x + b.w) * UNIT - g,
    y1: RING + (b.y + b.h) * UNIT - g,
  };
}

export const blockAt = (x: number, y: number) =>
  BLOCKS.findIndex((b) => {
    const r = blockRect(b);
    return x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;
  });

// Bond pads, in die fractions. Sides: 0 top, 1 right, 2 bottom, 3 left.
export type Pad = { x: number; y: number; side: 0 | 1 | 2 | 3; i: number };
export const PAD_SIZE = 0.03;
const PAD_IN = RING * 0.42;
const PAD_FROM = 0.12;

export function pads(): Pad[] {
  const out: Pad[] = [];
  for (const side of [0, 1, 2, 3] as const) {
    for (let i = 0; i < PADS; i++) {
      const a = PAD_FROM + ((i + 0.5) / PADS) * (1 - 2 * PAD_FROM);
      const p =
        side === 0
          ? { x: a, y: PAD_IN }
          : side === 1
            ? { x: 1 - PAD_IN, y: a }
            : side === 2
              ? { x: a, y: 1 - PAD_IN }
              : { x: PAD_IN, y: a };
      out.push({ ...p, side, i });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------

export function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

type Ctx = CanvasRenderingContext2D;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const g = (v: number) => {
  const c = Math.round(clamp01(v) * 255);
  return `rgb(${c},${c},${c})`;
};

function canvas(w: number, h = w) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function ctx2d(c: HTMLCanvasElement) {
  return c.getContext("2d", { willReadFrequently: true })!;
}

// The three layers are drawn together: l pattern brightness, t oxide thickness, m metal.
type Layers = { l: Ctx; t: Ctx; m: Ctx };
type Paint = { l?: number | CanvasPattern; t?: number; m?: number };

function rect(ly: Layers, x: number, y: number, w: number, h: number, p: Paint) {
  if (w <= 0 || h <= 0) return;
  if (p.l !== undefined) {
    ly.l.fillStyle = typeof p.l === "number" ? g(p.l) : p.l;
    ly.l.fillRect(x, y, w, h);
  }
  if (p.t !== undefined) {
    ly.t.fillStyle = g(p.t);
    ly.t.fillRect(x, y, w, h);
  }
  if (p.m !== undefined) {
    ly.m.fillStyle = g(p.m);
    ly.m.fillRect(x, y, w, h);
  }
}

function frame(ly: Layers, x: number, y: number, w: number, h: number, lw: number, p: Paint) {
  rect(ly, x, y, w, lw, p);
  rect(ly, x, y + h - lw, w, lw, p);
  rect(ly, x, y, lw, h, p);
  rect(ly, x + w - lw, y, lw, h, p);
}

function stroke(ly: Layers, path: (c: Ctx) => void, lw: number, p: Paint) {
  const each = (c: Ctx, v: number | undefined) => {
    if (v === undefined) return;
    c.save();
    c.strokeStyle = g(v);
    c.lineWidth = lw;
    c.lineJoin = "miter";
    c.beginPath();
    path(c);
    c.stroke();
    c.restore();
  };
  each(ly.l, typeof p.l === "number" ? p.l : undefined);
  each(ly.t, p.t);
  each(ly.m, p.m);
}

// Standard-cell rows: the fine, busy texture of digital logic.
function cellTile(rowH: number, r: () => number) {
  const W = 512;
  const rows = 24;
  const c = canvas(W, rowH * rows);
  const x = c.getContext("2d")!;
  for (let row = 0; row < rows; row++) {
    const y0 = row * rowH;
    x.fillStyle = g(row % 2 ? 0.24 : 0.29);
    x.fillRect(0, y0, W, rowH);
    let cx = 0;
    while (cx < W) {
      const w = Math.max(2, Math.round((0.6 + r() * 3.4) * rowH));
      const v = 0.3 + r() * 0.42;
      x.fillStyle = g(v);
      x.fillRect(cx + 1, y0 + 1, Math.min(w, W - cx) - 1, rowH - 2);
      if (r() < 0.55) {
        x.fillStyle = g(v + 0.22);
        x.fillRect(cx + 2, y0 + rowH * 0.38, Math.max(1, w * 0.35), Math.max(1, rowH * 0.24));
      }
      cx += w;
    }
    x.fillStyle = g(0.66);
    x.fillRect(0, y0, W, Math.max(1, Math.round(rowH * 0.12)));
  }
  return c;
}

// SRAM bit cells: a tight, regular grid.
function bitTile(cell: number) {
  const cw = Math.max(2, Math.round(cell));
  const ch = Math.max(3, Math.round(cell * 1.4));
  const n = 8;
  const c = canvas(cw * n, ch * n);
  const x = c.getContext("2d")!;
  x.fillStyle = g(0.2);
  x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      x.fillStyle = g((i + j) % 2 ? 0.56 : 0.46);
      x.fillRect(i * cw, j * ch, cw - 1, ch - 1);
      if (cw > 3) {
        x.fillStyle = g(0.85);
        x.fillRect(i * cw + (j % 2 ? cw - 2 : 0), j * ch, 1, 1);
      }
    }
  return c;
}

type Tiles = { cells: HTMLCanvasElement; bits: HTMLCanvasElement };

function pattern(ly: Layers, tile: HTMLCanvasElement, ox: number, oy: number) {
  const p = ly.l.createPattern(tile, "repeat")!;
  p.setTransform(new DOMMatrix().translate(ox, oy));
  return p;
}

function sramMacro(ly: Layers, tiles: Tiles, x: number, y: number, w: number, h: number, t: number, r: () => number) {
  rect(ly, x, y, w, h, { l: pattern(ly, tiles.bits, x, y), t, m: 0.1 });
  // Row decoder down the middle, sense amplifiers along the bottom.
  const dw = Math.max(2, w * 0.07);
  rect(ly, x + w / 2 - dw / 2, y, dw, h, { l: pattern(ly, tiles.cells, r() * 99, 0), t: t - 0.32, m: 0.2 });
  const sh = Math.max(2, h * 0.09);
  rect(ly, x, y + h - sh, w, sh, { l: pattern(ly, tiles.cells, 0, r() * 99), t: t - 0.3, m: 0.2 });
  frame(ly, x, y, w, h, Math.max(1, w * 0.012), { l: 0.72, m: 0.6 });
}

function mottle(ly: Layers, x: number, y: number, w: number, h: number, base: number, cell: number, r: () => number) {
  // Placement density varies across logic, and so does the colour of the oxide.
  for (let i = 0; i < w; i += cell)
    for (let j = 0; j < h; j += cell) rect(ly, x + i, y + j, Math.min(cell, w - i), Math.min(cell, h - j), { t: base + (r() - 0.5) * 0.06 });
}

function spiral(ly: Layers, cx: number, cy: number, radius: number, turns: number, lw: number) {
  const steps = Math.round(turns * 8);
  const path = (c: Ctx) => {
    for (let k = 0; k <= steps; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
      const rr = radius - (k / steps) * radius * 0.62;
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr;
      if (k === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
  };
  stroke(ly, path, lw, { l: 0.9, t: 0.06, m: 1 });
}

function drawBlock(ly: Layers, b: Block, S: number, tiles: Tiles, r: () => number) {
  const R = blockRect(b);
  const x = R.x0 * S;
  const y = R.y0 * S;
  const w = (R.x1 - R.x0) * S;
  const h = (R.y1 - R.y0) * S;
  const u = UNIT * S;
  const base = { logic: 0.24, sram: 0.7, analog: 0.42, array: 0.84, control: 0.13 }[b.kind] + (r() - 0.5) * 0.1;

  rect(ly, x, y, w, h, { l: 0.16, t: base, m: 0 });

  if (b.kind === "logic" || b.kind === "control") {
    rect(ly, x, y, w, h, { l: pattern(ly, tiles.cells, r() * 300, r() * 300) });
    mottle(ly, x, y, w, h, base, u * 0.8, r);
    if (b.w * b.h >= 36) {
      // Big logic blocks carry their own SRAM macros along one edge.
      const n = Math.max(2, Math.floor(w / (u * 2.3)));
      const mw = w / n - u * 0.25;
      const mh = Math.min(h * 0.3, u * 2.4);
      for (let k = 0; k < n; k++) sramMacro(ly, tiles, x + k * (mw + u * 0.25) + u * 0.12, y + u * 0.15, mw, mh, 0.7 + (r() - 0.5) * 0.06, r);
    }
    if (b.kind === "control") {
      // Wide buses run the length of a control block.
      const lines = Math.max(4, Math.round(h / (u * 0.55)));
      for (let k = 0; k < lines; k++) {
        const yy = y + ((k + 0.5) / lines) * h;
        rect(ly, x, yy, w, Math.max(1.5, u * 0.05), { l: 0.82, t: 0.07, m: 1 });
      }
      sramMacro(ly, tiles, x + w * 0.62, y + h * 0.58, w * 0.32, h * 0.34, 0.72, r);
    }
  } else if (b.kind === "sram") {
    const cols = 3;
    const rows = 2;
    const gap = u * 0.22;
    const bw = (w - gap * (cols + 1)) / cols;
    const bh = (h - gap * (rows + 1)) / rows;
    rect(ly, x, y, w, h, { l: pattern(ly, tiles.cells, 0, 0), t: 0.3 });
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) sramMacro(ly, tiles, x + gap + i * (bw + gap), y + gap + j * (bh + gap), bw, bh, 0.68 + (r() - 0.5) * 0.08, r);
  } else if (b.kind === "array") {
    // A grid of processing elements, each with a little memory of its own.
    const pe = u * 0.66;
    const cols = Math.max(2, Math.floor(w / pe));
    const rows = Math.max(2, Math.floor((h * 0.84) / pe));
    const pw = w / cols;
    const ph = (h * 0.84) / rows;
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const px = x + i * pw;
        const py = y + j * ph;
        const tt = base + ((i + j) % 2 ? 0.035 : -0.035);
        rect(ly, px, py, pw, ph, { l: pattern(ly, tiles.cells, r() * 200, r() * 200), t: tt });
        rect(ly, px + pw * 0.08, py + ph * 0.08, pw * 0.42, ph * 0.42, { l: pattern(ly, tiles.bits, px, py), t: tt - 0.14, m: 0.1 });
        frame(ly, px, py, pw, ph, Math.max(1, pw * 0.03), { l: 0.62, m: 0.45 });
      }
    sramMacro(ly, tiles, x, y + h * 0.86, w, h * 0.14, 0.66, r);
  } else {
    // Analog: guard rings, an inductor, capacitor banks and wide transistor fingers.
    rect(ly, x, y, w, h, { l: 0.2 });
    const small = Math.min(w, h);
    const ind = small * 0.36;
    const icx = x + (b.w >= b.h ? w * 0.3 : w * 0.5);
    const icy = y + (b.w >= b.h ? h * 0.5 : h * 0.3);
    rect(ly, icx - ind * 1.15, icy - ind * 1.15, ind * 2.3, ind * 2.3, { l: 0.12, t: 0.5, m: 0 });
    spiral(ly, icx, icy, ind, 3.5, Math.max(2, ind * 0.09));
    frame(ly, icx - ind * 1.15, icy - ind * 1.15, ind * 2.3, ind * 2.3, Math.max(1.5, u * 0.05), { l: 0.7, m: 0.8 });
    // Capacitor bank in the remaining space.
    const cx0 = b.w >= b.h ? x + w * 0.62 : x + w * 0.1;
    const cy0 = b.w >= b.h ? y + h * 0.1 : y + h * 0.64;
    const cw = b.w >= b.h ? w * 0.32 : w * 0.8;
    const ch = b.w >= b.h ? h * 0.42 : h * 0.16;
    const cs = u * 0.3;
    for (let i = 0; i + cs <= cw; i += cs * 1.18)
      for (let j = 0; j + cs <= ch; j += cs * 1.18) rect(ly, cx0 + i, cy0 + j, cs, cs, { l: 0.62, t: 0.6, m: 0.45 });
    // Transistor fingers.
    const fx0 = b.w >= b.h ? x + w * 0.62 : x + w * 0.1;
    const fy0 = b.w >= b.h ? y + h * 0.6 : y + h * 0.84;
    const fw = b.w >= b.h ? w * 0.32 : w * 0.8;
    const fh = b.w >= b.h ? h * 0.32 : h * 0.12;
    rect(ly, fx0, fy0, fw, fh, { l: 0.3, t: 0.28 });
    const fingers = Math.max(6, Math.round(fw / (u * 0.09)));
    for (let k = 0; k < fingers; k++) rect(ly, fx0 + (k / fingers) * fw, fy0, Math.max(1, (fw / fingers) * 0.45), fh, { l: 0.7, m: 0.3 });
  }

  // Keep-out ring around every block.
  frame(ly, x, y, w, h, Math.max(1, u * 0.035), { l: 0.58, m: 0.5 });
}

export function dieData(size: number): HTMLCanvasElement {
  const S = size;
  const L = canvas(S);
  const T = canvas(S);
  const M = canvas(S);
  const ly: Layers = { l: ctx2d(L), t: ctx2d(T), m: ctx2d(M) };
  const r = rng(2650);
  const u = UNIT * S;
  const tiles: Tiles = { cells: cellTile(Math.max(3, Math.round(u * 0.12)), r), bits: bitTile(Math.max(2, u * 0.045)) };

  // Scribe line, then the die surface.
  rect(ly, 0, 0, S, S, { l: 0.24, t: 0.92, m: 0 });
  const e = S * 0.012;
  rect(ly, e, e, S - 2 * e, S - 2 * e, { l: 0.13, t: 0.5, m: 0 });
  frame(ly, e * 1.5, e * 1.5, S - 3 * e, S - 3 * e, Math.max(2, S * 0.004), { l: 0.74, t: 0.05, m: 1 });
  frame(ly, e * 2.4, e * 2.4, S - 4.8 * e, S - 4.8 * e, Math.max(1, S * 0.0018), { l: 0.6, t: 0.08, m: 0.9 });

  // Pads and their I/O cells.
  const ps = PAD_SIZE * S;
  for (const p of pads()) {
    const cx = p.x * S;
    const cy = p.y * S;
    const horizontal = p.side === 0 || p.side === 2;
    const along = ((1 - 2 * PAD_FROM) / PADS) * S * 0.82;
    const depth = RING * S * 0.34;
    const inward = p.side === 0 || p.side === 3 ? 1 : -1;
    const ioX = horizontal ? cx - along / 2 : cx + inward * ps * 0.7 + (inward < 0 ? -depth : 0);
    const ioY = horizontal ? cy + inward * ps * 0.7 + (inward < 0 ? -depth : 0) : cy - along / 2;
    rect(ly, ioX, ioY, horizontal ? along : depth, horizontal ? depth : along, { l: pattern(ly, tiles.cells, ioX, ioY), t: 0.3 });
    rect(ly, cx - ps / 2, cy - ps / 2, ps, ps, { l: 0.9, t: 0.0, m: 1 });
    frame(ly, cx - ps / 2, cy - ps / 2, ps, ps, Math.max(1, ps * 0.09), { l: 0.6, t: 0.1, m: 0.7 });
  }

  // Core: filler, then routing in the channels, then the blocks over it.
  const c0 = RING * S;
  const cs = CORE * S;
  rect(ly, c0, c0, cs, cs, { l: pattern(ly, tiles.cells, 0, 0), t: 0.36, m: 0 });
  for (let k = 0; k <= GRID; k++) {
    const p = c0 + k * u;
    for (const o of [-0.12, 0, 0.12]) {
      rect(ly, c0, p + o * u - 0.5, cs, Math.max(1, u * 0.025), { l: 0.55, t: 0.2, m: 0.7 });
      rect(ly, p + o * u - 0.5, c0, Math.max(1, u * 0.025), cs, { l: 0.55, t: 0.2, m: 0.7 });
    }
  }
  for (const b of BLOCKS) drawBlock(ly, b, S, tiles, r);

  // Top-metal power straps run over everything.
  ly.l.globalAlpha = 0.28;
  ly.t.globalAlpha = 0.32;
  ly.m.globalAlpha = 0.55;
  const strap = Math.max(1.5, u * 0.06);
  for (let k = 0; k <= GRID; k += 1.5) {
    const p = c0 + k * u;
    rect(ly, p - strap / 2, c0, strap, cs, { l: 0.95, t: 0.12, m: 1 });
    rect(ly, c0, p - strap / 2, cs, strap * 0.7, { l: 0.9, t: 0.14, m: 1 });
  }
  ly.l.globalAlpha = ly.t.globalAlpha = ly.m.globalAlpha = 1;

  // Die art in the corners, where there are no pads.
  const art = (text: string, x: number, y: number, px: number, weight = 700, align: CanvasTextAlign = "left") => {
    for (const [c, v] of [
      [ly.l, 0.88],
      [ly.t, 0.04],
      [ly.m, 1],
    ] as const) {
      c.fillStyle = g(v);
      c.font = `${weight} ${px}px Archivo, "Arial Narrow", sans-serif`;
      c.textAlign = align;
      c.textBaseline = "alphabetic";
      c.fillText(text, x, y);
    }
  };
  const corner = RING * S;
  art("PS-1", S - corner * 0.5, S - corner * 0.52, corner * 0.26, 800, "center");
  art("© 2026 P. SHETA", S - corner * 0.5, S - corner * 0.32, corner * 0.085, 600, "center");
  art("REV C", corner * 0.5, S - corner * 0.42, corner * 0.13, 700, "center");
  // A small mark in the top-left corner: the die drawn on itself.
  const mk = corner * 0.34;
  const mx = corner * 0.5 - mk / 2;
  const my = corner * 0.5 - mk / 2;
  frame(ly, mx, my, mk, mk, Math.max(1, mk * 0.08), { l: 0.88, t: 0.04, m: 1 });
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      if ((i + j) % 2 === 0) rect(ly, mx + mk * (0.2 + i * 0.22), my + mk * (0.2 + j * 0.22), mk * 0.16, mk * 0.16, { l: 0.88, t: 0.04, m: 1 });
  // Alignment crosses.
  for (const [ax, ay] of [
    [S - corner * 0.5, corner * 0.5],
    [corner * 0.5, S - corner * 0.72],
  ]) {
    rect(ly, ax - corner * 0.12, ay - 1, corner * 0.24, Math.max(2, corner * 0.02), { l: 0.85, m: 1, t: 0.05 });
    rect(ly, ax - 1, ay - corner * 0.12, Math.max(2, corner * 0.02), corner * 0.24, { l: 0.85, m: 1, t: 0.05 });
  }

  // Oxide thickness drifts across a real die; it's what makes the colours sweep.
  const drift = ly.t.createLinearGradient(0, 0, S, S * 0.8);
  drift.addColorStop(0, "rgba(255,255,255,0.09)");
  drift.addColorStop(0.5, "rgba(128,128,128,0)");
  drift.addColorStop(1, "rgba(0,0,0,0.1)");
  ly.t.fillStyle = drift;
  ly.t.fillRect(e, e, S - 2 * e, S - 2 * e);

  // Pack the layers into one RGB image.
  const a = ly.l.getImageData(0, 0, S, S).data;
  const b = ly.t.getImageData(0, 0, S, S).data;
  const c = ly.m.getImageData(0, 0, S, S).data;
  const out = ly.l.createImageData(S, S);
  const d = out.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = a[i];
    d[i + 1] = b[i];
    d[i + 2] = c[i];
    d[i + 3] = 255;
  }
  ly.l.putImageData(out, 0, 0);
  return L;
}

// Thin-film interference: light reflecting off the top and bottom of a clear
// oxide layer adds up or cancels by wavelength. Mirrors the shader.
const N_OX = 1.46;
export function filmColor(thicknessNm: number, cosT: number): [number, number, number] {
  const d = 2 * N_OX * thicknessNm * cosT;
  const k = Math.PI * 2 * d;
  return [0.5 + 0.5 * Math.cos(k / 650), 0.5 + 0.5 * Math.cos(k / 540), 0.5 + 0.5 * Math.cos(k / 445)];
}

export const thickness = (g255: number) => 150 + (370 * g255) / 255;

export function dieColor(size: number): HTMLCanvasElement {
  const c = dieData(size);
  const x = ctx2d(c);
  const img = x.getImageData(0, 0, size, size);
  const d = img.data;
  for (let py = 0; py < size; py++)
    for (let px = 0; px < size; px++) {
      const i = (py * size + px) * 4;
      const lum = d[i] / 255;
      const metal = d[i + 2] / 255;
      // A light from the upper left: incidence drifts a little across the die.
      const cosI = 0.86 + 0.14 * (1 - (px + py) / (2 * size));
      const cosT = Math.sqrt(1 - (1 - cosI * cosI) / (N_OX * N_OX));
      let [fr, fg, fb] = filmColor(thickness(d[i + 1]), cosT);
      const grey = (fr + fg + fb) / 3;
      fr = grey + (fr - grey) * 0.72;
      fg = grey + (fg - grey) * 0.72;
      fb = grey + (fb - grey) * 0.72;
      const mixK = 0.3 + 0.38 * lum;
      const bright = 0.22 + 0.72 * lum;
      let r = (0.035 + (fr - 0.035) * mixK) * bright;
      let gg = (0.04 + (fg - 0.04) * mixK) * bright;
      let bb = (0.055 + (fb - 0.055) * mixK) * bright;
      const mk = metal * 0.6;
      const mb = 0.45 + 0.4 * lum;
      r = r + ((0.7 * 0.7 + fr * 0.3) * mb - r) * mk;
      gg = gg + ((0.66 * 0.7 + fg * 0.3) * mb - gg) * mk;
      bb = bb + ((0.6 * 0.7 + fb * 0.3) * mb - bb) * mk;
      // Flat images get no lamp, so lift them to read like a lit die shot.
      d[i] = Math.round(clamp01(Math.pow(r * 1.55, 1 / 1.25)) * 255);
      d[i + 1] = Math.round(clamp01(Math.pow(gg * 1.55, 1 / 1.25)) * 255);
      d[i + 2] = Math.round(clamp01(Math.pow(bb * 1.55, 1 / 1.25)) * 255);
    }
  x.putImageData(img, 0, 0);
  return c;
}

let cached: string | null = null;
// A flat die shot for the page, made once.
export function dieImage() {
  if (!cached) cached = dieColor(640).toDataURL("image/jpeg", 0.9);
  return cached;
}
