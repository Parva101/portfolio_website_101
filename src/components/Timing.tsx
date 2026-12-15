import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { career } from "../content";
import { monthIndex, monthName, NOW_INDEX, SPAN, signals, T0, T1, TODAY, type Seg } from "../sheet";

const LABEL_W = 196;
const W = 1000;
const PLOT = W - LABEL_W - 14;
const ROW = 46;
const TOP = 40;
const HI = 12; // high level, from the row top
const LO = 32; // low level
const x = (m: number) => LABEL_W + (m / SPAN) * PLOT;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

type Piece = { from: number; to: number; level: 0 | 1; seg?: Seg };

// The waveform as level pieces covering the whole span.
function pieces(segs: Seg[]): Piece[] {
  const out: Piece[] = [];
  let t = 0;
  for (const s of [...segs].sort((a, b) => a.from - b.from)) {
    if (s.from > t) out.push({ from: t, to: s.from, level: 0 });
    out.push({ from: s.from, to: s.to, level: 1, seg: s });
    t = s.to;
  }
  if (t < SPAN) out.push({ from: t, to: SPAN, level: 0 });
  return out;
}

const ongoing = (s: Seg, segs: Seg[]) => s.to === TODAY && !segs.some((o) => o.from === TODAY);

function Wire({ segs, y }: { segs: Seg[]; y: number }) {
  const ps = pieces(segs);
  const els: ReactNode[] = [];
  ps.forEach((p, k) => {
    const prev = ps[k - 1];
    const ly = y + (p.level ? HI : LO);
    const future = p.from >= TODAY;
    const live = p.seg && ongoing(p.seg, segs);
    const x0 = x(p.from) + (prev && prev.level !== p.level ? 3 : 0);
    let x1 = x(p.to) - (ps[k + 1] && ps[k + 1].level !== p.level ? 3 : 0);
    // A role that is still going trails off after today instead of falling.
    if (live) x1 = x(p.to);
    if (p.level === 0 && prev?.seg && ongoing(prev.seg, segs)) return;
    els.push(<line key={`h${k}`} x1={x0} x2={x1} y1={ly} y2={ly} className={future ? "w w--future" : "w"} />);
    if (live) els.push(<line key={`t${k}`} x1={x(p.to)} x2={x(Math.min(SPAN, p.to + 5))} y1={ly} y2={ly} className="w w--trail" />);
    if (prev && prev.level !== p.level && !(prev.seg && ongoing(prev.seg, segs))) {
      const from = y + (prev.level ? HI : LO);
      els.push(<line key={`e${k}`} x1={x(p.from) - 3} x2={x(p.from) + 3} y1={from} y2={ly} className={future ? "w w--future" : "w"} />);
    }
  });
  return <g>{els}</g>;
}

