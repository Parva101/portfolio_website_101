import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { career, education, moreProjects, profile } from "./content";
import { BLOCKS, blockRect, dieImage } from "./die/layout";
import { applications, characteristics, features, instructions, interrupts, notes, pinGroups, projectById, timingRows } from "./sheet";
import BlockSheet, { MiniDie } from "./components/BlockSheet";
import Schematic from "./components/Schematic";
import Timing from "./components/Timing";
import Pinout from "./components/Pinout";
import Scope from "./components/Scope";

const Chip = lazy(() => import("./chip/Chip"));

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

class Quiet extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const DIE_PROJECTS = BLOCKS.filter((b) => b.id !== "memory").map((b) => b.id);
const ORDER = [...DIE_PROJECTS, ...moreProjects.map((p) => p.id)];
const TAGS = ["All", "Agents", "Voice", "Evaluation", "Vision", "ML", "Healthcare", "Research", "Open source", "Hackathon"];

const TOC = [
  { id: "overview", n: "1–3", label: "Overview" },
  { id: "blocks", n: "4", label: "Block descriptions" },
  { id: "characteristics", n: "5", label: "Electrical characteristics" },
  { id: "timing", n: "6", label: "Timing and history" },
  { id: "pinout", n: "7", label: "Pin configuration" },
  { id: "application", n: "8", label: "Typical application" },
  { id: "education", n: "9", label: "Instruction set" },
  { id: "ordering", n: "10", label: "Ordering information" },
];

const host = (url: string) => new URL(url).hostname.replace(/^www\./, "");

const PART = [
  { code: "PS-1", label: "Device", text: "Parva Sheta" },
  { code: "AIE", label: "Function", text: "AI engineer for agents, voice and evaluation" },
  { code: "AZ", label: "Location", text: "Tempe, Arizona" },
  { code: "2705", label: "Available", text: "Full time from May 2027" },
];

