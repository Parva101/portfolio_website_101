import { useState } from "react";
import { EVENTS, SERVICES, spanById, type EventRow } from "../trace.ts";

const TYPES: { id: "all" | EventRow["type"]; label: string }[] = [
  { id: "all", label: "All" },
  { id: "education", label: "Education" },
  { id: "course", label: "Courses" },
  { id: "hackathon", label: "Hackathons" },
];
const TYPE_LABEL: Record<EventRow["type"], string> = { education: "education", course: "course", hackathon: "hackathon" };

export default function Events({ onOpen }: { onOpen: (id: string) => void }) {
  const [type, setType] = useState<(typeof TYPES)[number]["id"]>("all");
  const rows = EVENTS.filter((e) => type === "all" || e.type === type);

  return (
    <>
      <div className="filters" role="group" aria-label="Event type">
        {TYPES.map((t) => (
          <button key={t.id} type="button" className="chip" aria-pressed={type === t.id} onClick={() => setType(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <ol className="log">
        {rows.map((e) => {
          const s = e.span ? spanById(e.span) : undefined;
          return (
            <li key={e.text} className={`log__row is-${e.type}`}>
              <span className="log__when">{e.when}</span>
              <span className="log__type">{TYPE_LABEL[e.type]}</span>
              <span className="log__text">{e.text}</span>
              {s && (
                <button type="button" className="spanlink" onClick={() => onOpen(s.id)}>
                  <span className="swatch" style={{ background: SERVICES[s.service].color }} aria-hidden="true" />
                  <span className="sr-only">Open span </span>
                  {s.name}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