function Bus({ segs, y }: { segs: Seg[]; y: number }) {
  const mid = y + (HI + LO) / 2;
  const ps = pieces(segs);
  return (
    <g>
      {ps.map((p, k) => {
        const x0 = x(p.from);
        const x1 = x(p.to);
        if (p.level === 0) {
          if (k > 0 && ps[k - 1].seg && ongoing(ps[k - 1].seg!, segs)) return null;
          return <line key={k} x1={x0 + 3} x2={x1 - 3} y1={mid} y2={mid} className={p.from >= TODAY ? "w w--future" : "w w--z"} />;
        }
        const live = p.seg && ongoing(p.seg, segs);
        const right = live ? x1 : x1 - 4;
        const d = live
          ? `M${x0},${mid} L${x0 + 4},${y + HI} L${right},${y + HI} M${x0},${mid} L${x0 + 4},${y + LO} L${right},${y + LO}`
          : `M${x0},${mid} L${x0 + 4},${y + HI} L${right},${y + HI} L${x1},${mid} L${right},${y + LO} L${x0 + 4},${y + LO} Z`;
        const width = x1 - x0;
        return (
          <g key={k}>
            <path d={d} className="w w--bus" />
            {live && (
              <path
                d={`M${x1},${y + HI} L${x(Math.min(SPAN, p.to + 5))},${y + HI} M${x1},${y + LO} L${x(Math.min(SPAN, p.to + 5))},${y + LO}`}
                className="w w--trail"
              />
            )}
            {p.seg?.value && width > p.seg.value.length * 6.2 + 8 && (
              <text x={x0 + width / 2} y={mid + 4} className="bus-value" textAnchor="middle">
                {p.seg.value}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

function Names() {
  return (
    <>
      <text x={14} y={TOP + 26} className="sig-name">
        CLK
      </text>
      <text x={14} y={TOP + 40} className="sig-desc">
        One period per year
      </text>
      {signals.map((s, i) => {
        const y = TOP + (i + 1) * ROW;
        return (
          <g key={s.name}>
            <text x={14} y={y + 22} className="sig-name">
              {s.name}
            </text>
            <text x={14} y={y + 36} className="sig-desc">
              {s.describe.length > 34 ? `${s.describe.slice(0, 33)}…` : s.describe}
            </text>
          </g>
        );
      })}
    </>
  );
}

export default function Timing({ onRole }: { onRole: (role: number) => void }) {
  const [cursor, setCursor] = useState(NOW_INDEX);
  const svg = useRef<SVGSVGElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  // On narrow screens the diagram scrolls sideways; open it with today in view.
  useEffect(() => {
    const el = scroller.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const today = (x(TODAY) / W) * el.scrollWidth;
    el.scrollLeft = Math.max(0, today - el.clientWidth * 0.7);
  }, []);
  const H = TOP + (signals.length + 1) * ROW + 8;

  const fromPointer = (e: PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setCursor(clamp(Math.round(((px - LABEL_W) / PLOT) * SPAN), 0, SPAN - 1));
  };
  const onKey = (e: KeyboardEvent) => {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1, PageDown: -12, PageUp: 12 };
    if (e.key in step) setCursor((c) => clamp(c + step[e.key], 0, SPAN - 1));
    else if (e.key === "Home") setCursor(0);
    else if (e.key === "End") setCursor(SPAN - 1);
    else return;
    e.preventDefault();
  };

  // A month is active on a line when it overlaps a segment; one segment per line.
  const active = signals.flatMap((s) => {
    const g = s.segs.find((g) => g.from < cursor + 1 && g.to > cursor);
    return g ? [{ s, g }] : [];
  });
  const years = Array.from({ length: T1.y - T0.y + 1 }, (_, i) => T0.y + i);
  const cx = x(cursor + 0.5);

  return (
    <div className="timing">
      <div className="timing__scroll" ref={scroller}>
        {/* The names stay put while the waveforms scroll on narrow screens. */}
        <div className="timing__names" aria-hidden="true">
          <svg viewBox={`0 0 ${LABEL_W} ${H}`}>
            <Names />
          </svg>
        </div>
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          className="timing__svg"
          role="slider"
          tabIndex={0}
          aria-label="Timeline cursor"
          aria-valuemin={0}
          aria-valuemax={SPAN - 1}
          aria-valuenow={cursor}
          aria-valuetext={monthName(cursor)}
          onKeyDown={onKey}
          onPointerDown={(e) => {
            dragging.current = true;
            (e.currentTarget as Element).setPointerCapture(e.pointerId);
            fromPointer(e);
          }}
          onPointerMove={(e) => dragging.current && fromPointer(e)}
          onPointerUp={() => (dragging.current = false)}
          onPointerCancel={() => (dragging.current = false)}
        >
          <Names />
          {/* Clock: one period a year, with the year at each rising edge. */}
          {years.map((yr) => {
            const a = monthIndex(yr, 1);
            const b = monthIndex(yr, 7);
            const c = monthIndex(yr + 1, 1);
            const y = TOP;
            return (
              <g key={yr}>
                <text x={x(a) + 4} y={TOP - 10} className="year">
                  {yr}
                </text>
                <line x1={x(a)} x2={x(a)} y1={TOP - 22} y2={H - 6} className="tick" />
                <path
                  d={`M${x(a)},${y + LO} L${x(a)},${y + HI} L${x(b)},${y + HI} L${x(b)},${y + LO} L${Math.min(x(c), x(SPAN))},${y + LO}`}
                  className="w w--clk"
                />
              </g>
            );
          })}

          {signals.map((s, i) => {
            const y = TOP + (i + 1) * ROW;
            return (
              <g key={s.name}>{s.bus ? <Bus segs={s.segs} y={y} /> : <Wire segs={s.segs} y={y} />}</g>
            );
          })}

          {/* Today, and the cursor. */}
          <line x1={x(TODAY)} x2={x(TODAY)} y1={TOP - 4} y2={H - 6} className="now" />
          <text x={x(TODAY) + 4} y={H - 10} className="now-label">
            Today
          </text>
          <g className="cursor">
            <line x1={cx} x2={cx} y1={TOP - 22} y2={H - 4} />
            <rect x={cx - 34} y={2} width={68} height={18} rx={2} />
            <text x={cx} y={15} textAnchor="middle">
              {monthName(cursor)}
            </text>
          </g>
        </svg>
      </div>

      <div className="timing__readout" aria-live="polite">
        <p className="timing__at">
          At <b>{monthName(cursor)}</b>
          {cursor === NOW_INDEX && " (today)"}
        </p>
        {active.length === 0 ? (
          <p className="timing__none">Nothing high on any line. Drag the cursor, or use the arrow keys.</p>
        ) : (
          <ul>
            {active.map(({ s, g }) => (
              <li key={s.name + g.from}>
                <span className="timing__sig">{s.name}</span>
                <span>
                  {g.role !== undefined ? `${career[g.role].title}, ${career[g.role].org}` : s.describe}
                  {g.future ? " (scheduled)" : ""}
                </span>
                {g.role !== undefined && (
                  <button type="button" className="link" onClick={() => onRole(g.role!)}>
                    Read the role
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
