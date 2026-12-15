import { useMemo } from "react";
import { SERVICES, SPANS, monthLabel, type Span } from "../trace.ts";

type Line = { t: number; what: "started" | "ended"; span: Span };

// Every start and finish in the run, in time order. Spans still running have no
// end yet, so they never log one.
const LINES: Line[] = SPANS.filter((s) => s.parent && s.status !== "pending")
  .flatMap((s): Line[] => [
    { t: s.from, what: "started", span: s },
    ...(s.status === "done" ? [{ t: s.to, what: "ended" as const, span: s }] : []),
  ])
  .sort((a, b) => a.t - b.t || (a.what === b.what ? 0 : a.what === "ended" ? -1 : 1));

export default function RunLog({ t }: { t: number }) {
  const lines = useMemo(() => LINES.filter((l) => l.t <= t + 0.01).slice(-9), [t]);
  return (
    <div className="runlog" aria-hidden="true">
      <p className="runlog__now">
        <strong>{monthLabel(t)}</strong>
        <span className="comment">// playhead</span>
      </p>
      <ol className="runlog__lines">
        {lines.map((l) => (
          <li key={`${l.span.id}-${l.what}`} className={`is-${l.what}`}>
            <span className="runlog__t">{monthLabel(l.what === "ended" ? l.t - 1 : l.t)}</span>
            <span className="runlog__what">{l.what}</span>
            <span className="swatch" style={{ background: SERVICES[l.span.service].color }} />
            <span className="runlog__name">{l.span.name}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
