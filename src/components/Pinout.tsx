import { useMemo, useState } from "react";
import { pinGroups, usesOf } from "../sheet";

// A 64-pin quad flat package, top view. Pin 1 is at the top of the left side and
// the numbers run counterclockwise, as on any QFP drawing.
const V = 780;
const B0 = 210; // body edges
const B1 = V - B0;
const PITCH = 20;
const FIRST = B0 + (B1 - B0 - PITCH * 15) / 2;
const LEN = 26;

type Pin = { n: number; name: string; group: number };

const PINS: Pin[] = pinGroups.flatMap((g, gi) => g.pins.map((name, k) => ({ n: gi * 16 + k + 1, name, group: gi })));

function place(n: number) {
  const side = Math.floor((n - 1) / 16);
  const k = (n - 1) % 16;
  switch (side) {
    case 0: // left, top to bottom
      return { side, x: B0 - LEN, y: FIRST + k * PITCH - 5, w: LEN, h: 10, tx: B0 - LEN - 8, ty: FIRST + k * PITCH + 4, nx: B0 + 10, ny: FIRST + k * PITCH + 3.5 };
    case 1: // bottom, left to right
      return { side, x: FIRST + k * PITCH - 5, y: B1, w: 10, h: LEN, tx: FIRST + k * PITCH + 4, ty: B1 + LEN + 8, nx: FIRST + k * PITCH, ny: B1 - 8 };
    case 2: // right, bottom to top
      return { side, x: B1, y: B1 - (FIRST - B0) - k * PITCH - 5, w: LEN, h: 10, tx: B1 + LEN + 8, ty: B1 - (FIRST - B0) - k * PITCH + 4, nx: B1 - 10, ny: B1 - (FIRST - B0) - k * PITCH + 3.5 };
    default: // top, right to left
      return { side, x: B1 - (FIRST - B0) - k * PITCH - 5, y: B0 - LEN, w: 10, h: LEN, tx: B1 - (FIRST - B0) - k * PITCH + 4, ty: B0 - LEN - 8, nx: B1 - (FIRST - B0) - k * PITCH, ny: B0 + 14 };
  }
}

export default function Pinout() {
  const [active, setActive] = useState(2);
  const uses = useMemo(() => Object.fromEntries(PINS.map((p) => [p.n, usesOf(p.name)])), []);
  const pin = PINS[active - 1];
  const list = uses[active] ?? [];

  return (
    <div className="pinout">
      <figure className="pinout__fig">
        <svg viewBox={`0 0 ${V} ${V}`} className="pinout__svg" role="group" aria-label="Pin diagram">
          <rect x={B0} y={B0} width={B1 - B0} height={B1 - B0} className="pkg" />
          <path d={`M${B0},${B0 + 34} L${B0 + 34},${B0}`} className="pkg-chamfer" />
          <circle cx={B0 + 30} cy={B0 + 46} r={7} className="pin1" />
          <text x={V / 2} y={V / 2 - 6} textAnchor="middle" className="pkg-name">
            PS-1
          </text>
          <text x={V / 2} y={V / 2 + 22} textAnchor="middle" className="pkg-sub">
            64-pin QFP, top view
          </text>
          {PINS.map((p) => {
            const g = place(p.n);
            const on = p.n === active;
            const vertical = g.side === 1 || g.side === 3;
            const anchor = g.side === 0 ? "end" : g.side === 2 ? "start" : g.side === 1 ? "end" : "start";
            return (
              <g
                key={p.n}
                className={`pin pin--g${p.group}${on ? " is-on" : ""}`}
                tabIndex={0}
                role="button"
                aria-label={`Pin ${p.n}, ${p.name}`}
                aria-pressed={on}
                onMouseEnter={() => setActive(p.n)}
                onFocus={() => setActive(p.n)}
                onClick={() => setActive(p.n)}
              >
                <rect x={g.x} y={g.y} width={g.w} height={g.h} className="pin__lead" />
                <text
                  x={g.tx}
                  y={g.ty}
                  textAnchor={anchor}
                  className="pin__name"
                  transform={vertical ? `rotate(-90 ${g.tx} ${g.ty})` : undefined}
                  dx={vertical ? 0 : 0}
                >
                  {p.name}
                </text>
                <text x={g.nx} y={g.ny} textAnchor="middle" className="pin__num">
                  {p.n}
                </text>
              </g>
            );
          })}
        </svg>
        <figcaption>Figure 3. Pin configuration. Hover or focus a pin to see where it is used.</figcaption>
      </figure>

      <div className="pinout__detail" aria-live="polite">
        <p className="pinout__pin">Pin {pin.n}</p>
        <p className="pinout__name">{pin.name}</p>
        <p className="pinout__group">{pinGroups[pin.group].name}</p>
        {list.length > 0 ? (
          <>
            <p className="pinout__used">Used in</p>
            <ul>
              {list.map((u) => (
                <li key={u}>{u}</li>
              ))}
            </ul>
          </>
        ) : (
          <p className="pinout__used">Used across coursework and smaller builds.</p>
        )}
      </div>
    </div>
  );
}

export { PINS };
