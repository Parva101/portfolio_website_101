// Poster art, one motif per film. Each motif returns SVG markup for a
// 270 x 260 art box, so the same art can sit on a poster and be drawn into the
// theater screen's canvas. No text inside: SVG drawn as an image can't use the
// page's web fonts.

import type { Palette } from "./films";

export const ART_W = 270;
export const ART_H = 260;

function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n: number) => n.toFixed(1);

type Motif = (p: Palette, uid: string) => string;

const patients: Motif = (p) => {
  let s = "";
  const cols = 9;
  const rows = 7;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = 27 + c * 27;
      const y = 30 + r * 31;
      const real = r === 4 && c === 5;
      const fill = real ? p.b : p.a;
      const op = real ? 1 : 0.88 - r * 0.07;
      s += `<g fill="${fill}" opacity="${op.toFixed(2)}"><circle cx="${x}" cy="${y}" r="6.2"/><path d="M${x - 10} ${y + 19} Q${x - 10} ${y + 8} ${x} ${y + 8} Q${x + 10} ${y + 8} ${x + 10} ${y + 19} Z"/></g>`;
    }
  }
  return s;
};

const waves: Motif = (p) => {
  let s = `<g fill="none">`;
  for (let i = 1; i < 13; i++) {
    const r = i * 21;
    s += `<circle cx="20" cy="150" r="${r}" stroke="${p.a}" stroke-width="5"/>`;
    s += `<circle cx="250" cy="110" r="${r}" stroke="${p.b}" stroke-width="2.2" opacity="0.9"/>`;
  }
  s += `</g><circle cx="20" cy="150" r="13" fill="${p.a}"/><circle cx="250" cy="110" r="9" fill="${p.b}"/>`;
  return s;
};

const calendar: Motif = (p) => {
  let s = "";
  const cell = (c: number, r: number) => [33 + c * 51, 28 + r * 46];
  const filled = new Set(["0,0", "2,1", "4,1", "1,3", "3,4"]);
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const [x, y] = cell(c, r);
      const on = filled.has(`${c},${r}`);
      s += `<rect x="${x - 20}" y="${y - 17}" width="40" height="34" rx="5" fill="${on ? p.a : "none"}" stroke="${p.a}" stroke-width="2.4"/>`;
    }
  }
  const path = [
    [0, 0],
    [2, 0],
    [2, 1],
    [4, 1],
    [4, 3],
    [1, 3],
    [1, 4],
    [3, 4],
  ].map(([c, r]) => cell(c, r));
  s += `<polyline points="${path.map(([x, y]) => `${x},${y}`).join(" ")}" fill="none" stroke="${p.b}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`;
  path.forEach(([x, y]) => (s += `<circle cx="${x}" cy="${y}" r="5.5" fill="${p.b}"/>`));
  const [ex, ey] = path[path.length - 1];
  s += `<path d="M${ex + 4} ${ey - 9} L${ex + 15} ${ey} L${ex + 4} ${ey + 9}" fill="none" stroke="${p.b}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
  return s;
};

const sun: Motif = (p, uid) => {
  const id = `sun-${uid}`;
  let s = `<defs><clipPath id="${id}"><circle cx="135" cy="200" r="112"/></clipPath></defs>`;
  s += `<g clip-path="url(#${id})"><rect x="0" y="80" width="270" height="70" fill="${p.a}"/><rect x="0" y="150" width="270" height="140" fill="${p.b}"/>`;
  let y = 150;
  for (let i = 0; i < 7; i++) {
    const h = 2 + i * 1.8;
    s += `<rect x="0" y="${f(y)}" width="270" height="${f(h)}" fill="${p.bg}"/>`;
    y += h + 12 - i * 0.8;
  }
  s += `</g>`;
  // Rays: thin wedges above the horizon.
  for (let i = 0; i < 11; i++) {
    const a = Math.PI + (i + 0.5) * (Math.PI / 11);
    const x1 = 135 + Math.cos(a) * 126;
    const y1 = 200 + Math.sin(a) * 126;
    const x2 = 135 + Math.cos(a) * 160;
    const y2 = 200 + Math.sin(a) * 160;
    s += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${p.a}" stroke-width="4" stroke-linecap="round"/>`;
  }
  s += `<rect x="0" y="246" width="270" height="3" fill="${p.a}"/>`;
  return s;
};

