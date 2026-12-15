import { useRef, type CSSProperties, type KeyboardEvent } from "react";
import { END, SERVICES, START_YEAR, TODAY, yearStart, type Span } from "../trace.ts";

const pct = (t: number) => `${(Math.min(END, Math.max(0, t)) / END) * 100}%`;
const YEARS = Array.from({ length: 6 }, (_, i) => START_YEAR + 1 + i);

function Bars({ s }: { s: Span }) {
  if (s.status === "pending") {
    return <span className="wf__bar wf__bar--plan" style={{ left: pct(s.from), width: `calc(${pct(s.to)} - ${pct(s.from)})` }} />;
  }
  const end = s.status === "running" ? TODAY : s.to;
  return (
    <>
      <span
        className={`wf__bar${s.status === "running" ? " wf__bar--open" : ""}`}
        style={{ left: pct(s.from), width: `max(3px, calc(${pct(end)} - ${pct(s.from)}))` }}
      />
      {s.planned && s.planned > TODAY && (
        <span className="wf__bar wf__bar--plan" style={{ left: pct(TODAY), width: `calc(${pct(s.planned)} - ${pct(TODAY)})` }} />
      )}
    </>
  );
}

type Props = {
  spans: Span[];
  selected: string | null;
  onSelect: (id: string) => void;
  onOpen: (id: string) => void;
  compact?: boolean;
  label?: string;
};

export default function Waterfall({ spans, selected, onSelect, onOpen, compact, label = "Spans" }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const at = spans.findIndex((s) => s.id === selected);
  const focusable = at >= 0 ? at : 0;

  const move = (i: number) => {
    const j = Math.max(0, Math.min(spans.length - 1, i));
    list.current?.querySelectorAll<HTMLElement>("[role=option]")[j]?.focus();
    onSelect(spans[j].id);
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>, i: number) => {
    const keys: Record<string, number> = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: spans.length - 1 };
    if (e.key in keys) {
      e.preventDefault();
      move(keys[e.key]);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpen(spans[i].id);
    }
  };

  return (
    <div className={`wf${compact ? " wf--compact" : ""}`}>
      <div className="wf__axis" aria-hidden="true">
        <span className="wf__axis-name">Span</span>
        <span className="wf__axis-track">
          {YEARS.map((y) => (
            <span key={y} className="wf__year" style={{ left: pct(yearStart(y)) }}>
              {y}
            </span>
          ))}
        </span>
      </div>
      <div className="wf__body">
        <div className="wf__grid" aria-hidden="true">
          {YEARS.map((y) => (
            <span key={y} className="wf__gridline" style={{ left: pct(yearStart(y)) }} />
          ))}
          <span className="wf__today" style={{ left: pct(TODAY) }} />
        </div>
        <div ref={list} className="wf__rows" role="listbox" aria-label={label}>
          {spans.map((s, i) => (
            <div
              key={s.id}
              role="option"
              aria-selected={s.id === selected}
              tabIndex={i === focusable ? 0 : -1}
              className={`wf__row wf__row--${s.kind} is-${s.status}`}
              style={{ "--c": SERVICES[s.service].color, "--d": s.depth } as CSSProperties}
              onClick={() => {
                onSelect(s.id);
                onOpen(s.id);
              }}
              onKeyDown={(e) => onKey(e, i)}
            >
              <span className="wf__name">
                <span className="wf__sw" aria-hidden="true" />
                <span className="wf__label" title={s.name}>
                  {s.name}
                </span>
                <span className="sr-only">
                  , {s.when}
                  {s.status === "running" ? ", still running" : s.status === "pending" ? ", planned" : ""}
                </span>
              </span>
              <span className="wf__track" aria-hidden="true" title={`${s.name}: ${s.when}`}>
                <Bars s={s} />
              </span>
            </div>
          ))}
        </div>
      </div>
      <p className="wf__foot" aria-hidden="true">
        <span />
        <span className="wf__foot-track">
          <span className="wf__today-tag" style={{ left: pct(TODAY) }}>
            today
          </span>
        </span>
      </p>
    </div>
  );
}