function FlatDie({ onBlock }: { onBlock: (id: string) => void }) {
  return (
    <div className="flatdie">
      <div className="flatdie__die" style={{ backgroundImage: `url(${dieImage()})` }}>
        {BLOCKS.map((b) => {
          const r = blockRect(b);
          return (
            <button
              key={b.id}
              type="button"
              className="flatdie__block"
              style={{ left: `${r.x0 * 100}%`, top: `${r.y0 * 100}%`, width: `${(r.x1 - r.x0) * 100}%`, height: `${(r.y1 - r.y0) * 100}%` }}
              onClick={() => onBlock(b.id)}
            >
              <span>{b.short}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Section({ id, n, title, children, lede }: { id: string; n: string; title: string; lede?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="sec" aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="sec__h">
        <span className="sec__n">{n}</span>
        {title}
      </h2>
      {lede && <div className="sec__lede">{lede}</div>}
      {children}
    </section>
  );
}

export default function App() {
  const reduced = useReducedMotion();
  const [opened, setOpened] = useState<string | null>(null);
  const [chip, setChip] = useState<"loading" | "ready" | "failed">("loading");
  const [tag, setTag] = useState("All");
  const [hot, setHot] = useState<string | null>(null);
  const [section, setSection] = useState("overview");
  const hero = useRef<HTMLElement>(null);
  const progress = useRef(reduced ? 1 : 0);
  const labels = useRef<(HTMLButtonElement | null)[]>([]);

  const openBlock = useCallback((id: string) => {
    if (id === "memory") {
      document.getElementById("education")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    setOpened(id);
  }, []);
  const close = useCallback(() => setOpened(null), []);
  const toCall = useCallback(() => {
    setOpened(null);
    setTimeout(() => document.getElementById("application")?.scrollIntoView({ behavior: "smooth" }), 280);
  }, []);
  const toRole = (i: number) => document.getElementById(`role-${i}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  // Scroll opens the package: progress through the tall hero drives the scene.
  useEffect(() => {
    const on = () => {
      const el = hero.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const span = Math.max(1, r.height - window.innerHeight);
      const p = reduced ? 1 : Math.min(1, Math.max(0, -r.top / span));
      progress.current = p;
      el.style.setProperty("--p", p.toFixed(4));
      el.dataset.stage = p < 0.12 ? "intro" : p < 0.86 ? "dive" : "die";
      document.documentElement.dataset.paper = r.bottom < 64 ? "1" : "0";
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [reduced]);

  // Which datasheet section is being read, for the contents rail.
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setSection(e.target.id)),
      { rootMargin: "-35% 0px -60% 0px" },
    );
    TOC.forEach((t) => {
      const el = document.getElementById(t.id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  const matching = useMemo(
    () => new Set(DIE_PROJECTS.filter((id) => tag === "All" || projectById(id)?.tags.includes(tag))),
    [tag],
  );

  const ongoingRoles = career.filter((r) => /present/.test(r.dates));

  return (
    <>
      <a className="skip" href="#datasheet">
        Skip to the datasheet
      </a>

      <header className="bar">
        <a className="bar__mark" href="#top" aria-label="Back to the top">
          <span className="bar__chip" aria-hidden="true" />
          PS-1
          <span className="bar__name">Parva Sheta</span>
        </a>
        <nav className="bar__nav" aria-label="Sections">
          <a href="#blocks">Projects</a>
          <a href="#timing" className="wide">
            Experience
          </a>
          <a href="#pinout" className="wide">
            Skills
          </a>
          <a href="#application">Call</a>
          <a href="#ordering">Contact</a>
          <a href={profile.resume} className="bar__pdf">
            Resume (PDF)
          </a>
        </nav>
      </header>

      <section
        id="top"
        ref={hero}
        className={`hero${reduced || chip === "failed" ? " hero--still" : ""}${chip === "ready" ? " is-ready" : ""}`}
        aria-label="Introduction"
      >
        <div className="hero__stage">
          <div className="hero__intro">
            <p className="hero__part">PS-1</p>
            <h1>Parva Sheta</h1>
            <p className="hero__lede">
              AI engineer in Tempe, Arizona. I build agents that talk, listen and act, and the evaluation systems that decide when
              they’re ready to ship.
            </p>
            <div className="hero__actions">
              <a className="btn btn--gold" href="#application">
                Talk to my voice agent
              </a>
              <a className="btn btn--line" href="#overview">
                Read the datasheet
              </a>
            </div>
          </div>
          <div className="hero__view">
          {chip === "failed" ? (
            <FlatDie onBlock={openBlock} />
          ) : (
            <>
              <Quiet onFail={() => setChip("failed")}>
                <Suspense fallback={null}>
                  <Chip
                    progress={progress}
                    reducedMotion={reduced}
                    labels={labels}
                    onBlock={openBlock}
                    onReady={() => setChip("ready")}
                    onFail={() => setChip("failed")}
                  />
                </Suspense>
              </Quiet>
              <div className="hero__labels">
                {BLOCKS.map((b, i) => (
                  <button
                    key={b.id}
                    ref={(el) => {
                      labels.current[i] = el;
                    }}
                    type="button"
                    className="die-label"
                    tabIndex={-1}
                    aria-hidden="true"
                    style={{ opacity: 0, pointerEvents: "none" }}
                    onClick={() => openBlock(b.id)}
                  >
                    {b.short}
                  </button>
                ))}
              </div>
            </>
          )}
            <p className="hero__end">Each block on this die is a project. Select one to read about it.</p>
          </div>
          <p className="hero__cue" aria-hidden="true">
            Scroll to open the package
          </p>
        </div>
      </section>

      <div className="paper" id="datasheet">
        <div className="page-head" aria-hidden="true">
          <span>PS-1</span>
          <span>Applied AI engineer</span>
          <span>Datasheet, revision C, December 2026</span>
        </div>

        <div className="layout">
          <nav className="toc" aria-label="Datasheet contents">
            <p className="toc__h">Contents</p>
            <ol>
              {TOC.map((t) => (
                <li key={t.id}>
                  <a href={`#${t.id}`} aria-current={section === t.id ? "true" : undefined}>
                    <span>{t.n}</span>
                    {t.label}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <main className="doc" id="main">
            {/* ---- Page 1 -------------------------------------------------------- */}
            <section id="overview" className="sec sec--first" aria-labelledby="overview-h">
              <div className="title-block">
                <p className="title-block__part">PS-1</p>
                <h2 id="overview-h" className="title-block__title">
                  Applied AI engineer for voice agents, agent runtimes and evaluation
                </h2>
                <p className="status">
                  <span className="status__dot" aria-hidden="true" />
                  In production at {ongoingRoles.map((r) => (r.org.startsWith("Arizona") ? "ASU" : r.org)).join(" and ")}. Available
                  full time from May 2027.
                </p>
              </div>

              <div className="p1">
                <div className="p1__col">
                  <h3 className="sub">
                    <span className="sec__n">1</span>Features
                  </h3>
                  <ul className="bullets">
                    {features.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                </div>
                <div className="p1__col">
                  <h3 className="sub">
                    <span className="sec__n">2</span>Applications
                  </h3>
                  <ul className="bullets">
                    {applications.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="p1 p1--desc">
                <div className="p1__col">
                  <h3 className="sub">
                    <span className="sec__n">3</span>Description
                  </h3>
                  <p>
                    The PS-1 is an applied AI engineer for teams putting agents in front of real people. It pairs a voice and agent
                    front end with an evaluation engine, so the same part that builds an agent can show when it’s ready to ship.
                  </p>
                  <p>
                    Current work covers a clinical voice agent at MiiHealth and the operations platform ASU’s Design School runs its
                    meetings on. Earlier parts shipped agent products to clients in four countries.
                  </p>
                  <table className="t t--device">
                    <caption>Device information</caption>
                    <tbody>
                      <tr>
                        <th scope="row">Part number</th>
                        <td>PS-1 (Parva Sheta)</td>
                      </tr>
                      <tr>
                        <th scope="row">Function</th>
                        <td>AI engineer: agents, voice and evaluation</td>
                      </tr>
                      <tr>
                        <th scope="row">Location</th>
                        <td>{profile.location}</td>
                      </tr>
                      <tr>
                        <th scope="row">Education</th>
                        <td>
                          {education[0].degree}, {education[0].school}, {education[0].note}
                        </td>
                      </tr>
                      <tr>
                        <th scope="row">Availability</th>
                        <td>{profile.availability}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div className="p1__col">
                  <Schematic />
                </div>
              </div>
            </section>

            {/* ---- Projects ------------------------------------------------------ */}
            <Section
              id="blocks"
              n="4"
              title="Block descriptions"
              lede={
                <p>
                  Every functional block on the PS-1 die is a project. Big blocks are big pieces of work. Pick a block on the die or a
                  row in the table to open its full description.
                </p>
              }
            >
              <div className="filters" role="group" aria-label="Filter blocks by function">
                {TAGS.map((t) => (
                  <button key={t} type="button" aria-pressed={tag === t} onClick={() => setTag(t)}>
                    {t}
                  </button>
                ))}
              </div>
              <div className="blocks">
                <figure className="diemap">
                  <div className="diemap__die" style={{ backgroundImage: `url(${dieImage()})` }}>
                    {BLOCKS.map((b) => {
                      const r = blockRect(b);
                      const on = b.id === "memory" ? tag === "All" : matching.has(b.id);
                      return (
                        <button
                          key={b.id}
                          type="button"
                          className={`diemap__block${on ? " is-on" : ""}${hot === b.id ? " is-hot" : ""}`}
                          style={{
                            left: `${r.x0 * 100}%`,
                            top: `${r.y0 * 100}%`,
                            width: `${(r.x1 - r.x0) * 100}%`,
                            height: `${(r.y1 - r.y0) * 100}%`,
                          }}
                          aria-label={b.id === "memory" ? "Memory: education" : projectById(b.id)?.name}
                          onMouseEnter={() => setHot(b.id)}
                          onMouseLeave={() => setHot(null)}
                          onFocus={() => setHot(b.id)}
                          onBlur={() => setHot(null)}
                          onClick={() => openBlock(b.id)}
                        />
                      );
                    })}
                  </div>
                  <figcaption>Figure 2. Die map. Blocks that match the filter are outlined.</figcaption>
                </figure>

                <div className="t-wrap">
                  <table className="t t--blocks">
                    <thead>
                      <tr>
                        <th scope="col">Block</th>
                        <th scope="col">Function</th>
                        <th scope="col">Measured</th>
                        <th scope="col">Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {DIE_PROJECTS.filter((id) => matching.has(id)).map((id) => {
                        const p = projectById(id)!;
                        return (
                          <tr
                            key={id}
                            className={hot === id ? "is-hot" : undefined}
                            onMouseEnter={() => setHot(id)}
                            onMouseLeave={() => setHot(null)}
                          >
                            <th scope="row">
                              <button type="button" className="rowlink" onClick={() => openBlock(id)}>
                                <MiniDie id={id} size="s" />
                                <span>
                                  {p.name}
                                  <small>{p.context}</small>
                                </span>
                              </button>
                            </th>
                            <td>{p.line}</td>
                            <td className="num">
                              {p.result ? (
                                <>
                                  <b>{p.result.value}</b>
                                  <small>{p.result.label}</small>
                                </>
                              ) : (
                                <span className="dim">Shipped</span>
                              )}
                            </td>
                            <td>
                              {p.link ? (
                                <a href={p.link} target="_blank" rel="noreferrer">
                                  {host(p.link) === "github.com" ? "GitHub" : host(p.link)}
                                </a>
                              ) : (
                                <span className="dim">Private</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <h3 className="sub sub--minor">
                <span className="sec__n">4.1</span>Blocks not on the die
              </h3>
              <p className="sec__note">Smaller builds, client work and coursework that didn’t get silicon of their own.</p>
              <ul className="more">
                {moreProjects.map((p) => (
                  <li key={p.id}>
                    <button type="button" className="rowlink rowlink--plain" onClick={() => openBlock(p.id)}>
                      <span className="more__name">{p.name}</span>
                      <span className="more__line">{p.line}</span>
                      <span className="more__ctx">{p.context}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Section>

            {/* ---- Results ------------------------------------------------------- */}
            <Section
              id="characteristics"
              n="5"
              title="Electrical characteristics"
              lede={<p>Results from real projects, under the conditions listed. Blank cells were not measured.</p>}
            >
              <div className="t-wrap">
                <table className="t t--ec">
                  <thead>
                    <tr>
                      <th scope="col">Parameter</th>
                      <th scope="col">Test conditions</th>
                      <th scope="col" className="num">
                        Min
                      </th>
                      <th scope="col" className="num">
                        Typ
                      </th>
                      <th scope="col" className="num">
                        Max
                      </th>
                      <th scope="col">Unit</th>
                    </tr>
                  </thead>
                  {characteristics.map((g) => (
                    <tbody key={g.group}>
                      <tr className="t__group">
                        <th scope="rowgroup" colSpan={6}>
                          {g.group}
                        </th>
                      </tr>
                      {g.rows.map((r) => (
                        <tr key={r.param + r.cond}>
                          <th scope="row">
                            {r.param}
                            {r.note && <sup>({r.note})</sup>}
                          </th>
                          <td>
                            {r.project ? (
                              <button type="button" className="link" onClick={() => openBlock(r.project!)}>
                                {r.cond}
                              </button>
                            ) : (
                              r.cond
                            )}
                          </td>
                          <td className="num">{r.min ?? ""}</td>
                          <td className="num">{r.typ ?? ""}</td>
                          <td className="num">{r.max ?? ""}</td>
                          <td>{r.unit}</td>
                        </tr>
                      ))}
                    </tbody>
                  ))}
                </table>
              </div>
              <ol className="notes">
                {notes.map((n, i) => (
                  <li key={i}>
                    <span>({i + 1})</span>
                    {n}
                  </li>
                ))}
              </ol>
            </Section>

            {/* ---- Career -------------------------------------------------------- */}
            <Section
              id="timing"
              n="6"
              title="Timing diagram"
              lede={
                <p>
                  Work and study since 2021, one line per role. Drag the cursor, or focus the diagram and use the arrow keys, to see
                  what was running in any month.
                </p>
              }
            >
              <figure className="fig">
                <Timing onRole={toRole} />
                <figcaption>Figure 4. Timing diagram, January 2021 to December 2027. Dashed lines are scheduled.</figcaption>
              </figure>

              <h3 className="sub sub--minor">
                <span className="sec__n">6.1</span>Detailed description
              </h3>
              <div className="roles">
                {timingRows.map((r) => (
                  <article key={r.i} id={`role-${r.i}`} className="role">
                    <header className="role__head">
                      <p className="role__dates">{r.dates}</p>
                      <p className="role__place">{r.place}</p>
                    </header>
                    <div className="role__body">
                      <h4>
                        {r.title}
                        <span>{r.org}</span>
                      </h4>
                      <p className="role__summary">{r.summary}</p>
                      <ul className="bullets">
                        {r.points.map((pt) => (
                          <li key={pt}>{pt}</li>
                        ))}
                      </ul>
                      <p className="role__stack">{r.stack.join(", ")}</p>
                    </div>
                  </article>
                ))}
              </div>
            </Section>

            {/* ---- Skills -------------------------------------------------------- */}
            <Section
              id="pinout"
              n="7"
              title="Pin configuration and functions"
              lede={<p>Sixty-four pins, one per tool I’ve shipped with. Pins are grouped by side.</p>}
            >
              <Pinout />
              <div className="t-wrap">
                <table className="t t--pins">
                  <caption>Pin functions</caption>
                  <thead>
                    <tr>
                      {pinGroups.map((g, gi) => (
                        <th key={g.name} scope="col">
                          {g.name}
                          <small>
                            Pins {gi * 16 + 1}–{gi * 16 + 16}
                          </small>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: 16 }, (_, k) => (
                      <tr key={k}>
                        {pinGroups.map((g, gi) => (
                          <td key={g.name}>
                            <span className="pin-n">{gi * 16 + k + 1}</span>
                            {g.pins[k]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>

            {/* ---- Voice agent ---------------------------------------------------- */}
            <Section id="application" n="8" title="Typical application">
              <div className="app">
                <div className="app__text">
                  <h3 className="app__h">Talk to the PS-1</h3>
                  <p>
                    The voice agent here is my digital twin. It knows my projects and roles and answers the way I would, on the
                    same LiveKit stack as the agents above.
                  </p>
                  <p>
                    Start a call and watch both sides of it: channel 1 is your microphone, channel 2 is the agent. Your browser
                    joins a private room with the agent, and nothing is recorded on this site.
                  </p>
                  <p className="sec__note">
                    If the agent doesn’t pick up, email <a href={`mailto:${profile.email}`}>{profile.email}</a>. That works every
                    time.
                  </p>
                </div>
                <figure className="app__scope">
                  <Scope reducedMotion={reduced} />
                  <figcaption>Figure 5. Live call, both channels.</figcaption>
                </figure>
              </div>
            </Section>

            {/* ---- Education ------------------------------------------------------ */}
            <Section
              id="education"
              n="9"
              title="Instruction set"
              lede={
                <p>
                  Memory: {education[0].degree} at {education[0].school} ({education[0].dates}, {education[0].note}), and{" "}
                  {education[1].degree} at {education[1].school} ({education[1].dates}). Below are the graduate courses and what
                  each one produced.
                </p>
              }
            >
              <div className="t-wrap">
                <table className="t t--isa">
                  <thead>
                    <tr>
                      <th scope="col">Mnemonic</th>
                      <th scope="col">Course</th>
                      <th scope="col">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {instructions.map((c) => (
                      <tr key={c.op}>
                        <th scope="row" className="op">
                          {c.op}
                        </th>
                        <td>
                          {c.name}
                          <small>{c.code}</small>
                        </td>
                        <td>
                          {c.project ? (
                            <button type="button" className="link" onClick={() => openBlock(c.project!)}>
                              {c.note || projectById(c.project)?.name}
                            </button>
                          ) : (
                            c.note || <span className="dim">Coursework</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h3 className="sub sub--minor">
                <span className="sec__n">9.1</span>Interrupts
              </h3>
              <p className="sec__note">Hackathons: short, loud and handled the same weekend.</p>
              <div className="t-wrap">
                <table className="t t--irq">
                  <thead>
                    <tr>
                      <th scope="col">Line</th>
                      <th scope="col">Source</th>
                      <th scope="col">Handler</th>
                    </tr>
                  </thead>
                  <tbody>
                    {interrupts.map((q) => (
                      <tr key={q.irq}>
                        <th scope="row" className="op">
                          {q.irq}
                        </th>
                        <td>{q.source}</td>
                        <td>
                          {q.project ? (
                            <button type="button" className="link" onClick={() => openBlock(q.project!)}>
                              {q.handler}
                            </button>
                          ) : (
                            q.handler
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>

            {/* ---- Contact -------------------------------------------------------- */}
            <Section
              id="ordering"
              n="10"
              title="Ordering information"
              lede={<p>Read the part number left to right. To get in touch, use any row below; email reaches me fastest.</p>}
            >
              <figure className="pn">
                <dl className="pn__row">
                  {PART.map((s) => (
                    <div key={s.code} className="pn__seg">
                      <dt>{s.code}</dt>
                      <dd>
                        <b>{s.label}</b>
                        {s.text}
                      </dd>
                    </div>
                  ))}
                </dl>
                <figcaption>Figure 6. Part number, decoded.</figcaption>
              </figure>

              <div className="order">
                <a className="order__row" href={`mailto:${profile.email}`}>
                  <span>Email</span>
                  <b>{profile.email}</b>
                </a>
                <a className="order__row" href={profile.linkedin} target="_blank" rel="noreferrer">
                  <span>LinkedIn</span>
                  <b>linkedin.com/in/parvasheta</b>
                </a>
                <a className="order__row" href={profile.github} target="_blank" rel="noreferrer">
                  <span>GitHub</span>
                  <b>github.com/Parva101</b>
                </a>
                <a className="order__row" href={profile.resume}>
                  <span>Resume</span>
                  <b>Download the PDF</b>
                </a>
              </div>
            </Section>

            <section className="notice" aria-labelledby="notice-h">
              <h2 id="notice-h">Important notice</h2>
              <p>
                Figures in this datasheet come from the projects named beside them. Cost and latency results were measured in
                controlled tests. Client names, patient data and partner materials are left out on purpose, and some code is
                private. The voice agent is an AI and can get things wrong; for anything that matters, email me.
              </p>
            </section>
          </main>
        </div>

        <footer className="page-foot">
          <span>PS-1 datasheet, revision C, December 2026</span>
          <a href={`mailto:${profile.email}?subject=PS-1%20datasheet%20feedback`}>Submit document feedback</a>
          <span>© 2026 Parva Sheta</span>
        </footer>
      </div>

      <BlockSheet id={opened} order={ORDER} reducedMotion={reduced} onClose={close} onOpen={setOpened} onCall={toCall} />
    </>
  );
}
