import { Component, lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { career, coursework, education, moreProjects, profile, projects, type Project } from "./content";
import { pieceName, pieces, squareName, type Piece } from "./board/position";
import Call from "./components/Call";

const Board = lazy(() => import("./board/Board"));

const byId = new Map(projects.map((p) => [p.id, p]));
const pieceFor = new Map(pieces.filter((p) => p.projectId).map((p) => [p.projectId!, p]));

const where = (p: Piece) => `${pieceName[p.kind]} on ${squareName(p.file, p.rank)}`;

function useReducedMotion() {
  const [reduced, set] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => set(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

class Quiet extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function App() {
  const reduced = useReducedMotion();
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<Piece | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSelected(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <a className="skip" href="#work">Skip to the work</a>
      <header className="bar">
        <a className="bar__name" href="#top">Parva Sheta</a>
        <nav className="bar__nav" aria-label="Sections">
          <a href="#career">Career</a>
          <a href="#work">Work</a>
          <a href="#study">Study</a>
          <a href="#call">Call</a>
          <a href={profile.resume} target="_blank" rel="noopener">Resume</a>
        </nav>
      </header>

      <main id="top">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero__board">
            <Quiet>
              <Suspense fallback={null}>
                <Board
                  selected={selected}
                  onSelect={setSelected}
                  onHover={setHovered}
                  reducedMotion={reduced}
                />
              </Suspense>
            </Quiet>
          </div>

          <div className="hero__copy">
            <h1 id="hero-title" className="hero__name">
              Parva
              <br />
              Sheta
            </h1>
            <p className="hero__lede">
              I build AI agents that talk, listen and act. Then I build the systems that check whether
              they should be trusted.
            </p>
            <p className="hero__meta">
              Agentic AI engineer at MiiHealth and ASU’s Design School. M.S. in Computer Science at
              Arizona State, graduating May 2027.
            </p>
            <div className="hero__actions">
              <a className="btn btn--solid" href="#call">Call my voice agent</a>
              <a className="btn" href="#work">See the work</a>
            </div>
          </div>

          <HeroReadout hovered={hovered} selected={selected} />
          {selected && <PieceDrawer id={selected} onClose={() => setSelected(null)} />}
        </section>

        <Career />
        <Work onLocate={(id) => setSelected(id)} />
        <Study />
        <CallSection />
      </main>

      <Footer />
    </>
  );
}

function HeroReadout({ hovered, selected }: { hovered: Piece | null; selected: string | null }) {
  const touch = typeof window !== "undefined" && window.matchMedia("(hover: none)").matches;
  let line = touch
    ? "Each white piece is something I built. Tap one."
    : "Each white piece is something I built. Hover, then click.";
  if (hovered?.side === "w" && hovered.projectId) {
    line = `${where(hovered)}: ${byId.get(hovered.projectId)!.name}`;
  } else if (hovered?.side === "b") {
    line = `${where(hovered)}: the other side of the board. Still in the fog.`;
  } else if (selected) {
    line = "Press Escape or click the board to close.";
  }
  return (
    <p className="readout" aria-live="polite">
      {line}
    </p>
  );
}

function PieceDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  if (id === "__fog") {
    return (
      <aside className="drawer" aria-label="Next move">
        <button className="drawer__close" onClick={onClose} aria-label="Close">×</button>
        <p className="drawer__where">A black piece, briefly lit</p>
        <h2 className="drawer__title">The next move is yours</h2>
        <p className="drawer__line">
          {profile.availability}. Agents, evaluation, voice, applied ML: if it has to work in front of
          real people, I’m interested.
        </p>
        <a className="btn btn--solid" href={`mailto:${profile.email}`}>Email me</a>
      </aside>
    );
  }
  const p = byId.get(id);
  if (!p) return null;
  const piece = pieceFor.get(id)!;
  return (
    <aside className="drawer" aria-label={p.name}>
      <button className="drawer__close" onClick={onClose} aria-label="Close">×</button>
      <p className="drawer__where">{where(piece)}</p>
      <h2 className="drawer__title">{p.name}</h2>
      <p className="drawer__line">{p.line}</p>
      {p.result && (
        <p className="drawer__result">
          <strong>{p.result.value}</strong> {p.result.label}
        </p>
      )}
      <p className="drawer__context">{p.context}</p>
      <a className="btn" href={`#project-${p.id}`} onClick={onClose}>Read the full entry</a>
    </aside>
  );
}

function Career() {
  const latestFirst = useMemo(() => career.map((r, i) => ({ ...r, move: i + 1 })).reverse(), []);
  const [open, setOpen] = useState<Set<number>>(() => new Set([career.length, career.length - 1]));
  const toggle = (n: number) =>
    setOpen((s) => {
      const next = new Set(s);
      next.has(n) ? next.delete(n) : next.add(n);
      return next;
    });

  return (
    <section id="career" className="section career" aria-labelledby="career-title">
      <div className="section__head">
        <h2 id="career-title">Career, move by move</h2>
        <p>
          Six moves since 2023, numbered the way a game is scored. The latest is at the top.
        </p>
      </div>
      <ol className="moves" reversed>
        {latestFirst.map((r) => {
          const isOpen = open.has(r.move);
          return (
            <li key={r.move} className={`move${isOpen ? " move--open" : ""}`}>
              <span className="move__n" aria-hidden="true">{r.move}.</span>
              <div className="move__body">
                <h3 className="move__title">
                  {r.title}
                  <span className="move__org">{r.org}</span>
                </h3>
                <p className="move__when">
                  {r.dates}, {r.place}
                </p>
                <p className="move__summary">{r.summary}</p>
                <button
                  className="move__toggle"
                  aria-expanded={isOpen}
                  aria-controls={`move-${r.move}`}
                  onClick={() => toggle(r.move)}
                >
                  {isOpen ? "Hide the details" : "Show the details"}
                </button>
                <div id={`move-${r.move}`} className="move__details" hidden={!isOpen}>
                  <ul>
                    {r.points.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                  <p className="stack">{r.stack.join(", ")}</p>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const FILTERS = ["All", "Agents", "Voice", "Evaluation", "Vision", "ML", "Systems", "Open source", "Hackathon"];

function Work({ onLocate }: { onLocate: (id: string) => void }) {
  const [filter, setFilter] = useState("All");
  const match = (p: Project) => filter === "All" || p.tags.includes(filter);
  const main = projects.filter(match);
  const more = moreProjects.filter(match);

  return (
    <section id="work" className="section work" aria-labelledby="work-title">
      <div className="section__head">
        <h2 id="work-title">The work</h2>
        <p>
          Sixteen pieces on the board, plus the smaller builds around them. Filter by what you care
          about.
        </p>
      </div>

      <div className="filters" role="group" aria-label="Filter projects">
        {FILTERS.map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {f}
          </button>
        ))}
      </div>

      <ul className="entries">
        {main.map((p) => {
          const piece = pieceFor.get(p.id)!;
          return (
            <li key={p.id} id={`project-${p.id}`} className="entry">
              <div className="entry__main">
                <h3 className="entry__name">{p.name}</h3>
                <p className="entry__line">{p.line}</p>
                <p className="entry__body">{p.body}</p>
                <p className="entry__foot">
                  <span>{p.context}</span>
                  <span className="stack">{p.stack.join(", ")}</span>
                </p>
                <p className="entry__links">
                  {p.link && (
                    <a href={p.link} target="_blank" rel="noopener">
                      {p.link.includes("github.com") ? "Code on GitHub" : "Visit the product"}
                    </a>
                  )}
                  <a
                    href="#top"
                    onClick={() => {
                      onLocate(p.id);
                    }}
                  >
                    Find it on the board ({where(piece)})
                  </a>
                </p>
              </div>
              {p.result && (
                <p className="entry__result">
                  <strong>{p.result.value}</strong>
                  <span>{p.result.label}</span>
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {main.length === 0 && <p className="empty">No board pieces under “{filter}”. Try another filter.</p>}

      {more.length > 0 && (
        <>
          <h3 className="more__title">Smaller builds and experiments</h3>
          <ul className="more">
            {more.map((p) => (
              <li key={p.id}>
                <h4>
                  {p.link ? (
                    <a href={p.link} target="_blank" rel="noopener">{p.name}</a>
                  ) : (
                    p.name
                  )}
                </h4>
                <p>{p.line}</p>
                <p className="more__body">{p.body}</p>
                <p className="more__ctx">{p.context}</p>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="work__note">
        Client and company code is private, so those entries describe the work without links. Public
        repositories are on <a href={profile.github} target="_blank" rel="noopener">GitHub</a>.
      </p>
    </section>
  );
}

function Study() {
  return (
    <section id="study" className="section study" aria-labelledby="study-title">
      <div className="section__head">
        <h2 id="study-title">Study</h2>
        <p>Where the research habits come from. Several projects above started as coursework.</p>
      </div>
      <div className="study__grid">
        <ul className="schools">
          {education.map((e) => (
            <li key={e.school}>
              <h3>{e.school}</h3>
              <p>{e.degree}</p>
              <p className="muted">
                {e.dates}
                {e.note && `, ${e.note}`}
              </p>
            </li>
          ))}
          <li>
            <h3>Hackathons</h3>
            <p>Third place with my team at an ASU DevLabs hackathon.</p>
            <p className="muted">Also built AccessCheck, Donna, Clarity and CoverageAtlas at hackathons.</p>
          </li>
        </ul>
        <table className="courses">
          <caption>Graduate courses at ASU</caption>
          <thead>
            <tr>
              <th scope="col">Course</th>
              <th scope="col">Title</th>
              <th scope="col">What came out of it</th>
            </tr>
          </thead>
          <tbody>
            {coursework.map((c) => (
              <tr key={c.name}>
                <td>{c.code}</td>
                <td>{c.name}</td>
                <td className="muted">{c.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function CallSection() {
  return (
    <section id="call" className="section callsec" aria-labelledby="call-title">
      <div className="callsec__copy">
        <h2 id="call-title">Talk to my voice agent</h2>
        <p>
          It’s an AI version of me, running on the same LiveKit stack I use at work. Ask it about a
          project, how I’d approach your problem, or when I can start. It knows what’s on this page, and
          it will tell you when it doesn’t know something rather than guess.
        </p>
        <p className="muted">
          Prefer a human? I answer email at{" "}
          <a href={`mailto:${profile.email}`}>{profile.email}</a>.
        </p>
      </div>
      <Call />
    </section>
  );
}

function Footer() {
  return (
    <footer className="foot">
      <div className="foot__main">
        <p className="foot__ask">{profile.availability}.</p>
        <a className="foot__mail" href={`mailto:${profile.email}`}>{profile.email}</a>
        <p className="foot__links">
          <a href={profile.linkedin} target="_blank" rel="noopener">LinkedIn</a>
          <a href={profile.github} target="_blank" rel="noopener">GitHub</a>
          <a href={profile.resume} target="_blank" rel="noopener">Resume (PDF)</a>
        </p>
      </div>
      <p className="foot__aside">
        Away from the keyboard: F1 on Sunday, football whenever it’s on, a chess board within reach, a
        novel on the nightstand and a film list that never gets shorter. Built in Tempe with React and
        three.js.
      </p>
    </footer>
  );
}
