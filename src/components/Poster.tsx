import { useEffect, useState, type CSSProperties } from "react";
import { screening, stretchFor, type Film } from "../films";
import { motif, ART_H, ART_W } from "../motifs";

const STRETCH: Record<string, number> = {
  "ultra-condensed": 50,
  "extra-condensed": 62.5,
  condensed: 75,
  "semi-condensed": 87.5,
  normal: 100,
  "semi-expanded": 112.5,
  expanded: 125,
  "extra-expanded": 150,
};

// Width of each title line at 100px, measured once the display face has loaded.
const widths = new Map<string, number>();
let fontsReady: Promise<unknown> | null = null;

function measure(text: string, stretch: number) {
  const key = `${text}|${stretch}`;
  const hit = widths.get(key);
  if (hit) return hit;
  const s = document.createElement("span");
  s.textContent = text;
  s.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font-family:Anybody,sans-serif;font-weight:800;font-size:100px;font-stretch:${stretch}%;text-transform:uppercase;letter-spacing:-0.01em;`;
  document.body.appendChild(s);
  const w = s.getBoundingClientRect().width || text.length * 60;
  s.remove();
  widths.set(key, w);
  return w;
}

function useFitted(lines: string[]) {
  const [sizes, setSizes] = useState<number[] | null>(null);
  useEffect(() => {
    let live = true;
    fontsReady ??= Promise.all([document.fonts.load('800 100px "Anybody"'), document.fonts.ready]).catch(() => null);
    fontsReady.then(() => {
      if (!live) return;
      // Each line fills 88cqw of width, the way a poster title is set. Short
      // words like "the" stay small, and the whole block fits a fixed depth.
      const raw = lines.map((line) => {
        const w = measure(line, STRETCH[stretchFor(line)]);
        const cap = lines.length > 1 && line.replace(/\s/g, "").length <= 3 ? 11 : 24;
        return Math.min(cap, 8800 / w);
      });
      const depth = raw.reduce((a, x) => a + x * 0.84, 0);
      const k = depth > 31 ? 31 / depth : 1;
      setSizes(raw.map((x) => x * k));
    });
    return () => {
      live = false;
    };
  }, [lines.join("|")]);
  return sizes;
}

function Laurel({ big, small }: { big: string; small: string }) {
  const leaves: string[] = [];
  // Two branches of leaves curving up either side, like a festival laurel.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.58 + i * 0.1);
      const x = 60 - side * Math.cos(a) * 47;
      const y = 48 + Math.sin(a) * 36;
      // Tangent of the branch, tilted outward so the leaves fan.
      const tangent = Math.atan2(Math.cos(a) * 36, side * Math.sin(a) * 47) * (180 / Math.PI);
      const rot = tangent + side * 32;
      leaves.push(
        `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="8.5" ry="3.3" transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`,
      );
    }
    leaves.push(
      `<path d="M${60 - side * 12} 86 Q${60 - side * 50} 70 ${60 - side * 40} 14" fill="none" stroke="currentColor" stroke-width="1.6"/>`,
    );
  }
  const size = big.length <= 4 ? 27 : big.length <= 6 ? 21 : 17;
  return (
    <svg className="laurel" viewBox="0 0 120 96" aria-hidden="true">
      <g fill="currentColor" dangerouslySetInnerHTML={{ __html: leaves.join("") }} />
      <text x="60" y="52" textAnchor="middle" className="laurel__big" style={{ fontSize: size }}>
        {big}
      </text>
      <text
        x="60"
        y="68"
        textAnchor="middle"
        className="laurel__small"
        style={{ fontSize: small.length <= 8 ? 11 : small.length <= 13 ? 9 : 7.6 }}
      >
        {small}
      </text>
    </svg>
  );
}

export function Poster({ film, uid }: { film: Film; uid: string }) {
  const p = film.palette;
  const lines = film.title.map((t) => t.toUpperCase());
  const sizes = useFitted(lines);
  const { project } = film;
  const style = {
    "--bg": p.bg,
    "--ink-a": p.a,
    "--ink-b": p.b,
    "--title": p.title,
    "--text": p.text,
  } as CSSProperties;

  return (
    <div className={`poster poster--${film.layout}`} style={style}>
      <p className="poster__tagline">{film.tagline}</p>
      <svg
        className="poster__art"
        viewBox={`0 0 ${ART_W} ${ART_H}`}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: motif(film.id, p, uid) }}
      />
      {film.laurel && <Laurel {...film.laurel} />}
      <p className={`poster__title${sizes ? " is-fit" : ""}`} aria-hidden="true">
        {lines.map((line, i) => (
          <span
            key={line}
            style={{
              fontSize: sizes ? `${sizes[i]}cqw` : undefined,
              fontStretch: `${STRETCH[stretchFor(line)]}%`,
            }}
          >
            {line}
          </span>
        ))}
      </p>
      <p className="poster__billing" aria-hidden="true">
        <small>a</small> <b>Parva Sheta</b> <small>build</small> <small>starring</small>{" "}
        {project.stack.map((s) => (
          <b key={s}>{s} </b>
        ))}
        <small>made at</small> <b>{project.context}</b>
      </p>
      <p className="poster__screening" aria-hidden="true">
        {screening(project).text}
      </p>
    </div>
  );
}