const archive: Motif = (p) => {
  let s = "";
  const rand = rng(7);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 3; c++) {
      const x = 16 + c * 82;
      const y = 14 + r * 60;
      const hit = r === 1 && c === 1;
      const stroke = hit ? p.b : p.a;
      s += `<rect x="${x}" y="${y}" width="74" height="52" rx="3" fill="${hit ? p.b : "none"}" fill-opacity="${hit ? 0.14 : 0}" stroke="${stroke}" stroke-width="${hit ? 3.5 : 1.6}" opacity="${hit ? 1 : 0.75}"/>`;
      const hz = y + 30 + rand() * 12;
      s += `<path d="M${x + 4} ${f(hz)} L${x + 30} ${f(hz - 8 - rand() * 8)} L${x + 46} ${f(hz - 3)} L${x + 70} ${f(hz - 10)}" fill="none" stroke="${stroke}" stroke-width="1.4" opacity="${hit ? 1 : 0.6}"/>`;
      for (let l = 0; l < 5; l++) {
        s += `<line x1="${x + 3}" x2="${x + 71}" y1="${y + 8 + l * 9}" y2="${y + 8 + l * 9}" stroke="${stroke}" stroke-width="0.6" opacity="0.3"/>`;
      }
      if (hit) {
        const cx = x + 37;
        const cy = y + 26;
        s += `<circle cx="${cx}" cy="${cy}" r="12" fill="none" stroke="${p.b}" stroke-width="2"/><line x1="${cx - 20}" x2="${cx + 20}" y1="${cy}" y2="${cy}" stroke="${p.b}" stroke-width="1.6"/><line x1="${cx}" x2="${cx}" y1="${cy - 20}" y2="${cy + 20}" stroke="${p.b}" stroke-width="1.6"/><circle cx="${x + 9}" cy="${y + 8}" r="3.2" fill="#E1472E"/>`;
      }
    }
  }
  return s;
};

const traffic: Motif = (p) => {
  const rand = rng(31);
  let s = "";
  const n = 36;
  const w = 270 / n;
  const tops: number[] = [];
  for (let i = 0; i < n; i++) {
    const burst = Math.exp(-((i - 9) ** 2) / 10) + Math.exp(-((i - 25) ** 2) / 6) * 1.2;
    const h = 30 + rand() * 40 + burst * 120;
    tops.push(250 - h);
    s += `<rect x="${f(i * w + 1)}" y="${f(250 - h)}" width="${f(w - 2.4)}" height="${f(h)}" fill="${p.a}"/>`;
  }
  // The controller: a smoothed envelope riding the bursts.
  const smooth = tops.map((_, i) => {
    let acc = 0;
    let wsum = 0;
    for (let k = -4; k <= 4; k++) {
      const j = Math.min(n - 1, Math.max(0, i + k));
      const wt = 5 - Math.abs(k);
      acc += tops[j] * wt;
      wsum += wt;
    }
    return acc / wsum - 22;
  });
  let d = `M0 ${f(smooth[0])}`;
  for (let i = 1; i < n; i++) {
    const x0 = (i - 0.5) * w;
    const x1 = (i + 0.5) * w;
    d += ` C${f(x0 + w / 2)} ${f(smooth[i - 1])} ${f(x1 - w / 2)} ${f(smooth[i])} ${f(x1)} ${f(smooth[i])}`;
  }
  s += `<path d="${d}" fill="none" stroke="${p.b}" stroke-width="5" stroke-linecap="round"/>`;
  return s;
};

// The knight from the fog-of-war board, flattened into a silhouette.
const KNIGHT: [number, number][] = [
  [0.22, 0.18], [-0.2, 0.18], [-0.16, 0.3], [-0.15, 0.42], [-0.2, 0.52], [-0.33, 0.6],
  [-0.36, 0.67], [-0.32, 0.72], [-0.26, 0.74], [-0.06, 0.86], [-0.02, 0.95], [0.06, 0.86],
  [0.17, 0.79], [0.23, 0.64], [0.24, 0.42], [0.22, 0.18],
];

