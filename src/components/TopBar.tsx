import { useEffect, useState } from "react";
import { profile } from "../content.ts";

export const NAV = [
  { id: "run", label: "Run" },
  { id: "spans", label: "Spans" },
  { id: "scores", label: "Scores" },
  { id: "tools", label: "Tools" },
  { id: "talk", label: "Talk" },
  { id: "events", label: "Events" },
  { id: "contact", label: "Contact" },
];

/** How long the run has been going: since April 2021, in whole months. */
export function runningFor(now: Date) {
  const months = (now.getFullYear() - 2021) * 12 + now.getMonth() - 3;
  const y = Math.floor(months / 12);
  const m = months % 12;
  const part = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  return m ? `${part(y, "year")}, ${part(m, "month")}` : part(y, "year");
}

export default function TopBar({ current, solid }: { current: string; solid: boolean }) {
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    if (!menu) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menu]);

  return (
    <header className={`bar${solid ? " is-solid" : ""}${menu ? " is-menu" : ""}`}>
      <a className="bar__name" href="#top">
        Parva Sheta
      </a>
      <p className="bar__status">
        <span className="live-dot" aria-hidden="true" />
        <span>
          Running <span className="bar__for">for {runningFor(new Date())}</span>
        </span>
      </p>
      <button
        type="button"
        className="bar__menu"
        aria-expanded={menu}
        aria-controls="bar-nav"
        onClick={() => setMenu((m) => !m)}
      >
        {menu ? "Close" : "Menu"}
      </button>
      <nav id="bar-nav" className="bar__nav" aria-label="Sections">
        {NAV.map((n) => (
          <a key={n.id} href={`#${n.id}`} aria-current={current === n.id ? "true" : undefined} onClick={() => setMenu(false)}>
            {n.label}
          </a>
        ))}
        <a className="bar__pdf" href={profile.resume}>
          Resume (PDF)
        </a>
      </nav>
    </header>
  );
}
