// Figure 1: a voice agent and the evaluation loop around it.

type Box = { x: number; y: number; title: string; sub?: string; ref: string };

const W = 118;
const H = 48;
const boxes: Box[] = [
  { x: 14, y: 40, title: "Caller", sub: "Phone or browser", ref: "J1" },
  { x: 168, y: 40, title: "LiveKit room", sub: "Twilio SIP for phones", ref: "U2" },
  { x: 322, y: 40, title: "Speech to text", ref: "U3" },
  { x: 468, y: 40, title: "Agent", sub: "LangGraph", ref: "U1" },
  { x: 468, y: 150, title: "Tools and APIs", sub: "Scheduling, records", ref: "U4" },
  { x: 322, y: 150, title: "Text to speech", ref: "U5" },
  { x: 168, y: 262, title: "Synthetic patients", sub: "Scripted test calls", ref: "U6" },
  { x: 322, y: 262, title: "Six evaluators", sub: "Evidence-backed", ref: "U7" },
  { x: 468, y: 262, title: "Release gate", sub: "Blockers first", ref: "U8" },
];

const wires: { d: string; label?: [number, number, string]; dashed?: boolean }[] = [
  { d: "M132,64 H168", label: [150, 58, "audio"] },
  { d: "M286,64 H322" },
  { d: "M440,64 H468" },
  { d: "M527,88 V150" },
  { d: "M492,88 V120 H381 V150" },
  { d: "M322,174 H227 V88" },
  { d: "M227,262 V174" },
  { d: "M270,88 V226 H381 V262", label: [326, 219, "transcript and tool events"] },
  { d: "M440,286 H468" },
];

export default function Schematic() {
  return (
    <figure className="schem">
      <svg viewBox="0 0 600 330" role="img" aria-labelledby="schem-cap">
        <defs>
          <marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L8,4 L0,8 Z" className="schem__arrow" />
          </marker>
        </defs>
        {wires.map((w, i) => (
          <g key={i}>
            <path d={w.d} className="schem__wire" markerEnd="url(#arrow)" />
            {w.label && (
              <text x={w.label[0]} y={w.label[1]} textAnchor="middle" className="schem__label">
                {w.label[2]}
              </text>
            )}
          </g>
        ))}
        <circle cx={227} cy={174} r={3.4} className="schem__dot" />
        {boxes.map((b) => (
          <g key={b.ref}>
            <rect x={b.x} y={b.y} width={W} height={H} className={`schem__box${b.ref === "U1" ? " schem__box--key" : ""}`} />
            <text x={b.x + 4} y={b.y - 5} className="schem__ref">
              {b.ref}
            </text>
            <text x={b.x + W / 2} y={b.y + (b.sub ? 21 : 29)} textAnchor="middle" className="schem__title">
              {b.title}
            </text>
            {b.sub && (
              <text x={b.x + W / 2} y={b.y + 36} textAnchor="middle" className="schem__sub">
                {b.sub}
              </text>
            )}
          </g>
        ))}
      </svg>
      <figcaption id="schem-cap">
        Figure 1. Simplified schematic: a voice agent and the evaluation loop around it, as built for MIA, Solara Dental and the
        clinical agent QA platform.
      </figcaption>
    </figure>
  );
}