const fog: Motif = (p) => {
  let s = "";
  for (let c = 0; c < 6; c++) {
    for (let r = 0; r < 2; r++) {
      if ((c + r) % 2 === 0) s += `<rect x="${c * 45}" y="${218 + r * 21}" width="45" height="21" fill="${p.a}" opacity="0.18"/>`;
    }
  }
  const pts = KNIGHT.map(([x, y]) => `${f(140 + x * 300)},${f(236 - (y - 0.18) * 300)}`).join(" ");
  s += `<rect x="58" y="214" width="156" height="14" rx="4" fill="${p.a}"/><rect x="72" y="200" width="128" height="18" rx="6" fill="${p.a}"/>`;
  s += `<polygon points="${pts}" fill="${p.a}"/>`;
  s += `<circle cx="96" cy="58" r="5" fill="${p.b}"/>`;
  const bands = [
    [120, 26, 0.92],
    [150, 18, 0.8],
    [176, 30, 0.95],
    [92, 12, 0.6],
    [212, 22, 0.85],
  ];
  bands.forEach(([y, h, o], i) => {
    s += `<rect x="${i % 2 ? -30 : 20}" y="${y}" width="290" height="${h}" rx="${h / 2}" fill="${p.b}" opacity="${o}"/>`;
  });
  return s;
};

const chain: Motif = (p) => {
  let s = "";
  const n = 9;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = 26 + t * 190;
    const y = 232 - Math.sin(t * Math.PI * 0.55) * 170 - t * 20;
    const ang = -35 - t * 25 + (i % 2 ? 90 : 0);
    const long = i % 2 ? 22 : 34;
    s += `<rect x="${f(x - long / 2)}" y="${f(y - 9)}" width="${long}" height="18" rx="9" fill="none" stroke="${p.a}" stroke-width="5.5" transform="rotate(${f(ang)} ${f(x)} ${f(y)})"/>`;
  }
  // A small aircraft leading the chain.
  s += `<g transform="translate(236 30) rotate(-42)" fill="${p.b}"><rect x="-26" y="-4.5" width="52" height="9" rx="4.5"/><path d="M-4 -4 L10 -30 L17 -30 L10 -4 Z"/><path d="M-4 4 L10 30 L17 30 L10 4 Z"/><path d="M-26 -3 L-32 -14 L-27 -14 L-19 -3 Z"/><path d="M-26 3 L-32 14 L-27 14 L-19 3 Z"/></g>`;
  return s;
};

const resumes: Motif = (p) => {
  let s = "";
  const sheets = [
    [-14, 70, 40],
    [-4, 100, 30],
    [8, 130, 24],
  ];
  sheets.forEach(([rot, x, y], i) => {
    s += `<g transform="rotate(${rot} ${x + 50} ${y + 90})"><rect x="${x}" y="${y}" width="100" height="140" fill="${p.a}" opacity="${0.75 + i * 0.12}"/>`;
    for (let l = 0; l < 9; l++) {
      const w = l === 0 ? 50 : 60 + ((l * 37) % 22);
      s += `<rect x="${x + 12}" y="${y + 16 + l * 13}" width="${w}" height="${l === 0 ? 6 : 3.4}" fill="${p.b}" opacity="${l === 0 ? 0.9 : 0.35}"/>`;
    }
    s += `</g>`;
  });
  const rand = rng(11);
  for (let i = 0; i < 44; i++) {
    const x = 8 + i * 5.9;
    const env = Math.sin((i / 43) * Math.PI);
    const h = 6 + env * (20 + rand() * 46);
    s += `<rect x="${f(x)}" y="${f(212 - h / 2)}" width="3.4" height="${f(h)}" rx="1.7" fill="${p.b}"/>`;
  }
  return s;
};

const phone: Motif = (p) => {
  let s = "";
  // Rings above the receiver.
  for (let i = 0; i < 3; i++) {
    const r = 96 + i * 22;
    const a0 = Math.PI * 1.22;
    const a1 = Math.PI * 1.78;
    s += `<path d="M${f(135 + Math.cos(a0) * r)} ${f(150 + Math.sin(a0) * r)} A${r} ${r} 0 0 1 ${f(135 + Math.cos(a1) * r)} ${f(150 + Math.sin(a1) * r)}" fill="none" stroke="${p.b}" stroke-width="5" stroke-linecap="round" opacity="${1 - i * 0.28}"/>`;
  }
  // A classic handset: a thick arched grip with an earpiece and a mouthpiece.
  s += `<path d="M66 128 Q135 52 204 128" fill="none" stroke="${p.a}" stroke-width="26" stroke-linecap="round"/>`;
  s += `<ellipse cx="62" cy="136" rx="32" ry="17" fill="${p.a}" transform="rotate(-22 62 136)"/>`;
  s += `<ellipse cx="208" cy="136" rx="32" ry="17" fill="${p.a}" transform="rotate(22 208 136)"/>`;
  // The inbox it reads to you.
  s += `<g transform="translate(135 212)"><rect x="-44" y="-27" width="88" height="54" rx="3" fill="${p.b}"/><path d="M-44 -25 L0 7 L44 -25" fill="none" stroke="${p.a}" stroke-width="4" stroke-linejoin="round"/></g>`;
  return s;
};

