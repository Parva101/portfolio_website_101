// What plays on the theater screen: a title card, then a short card for each
// film. Cards are painted into a 2D canvas that becomes the screen's texture.

import * as THREE from "three";
import { films, stretchFor, type Film, type Stretch } from "../films";
import { ART_H, ART_W, motifSvg } from "../motifs";

export const CARD_W = 1600;
export const CARD_H = 670; // 2.39:1, CinemaScope


type Ctx = CanvasRenderingContext2D & { fontStretch?: string; letterSpacing?: string };

function setFont(ctx: Ctx, weight: number, size: number, stretch: Stretch, italic = false, family = "Anybody") {
  ctx.fontStretch = stretch;
  ctx.font = `${italic ? "italic " : ""}${weight} ${stretch} ${size}px ${family}, "Arial Narrow", sans-serif`;
}


function fitLine(ctx: Ctx, text: string, weight: number, stretch: Stretch, maxW: number, maxH: number) {
  setFont(ctx, weight, 100, stretch);
  const w = ctx.measureText(text).width || 1;
  return Math.min(maxH, (maxW / w) * 100);
}

const artCache = new Map<string, Promise<HTMLImageElement | null>>();

function art(film: Film): Promise<HTMLImageElement | null> {
  let p = artCache.get(film.id);
  if (!p) {
    p = new Promise((resolve) => {
      const svg = motifSvg(film.id, film.palette);
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    });
    artCache.set(film.id, p);
  }
  return p;
}

function grainless(ctx: Ctx, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
}

function drawTitle(ctx: Ctx) {
  grainless(ctx, "#141011");
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#F3EBDD";

  const name = "PARVA SHETA";
  const size = fitLine(ctx, name, 800, "extra-expanded", CARD_W * 0.8, 230);
  setFont(ctx, 800, size, "extra-expanded");
  ctx.fillText(name, CARD_W / 2, CARD_H / 2 + size * 0.36);

  setFont(ctx, 400, 34, "normal", true);
  ctx.fillStyle = "rgba(243,235,221,0.72)";
  ctx.fillText("a feature in three acts", CARD_W / 2, CARD_H / 2 - size * 0.56);

  setFont(ctx, 500, 30, "expanded");
  ctx.letterSpacing = "10px";
  ctx.fillText("AI ENGINEER", CARD_W / 2, CARD_H / 2 + size * 0.36 + 76);
  ctx.letterSpacing = "0px";
}

async function drawFilm(ctx: Ctx, film: Film) {
  const p = film.palette;
  grainless(ctx, p.bg);
  const img = await art(film);
  const artH = CARD_H * 0.84;
  const artW = (artH * ART_W) / ART_H;
  const artX = CARD_W - artW - 70;
  if (img) ctx.drawImage(img, artX, (CARD_H - artH) / 2, artW, artH);

  const left = 96;
  const maxW = artX - left - 70;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = p.title;

  // Title lines, each fitted to the column.
  const lines = film.title.map((t) => t.toUpperCase());
  const sizes = lines.map((t) => {
    const stretch = stretchFor(t);
    return { t, stretch, size: fitLine(ctx, t, 800, stretch, maxW, 210 / Math.max(1, lines.length * 0.72)) };
  });
  const total = sizes.reduce((a, s) => a + s.size * 0.86, 0);
  let y = CARD_H / 2 - total / 2 - 10;
  for (const s of sizes) {
    y += s.size * 0.86;
    setFont(ctx, 800, s.size, s.stretch);
    ctx.fillText(s.t, left - s.size * 0.02, y);
  }

  ctx.fillStyle = p.text;
  setFont(ctx, 400, 34, "normal", true);
  ctx.fillText(film.tagline, left, y + 66);

  setFont(ctx, 600, 24, "expanded");
  ctx.globalAlpha = 0.75;
  ctx.fillText(film.project.context, left, CARD_H - 64);
  ctx.globalAlpha = 1;
  const stat = film.laurel ?? (film.project.result ? { big: film.project.result.value, small: "" } : null);
  if (stat) {
    setFont(ctx, 800, 44, "normal");
    ctx.fillText(stat.big, left, 104);
    const vw = ctx.measureText(stat.big).width;
    setFont(ctx, 400, 28, "normal");
    ctx.globalAlpha = 0.85;
    ctx.fillText(stat.small, left + vw + 18, 101);
  }
  ctx.globalAlpha = 1;
}

export type Card = { film: Film | null; color: THREE.Color };

// Two canvases take turns: one is on screen while the next card is painted.
export class Reel {
  readonly textures: [THREE.CanvasTexture, THREE.CanvasTexture];
  private canvases: [HTMLCanvasElement, HTMLCanvasElement];
  private sample: CanvasRenderingContext2D;
  private front = 0;
  index = -1; // -1 is the title card
  ready: Promise<void>;

  constructor() {
    this.canvases = [document.createElement("canvas"), document.createElement("canvas")];
    for (const c of this.canvases) {
      c.width = CARD_W;
      c.height = CARD_H;
    }
    this.textures = this.canvases.map((c) => {
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = 4;
      return t;
    }) as [THREE.CanvasTexture, THREE.CanvasTexture];
    const s = document.createElement("canvas");
    s.width = s.height = 1;
    this.sample = s.getContext("2d", { willReadFrequently: true })!;

    this.ready = this.prepare();
  }

  private async prepare() {
    try {
      await Promise.all([
        document.fonts.load('800 100px "Anybody"'),
        document.fonts.load('italic 400 100px "Anybody"'),
      ]);
    } catch {
      /* fall back to system fonts */
    }
    drawTitle(this.ctx(0));
    this.textures[0].needsUpdate = true;
    films.forEach((f) => void art(f));
  }

  private ctx(i: number) {
    return this.canvases[i].getContext("2d") as Ctx;
  }

  get texture() {
    return this.textures[this.front];
  }

  get film(): Film | null {
    return this.index < 0 ? null : films[this.index];
  }

  // The average color of the card, so the screen's light on the room matches it.
  color(): THREE.Color {
    this.sample.drawImage(this.canvases[this.front], 0, 0, 1, 1);
    const [r, g, b] = this.sample.getImageData(0, 0, 1, 1).data;
    return new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
  }

  async advance(): Promise<void> {
    const next = this.index + 1 >= films.length ? -1 : this.index + 1;
    const back = 1 - this.front;
    const ctx = this.ctx(back);
    if (next < 0) drawTitle(ctx);
    else await drawFilm(ctx, films[next]);
    this.textures[back].needsUpdate = true;
    this.front = back;
    this.index = next;
  }

  dispose() {
    this.textures.forEach((t) => t.dispose());
  }
}
