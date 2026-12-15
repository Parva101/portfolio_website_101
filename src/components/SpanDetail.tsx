import type { CSSProperties } from "react";
import { career, profile } from "../content.ts";
import { EVENTS, SERVICES, ancestorsOf, childrenOf, projectById, spanById, type Kind, type Span } from "../trace.ts";

const KIND: Record<Kind, string> = {
  run: "Run",
  education: "Education",
  org: "Organization",
  role: "Role",
  group: "Group",
  semester: "Semester",
  project: "Project",
  pending: "Planned",
};
const STATUS: Record<Span["status"], string> = { done: "Done", running: "Running", pending: "Planned" };
const host = (url: string) => new URL(url).hostname.replace(/^www\./, "");

function Children({ id, onOpen }: { id: string; onOpen: (id: string) => void }) {
  const kids = childrenOf(id);
  if (!kids.length) return null;
  return (
    <div className="sd__field">
      <h4>Child spans</h4>
      <ul className="sd__kids">
        {kids.map((k) => (
          <li key={k.id}>
            <button type="button" onClick={() => onOpen(k.id)}>
              <span className="swatch" style={{ background: SERVICES[k.service].color }} aria-hidden="true" />
              <span className="sd__kid-name">{k.name}</span>
              <span className="sd__kid-when">{k.when}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Stack({ items }: { items: string[] }) {
  return (
    <ul className="chips" aria-label="Stack">
      {items.map((s) => (
        <li key={s}>{s}</li>
      ))}
    </ul>
  );
}

export default function SpanDetail({ id, onOpen, headingId }: { id: string; onOpen: (id: string) => void; headingId?: string }) {
  const s = spanById(id);
  if (!s) return null;
  const path = ancestorsOf(id);
  const p = s.project ? projectById(s.project) : undefined;
  const r = s.role !== undefined ? career[s.role] : undefined;
  const courses = s.kind === "semester" ? EVENTS.filter((e) => e.type === "course" && e.when === s.name) : [];

  return (
    <article className="sd" style={{ "--c": SERVICES[s.service].color } as CSSProperties}>
      <p className="sd__meta">
        <span className="swatch" aria-hidden="true" />
        <span>{SERVICES[s.service].name}</span>
        <span className="sd__kind">{KIND[s.kind]}</span>
        <span className={`sd__status is-${s.status}`}>
          {s.status === "running" && <span className="live-dot" aria-hidden="true" />}
          {STATUS[s.status]}
        </span>
      </p>
      <h3 id={headingId} className="sd__title">
        {s.name}
      </h3>
      {s.sub && <p className="sd__sub">{s.sub}</p>}
      <p className="sd__when">
        {s.when}
        {r && <span className="comment"> {r.place}</span>}
      </p>
      {path.length > 0 && (
        <nav className="sd__path" aria-label="Parent spans">
          {path.map((a) => (
            <button key={a.id} type="button" onClick={() => onOpen(a.id)}>
              {a.name}
            </button>
          ))}
        </nav>
      )}

      {p && (
        <>
          <div className="sd__field">
            <h4>Input</h4>
            <p className="sd__lead">{p.line}</p>
          </div>
          <div className="sd__field">
            <h4>Output</h4>
            <p>{p.body}</p>
          </div>
          {p.result && (
            <div className="sd__field">
              <h4>Feedback</h4>
              <p className="sd__score">
                <strong>{p.result.value}</strong>
                <span>{p.result.label}</span>
              </p>
            </div>
          )}
          <div className="sd__field">
            <h4>Metadata</h4>
            <Stack items={p.stack} />
            <p className="sd__ctx">{p.context}</p>
            {p.link ? (
              <a className="sd__link" href={p.link} target="_blank" rel="noreferrer">
                {host(p.link)}
              </a>
            ) : (
              <p className="sd__ctx comment">Private repository; described, not linked.</p>
            )}
          </div>
        </>
      )}

      {r && (
        <>
          <div className="sd__field">
            <h4>Input</h4>
            <p className="sd__lead">{r.summary}</p>
          </div>
          <div className="sd__field">
            <h4>Output</h4>
            <ul className="sd__points">
              {r.points.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
          </div>
          <div className="sd__field">
            <h4>Metadata</h4>
            <Stack items={r.stack} />
          </div>
        </>
      )}

      {s.kind === "run" && (
        <div className="sd__field">
          <h4>Output</h4>
          <p className="sd__lead">
            An AI engineer who builds voice and chat agents, and the evaluation systems that decide when they’re ready to ship.
          </p>
        </div>
      )}
      {s.note && <p className="sd__ctx comment">{s.note}</p>}
      {courses.length > 0 && (
        <div className="sd__field">
          <h4>Courses</h4>
          <ul className="sd__points">
            {courses.map((c) => (
              <li key={c.text}>{c.text}</li>
            ))}
          </ul>
        </div>
      )}
      {s.kind === "pending" && (
        <div className="sd__field">
          <h4>Input</h4>
          <p className="sd__lead">{profile.availability}.</p>
          <a className="sd__link" href={`mailto:${profile.email}`}>
            {profile.email}
          </a>
        </div>
      )}
      <Children id={s.id} onOpen={onOpen} />
    </article>
  );
}