const strip: Motif = (p) => {
  let s = `<g transform="rotate(-8 70 130)"><rect x="30" y="-10" width="84" height="290" fill="${p.a}"/>`;
  for (let i = 0; i < 14; i++) {
    s += `<rect x="36" y="${-4 + i * 21}" width="8" height="11" rx="2" fill="${p.b}" opacity="0.9"/>`;
    s += `<rect x="100" y="${-4 + i * 21}" width="8" height="11" rx="2" fill="${p.b}" opacity="0.9"/>`;
  }
  for (let i = 0; i < 4; i++) {
    s += `<rect x="50" y="${6 + i * 70}" width="44" height="58" fill="${p.b}"/>`;
  }
  s += `</g>`;
  const rand = rng(5);
  for (let i = 0; i < 26; i++) {
    const col = i % 5;
    const row = Math.floor(i / 5);
    const size = 30 - col * 4;
    const x = 136 + col * 27 + rand() * 4;
    const y = 30 + row * 42 + col * 6 + rand() * 6;
    s += `<rect x="${f(x)}" y="${f(y)}" width="${f(size)}" height="${f(size * 0.78)}" fill="${i % 7 === 3 ? p.b : p.a}" opacity="${(1 - col * 0.14).toFixed(2)}"/>`;
  }
  return s;
};

const ribs: Motif = (p) => {
  let s = "";
  // Shifted attention windows, the "Swin" in SwinCXR.
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const shift = r >= 2 ? 32 : 0;
      s += `<rect x="${f(8 + c * 64 + shift)}" y="${f(6 + r * 64 + shift / 2)}" width="62" height="62" fill="none" stroke="${p.b}" stroke-width="1.4" opacity="0.55"/>`;
    }
  }
  s += `<rect x="129" y="14" width="12" height="232" rx="6" fill="${p.a}" opacity="0.95"/>`;
  for (let i = 0; i < 10; i++) {
    const y = 40 + i * 19;
    const reach = 92 - Math.abs(i - 4) * 6;
    const drop = 22 + i * 1.5;
    const w = 6.4 - i * 0.3;
    s += `<path d="M131 ${y} C${131 - reach * 0.55} ${y - 18} ${131 - reach * 1.02} ${y - 6} ${131 - reach + 14} ${y + drop + 10}" fill="none" stroke="${p.a}" stroke-width="${f(w)}" stroke-linecap="round" opacity="0.92"/>`;
    s += `<path d="M139 ${y} C${139 + reach * 0.55} ${y - 18} ${139 + reach * 1.02} ${y - 6} ${139 + reach - 14} ${y + drop + 10}" fill="none" stroke="${p.a}" stroke-width="${f(w)}" stroke-linecap="round" opacity="0.92"/>`;
  }
  s += `<path d="M135 26 C110 18 74 22 46 30 M135 26 C160 18 196 22 224 30" fill="none" stroke="${p.a}" stroke-width="7" stroke-linecap="round"/>`;
  return s;
};

const doorway: Motif = (p) => {
  let s = "";
  s += `<rect x="94" y="30" width="92" height="186" fill="none" stroke="${p.a}" stroke-width="9"/>`;
  s += `<path d="M98 34 L160 50 L160 216 L98 212 Z" fill="${p.a}" opacity="0.28"/>`;
  s += `<circle cx="150" cy="130" r="4.5" fill="${p.a}"/>`;
  s += `<path d="M0 252 L94 216 L186 216 L186 252 Z" fill="${p.b}"/>`;
  s += `<rect x="0" y="250" width="270" height="10" fill="${p.a}"/>`;
  // Measurement lines.
  s += `<g stroke="${p.a}" stroke-width="2" fill="none"><line x1="94" x2="186" y1="14" y2="14"/><line x1="94" x2="94" y1="8" y2="20"/><line x1="186" x2="186" y1="8" y2="20"/><line x1="214" x2="214" y1="30" y2="216"/><line x1="208" x2="220" y1="30" y2="30"/><line x1="208" x2="220" y1="216" y2="216"/></g>`;
  s += `<circle cx="50" cy="234" r="14" fill="none" stroke="${p.a}" stroke-width="3" stroke-dasharray="4 4"/>`;
  return s;
};

