import { TOOL_GROUPS, usesOf } from "../trace.ts";

const MAX = Math.max(...TOOL_GROUPS.flatMap((g) => g.tools.map((t) => usesOf(t).length)));

// Every tool the agent can call, with how many spans called it. Selecting one
// filters the spans to the work that used it.
export default function Tools({ onPick }: { onPick: (tool: string) => void }) {
  return (
    <div className="tools">
      {TOOL_GROUPS.map((g) => (
        <section key={g.name} className="tools__group" aria-labelledby={`tg-${g.name}`}>
          <h3 id={`tg-${g.name}`} className="tools__h">
            {g.name}
          </h3>
          <ul>
            {[...g.tools]
              .sort((a, b) => usesOf(b).length - usesOf(a).length)
              .map((t) => {
                const n = usesOf(t).length;
                return (
                  <li key={t}>
                    <button type="button" className="tool" onClick={() => onPick(t)} disabled={!n}>
                      <span className="tool__name">{t}</span>
                      <span className="tool__bar" aria-hidden="true">
                        <span style={{ width: `${(n / MAX) * 100}%` }} />
                      </span>
                      <span className="tool__n">
                        {n} <span className="sr-only">{n === 1 ? "span" : "spans"}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </div>
  );
}
