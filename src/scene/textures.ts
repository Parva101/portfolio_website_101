import * as THREE from "three";

// Text printed on the gallery floor: span names, dates and the year ruler.
// Drawn once into canvases, in the page's own fonts.

export const PX_PER_UNIT = 128;
const INK = "rgba(21, 23, 28, 0.86)";
const INK_2 = "rgba(91, 96, 107, 0.9)";

export async function fontsReady(timeout = 1800) {
  const faces = ['600 48px "Funnel Sans"', '500 48px "Funnel Sans"', '400 40px "Victor Mono"', 'italic 400 40px "Victor Mono"'];
  await Promise.race([
    Promise.all(faces.map((f) => document.fonts.load(f).catch(() => null))),
    new Promise((r) => setTimeout(r, timeout)),
  ]);
}

export type Printed = { texture: THREE.CanvasTexture; w: number; h: number };

function finish(canvas: HTMLCanvasElement, anisotropy: number): Printed {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return { texture, w: canvas.width / PX_PER_UNIT, h: canvas.height / PX_PER_UNIT };
}

/** A span's name with its dates after it, as one strip of floor print. */
export function printSpan(name: string, when: string, size: number, bold: boolean, anisotropy: number): Printed {
  const nameFont = `${bold ? 600 : 500} ${size}px "Funnel Sans", system-ui, sans-serif`;
  const whenFont = `400 ${Math.round(size * 0.74)}px "Victor Mono", ui-monospace, monospace`;
  const probe = document.createElement("canvas").getContext("2d")!;
  probe.font = nameFont;
  const nw = probe.measureText(name).width;
  probe.font = whenFont;
  const ww = probe.measureText(when).width;
  const gap = size * 0.55;
  const pad = size * 0.2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(nw + gap + ww + pad * 2);
  canvas.height = Math.ceil(size * 1.5);
  const ctx = canvas.getContext("2d")!;
  ctx.textBaseline = "middle";
  const y = canvas.height / 2;
  ctx.font = nameFont;
  ctx.fillStyle = INK;
  ctx.fillText(name, pad, y);
  ctx.font = whenFont;
  ctx.fillStyle = INK_2;
  ctx.fillText(when, pad + nw + gap, y + size * 0.04);
  return finish(canvas, anisotropy);
}

/** A short label in the mono face, for years on the ruler. */
export function printMono(text: string, size: number, color: string, anisotropy: number): Printed {
  const font = `400 ${size}px "Victor Mono", ui-monospace, monospace`;
  const probe = document.createElement("canvas").getContext("2d")!;
  probe.font = font;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(probe.measureText(text).width + size * 0.4);
  canvas.height = Math.ceil(size * 1.4);
  const ctx = canvas.getContext("2d")!;
  ctx.font = font;
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text, size * 0.2, canvas.height / 2);
  return finish(canvas, anisotropy);
}

/** A soft rounded rectangle, white on transparent, for the tinted pools of light under bars. */
export function poolTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.filter = "blur(18px)";
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.roundRect(40, 40, w - 80, h - 80, 20);
  ctx.fill();
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