const iris: Motif = (p) => {
  const blades = (color: string, dx: number, dy: number) => {
    let g = `<g transform="translate(${135 + dx} ${130 + dy})" style="mix-blend-mode:screen">`;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 360;
      g += `<path d="M28 -10 L104 -44 L112 20 L22 22 Z" fill="${color}" opacity="0.9" transform="rotate(${f(a)})"/>`;
    }
    return g + `</g>`;
  };
  let s = "";
  for (let i = 0; i < 4; i++) {
    s += `<circle cx="135" cy="130" r="${116 - i * 4}" fill="none" stroke="${p.a}" stroke-width="1" opacity="${0.5 - i * 0.1}"/>`;
  }
  s += blades(p.a, -3, 0) + blades(p.b, 3, 2);
  s += `<circle cx="135" cy="130" r="5" fill="${p.text}"/>`;
  return s;
};

const opinion: Motif = (p) => {
  let s = "";
  for (let c = 0; c <= 6; c++) s += `<line x1="${15 + c * 40}" x2="${15 + c * 40}" y1="10" y2="250" stroke="${p.text}" stroke-width="1" opacity="0.28"/>`;
  for (let r = 0; r <= 10; r++) s += `<line x1="15" x2="255" y1="${10 + r * 24}" y2="${10 + r * 24}" stroke="${p.text}" stroke-width="1" opacity="0.28"/>`;
  s += `<circle cx="105" cy="130" r="80" fill="${p.a}" style="mix-blend-mode:multiply" opacity="0.92"/>`;
  s += `<circle cx="168" cy="130" r="80" fill="${p.b}" style="mix-blend-mode:multiply" opacity="0.92"/>`;
  s += `<path d="M118 132 L132 147 L157 112" fill="none" stroke="${p.bg}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
  return s;
};

const voices: Motif = (p) => {
  const rand = rng(23);
  let s = `<line x1="0" x2="270" y1="130" y2="130" stroke="${p.b}" stroke-width="1.2" opacity="0.5"/>`;
  const turns = [
    [0, 80, p.a],
    [80, 150, p.b],
    [150, 196, p.a],
    [196, 270, p.b],
  ] as const;
  for (const [x0, x1, color] of turns) {
    for (let x = x0 + 3; x < x1 - 2; x += 6) {
      const env = Math.sin(((x - x0) / (x1 - x0)) * Math.PI);
      const h = 8 + env * (30 + rand() * 80);
      s += `<rect x="${f(x)}" y="${f(130 - h / 2)}" width="3.6" height="${f(h)}" rx="1.8" fill="${color}"/>`;
    }
  }
  // Speaker markers along the bottom edge.
  for (const [x0, x1, color] of turns) {
    s += `<rect x="${x0 + 2}" y="226" width="${x1 - x0 - 4}" height="8" rx="4" fill="${color}"/>`;
  }
  return s;
};

const motifs: Record<string, Motif> = {
  governance: patients,
  mia: waves,
  tds: calendar,
  solara: sun,
  "video-search": archive,
  adaptivetoken: traffic,
  fog,
  skychain: chain,
  intellihire: resumes,
  donna: phone,
  video2dataset: strip,
  swincxr: ribs,
  accesscheck: doorway,
  clarity: iris,
  sheetcopilot: opinion,
  diarization: voices,
};

// uid keeps clip-path ids unique when the same poster is on the page twice.
export function motif(id: string, p: Palette, uid = "a"): string {
  return motifs[id]?.(p, `${id}-${uid}`) ?? "";
}

export function motifSvg(id: string, p: Palette): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ART_W} ${ART_H}" width="${ART_W * 4}" height="${ART_H * 4}">${motif(id, p, "screen")}</svg>`;
}
