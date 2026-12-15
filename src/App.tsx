import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { education, profile } from "./content.ts";
import { HEADLINE, SERVICES, SERVICE_ORDER, SPANS, TAGS, filterSpans, spanById, timeAt, type Span } from "./trace.ts";
import TopBar, { NAV } from "./components/TopBar.tsx";
import Waterfall from "./components/Waterfall.tsx";
import SpanDetail from "./components/SpanDetail.tsx";
import Drawer from "./components/Drawer.tsx";
import Scores from "./components/Scores.tsx";
import Tools from "./components/Tools.tsx";
import Events from "./components/Events.tsx";
import Session from "./components/Session.tsx";
import RunLog from "./components/RunLog.tsx";

const Trace3D = lazy(() => import("./scene/Trace3D.tsx"));

function useMedia(query: string) {
  const [on, set] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const f = () => set(mq.matches);
    f();
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, [query]);
  return on;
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

function Section({ id, title, lede, children, className }: { id: string; title: string; lede: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={`sec${className ? ` ${className}` : ""}`} aria-labelledby={`${id}-h`}>
      <header className="sec__head">
        <h2 id={`${id}-h`}>{title}</h2>
        <p className="sec__lede">{lede}</p>
      </header>
      {children}
    </section>
  );
}

// Spans the hero labels, in priority order: what to keep when labels collide.
const FEATURED = ["governance", "mia", "tds", "solara", "video-search", "swincxr", "skychain", "fog", "donna"];
export const LABELLED: Span[] = [
  ...SPANS.filter((s) => s.kind === "org" || s.kind === "education" || (s.kind === "role" && s.depth === 1)),
  ...FEATURED.map((id) => SPANS.find((s) => s.project === id)!),
  ...SPANS.filter((s) => s.kind === "group"),
];

export default function App() {
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const wide = useMedia("(min-width: 1024px)");
  const [selected, setSelected] = useState<string>("governance");
  const [drawer, setDrawer] = useState<string | null>(null);
  const [tag, setTag] = useState("All");
  const [tool, setTool] = useState<string | null>(null);
  const [scene, setScene] = useState<"loading" | "ready" | "failed">("loading");
  const [section, setSection] = useState("top");
  const [solid, setSolid] = useState(false);
  const [t, setT] = useState(0);
  const hero = useRef<HTMLElement>(null);
  const progress = useRef(reduced ? 1 : 0);
  const labels = useRef<(HTMLElement | null)[]>([]);
  const toolChip = useRef<HTMLButtonElement>(null);

  const openDrawer = useCallback((id: string) => {
    setSelected(id);
    setDrawer(id);
  }, []);
  const closeDrawer = useCallback(() => setDrawer(null), []);
  // In the explorer, wide screens show details beside the list; narrow ones use the drawer.
  const openFromList = useCallback((id: string) => (wide ? setSelected(id) : openDrawer(id)), [wide, openDrawer]);

  const pickTool = useCallback(
    (name: string) => {
      setTool(name);
      setTag("All");
      document.getElementById("spans")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      setTimeout(() => toolChip.current?.focus({ preventScroll: true }), 50);
    },
    [reduced],
  );

  const visible = useMemo(() => filterSpans(SPANS, tag, tool), [tag, tool]);
  const clear = () => {
    setTag("All");
    setTool(null);
  };

  // Scrolling through the tall hero plays the run back.
  useEffect(() => {
    let last = -1;
    const on = () => {
      const el = hero.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const span = Math.max(1, r.height - window.innerHeight);
      const p = reduced ? 1 : Math.min(1, Math.max(0, -r.top / span));
      progress.current = p;
      el.style.setProperty("--p", p.toFixed(4));
      el.dataset.stage = p < 0.05 ? "intro" : p < 0.84 ? "play" : "end";
      const month = Math.floor(timeAt(Math.min(1, p / 0.82)) * 4) / 4;
      if (month !== last) {
        last = month;
        setT(month);
      }
      setSolid(r.bottom < 72);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, [reduced]);

  // A link to a section (/#spans) arrives before the page has rendered, so the
  // browser has nothing to jump to. Jump once it exists, and again once the
  // fonts settle the layout, unless the reader has scrolled in between.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    const jump = () => document.getElementById(id)?.scrollIntoView({ block: "start" });
    let moved = false;
    const onWheel = () => (moved = true);
    window.addEventListener("wheel", onWheel, { passive: true, once: true });
    window.addEventListener("touchstart", onWheel, { passive: true, once: true });
    const raf = requestAnimationFrame(jump);
    document.fonts?.ready.then(() => !moved && jump());
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onWheel);
    };
  }, []);

  // Which section is being read, for the top bar.
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setSection(e.target.id)),
      { rootMargin: "-40% 0px -55% 0px" },
    );
    ["top", ...NAV.map((n) => n.id)].forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  const still = reduced || scene === "failed";
  const root = spanById("root")!;

  return (
    <>
      <a className="skip" href="#run">
        Skip to the run
      </a>
      <TopBar current={section} solid={solid} />

      <section
        id="top"
        ref={hero}
        className={`hero${still ? " hero--still" : ""}${scene === "ready" ? " is-ready" : ""}`}
        aria-label="Introduction"
        data-stage={reduced ? "end" : "intro"}
      >
        <div className="hero__stage">
          <div className="hero__view">
            {scene === "failed" ? (
              <div className="hero__poster">
                <Waterfall spans={SPANS} selected={null} onSelect={() => {}} onOpen={openDrawer} compact label="The whole run" />
              </div>
            ) : (
              <>
                <Quiet onFail={() => setScene("failed")}>
                  <Suspense fallback={null}>
                    <Trace3D
                      progress={progress}
                      labels={labels}
                      labelled={LABELLED}
                      onSpan={openDrawer}
                      reducedMotion={reduced}
                      onReady={() => setScene("ready")}
                      onFail={() => setScene("failed")}
                    />
                  </Suspense>
                </Quiet>
                <div className="hero__labels">
                  {LABELLED.map((s, i) => (
                    <button
                      key={s.id}
                      ref={(el) => {
                        labels.current[i] = el;
                      }}
                      type="button"
                      className="tag3d"
                      tabIndex={-1}
                      aria-hidden="true"
                      style={{ "--c": SERVICES[s.service].color, opacity: 0, pointerEvents: "none" } as CSSProperties}
                      onClick={() => openDrawer(s.id)}
                    >
                      <span className="swatch" aria-hidden="true" />
                      {s.name}
                    </button>
                  ))}
                </div>
              </>
            )}

            <div className="hero__end">
              <p>The whole run, April 2021 to today. Select any span to open it.</p>
              <ul className="legend" aria-label="Colour key">
                {SERVICE_ORDER.map((k) => (
                  <li key={k}>
                    <span className="swatch" style={{ background: SERVICES[k].color }} aria-hidden="true" />
                    {SERVICES[k].name}
                  </li>
                ))}
                <li>
                  <span className="live-dot" aria-hidden="true" />
                  Running today
                </li>
                <li>
                  <span className="swatch swatch--plan" aria-hidden="true" />
                  Planned
                </li>
              </ul>
            </div>

          </div>
          <div className="hero__intro">
            <p className="prompt">
              <span aria-hidden="true">› </span>Introduce Parva Sheta
              <span className="caret" aria-hidden="true" />
            </p>
            <h1>Parva Sheta</h1>
            <p className="hero__lede">
              AI engineer in Tempe, Arizona. I build voice and chat agents, and the evaluation systems that decide when they’re
              ready to ship.
            </p>
            <div className="hero__actions">
              <a className="btn btn--ink" href="#spans">
                See every project
              </a>
              <a className="btn btn--line" href="#talk">
                Talk to my agent
              </a>
            </div>
          </div>

          {!still && <RunLog t={t} />}

          <p className="hero__cue" aria-hidden="true">
            Scroll to replay my career as an agent run
          </p>
        </div>
      </section>

      <main id="main">
        <Section id="run" title="Run" lede="This page is one agent run: a prompt, the trace it produced, and its answer.">
          <div className="run">
            <div className="run__io">
              <div className="io">
                <h3 className="io__h">Input</h3>
                <p className="io__input">Introduce Parva Sheta.</p>
              </div>
              <div className="io io--out">
                <h3 className="io__h">Output</h3>
                <p className="io__output">
                  Parva Sheta is an AI engineer in Tempe, Arizona, finishing an M.S. in Computer Science at Arizona State University
                  in May 2027. The work is voice and chat agents that take real actions, like booking appointments, placing phone
                  calls and joining meetings, and the evaluation systems that decide whether an agent is safe to ship.
                </p>
                <p className="io__output io__output--2">
                  Right now that means red-teaming a clinical voice agent at MiiHealth with synthetic patients and an 8,000-prompt
                  adversarial campaign, and building the operations platform staff use at ASU’s Design School. Open to full-time AI
                  engineering roles from May 2027.
                </p>
              </div>
            </div>
            <dl className="run__meta">
              <div>
                <dt>Status</dt>
                <dd>
                  <span className="live-dot" aria-hidden="true" /> Running since {root.when.replace(" – now", "")}
                </dd>
              </div>
              <div>
                <dt>Location</dt>
                <dd>{profile.location}</dd>
              </div>
              <div>
                <dt>Available</dt>
                <dd>Full time from May 2027</dd>
              </div>
              <div>
                <dt>Education</dt>
                <dd>
                  {education.map((e) => (
                    <span key={e.school} className="run__edu">
                      {e.degree}, {e.school}
                      {e.note && <span className="comment"> {e.note}</span>}
                    </span>
                  ))}
                </dd>
              </div>
              <div>
                <dt>Links</dt>
                <dd className="run__links">
                  <a href={`mailto:${profile.email}`}>{profile.email}</a>
                  <a href={profile.github} target="_blank" rel="noreferrer">
                    GitHub
                  </a>
                  <a href={profile.linkedin} target="_blank" rel="noreferrer">
                    LinkedIn
                  </a>
                  <a href={profile.resume}>Resume (PDF)</a>
                </dd>
              </div>
            </dl>
          </div>
          <ul className="scores" aria-label="Feedback scores">
            {HEADLINE.map((h) => (
              <li key={h.key}>
                <button type="button" className="score" onClick={() => openDrawer(h.span)}>
                  <code>{h.key}</code>
                  <strong>{h.value}</strong>
                  <span>{h.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </Section>

        <Section
          id="spans"
          title="Spans"
          lede="Every role, degree and project as one trace, in the order they started. Select a span to read what went in and what came out."
        >
          <div className="filters" role="group" aria-label="Filter spans by tag">
            {TAGS.map((tg) => (
              <button key={tg} type="button" className="chip" aria-pressed={tag === tg} onClick={() => setTag(tg)}>
                {tg}
              </button>
            ))}
            {tool && (
              <button ref={toolChip} type="button" className="chip chip--tool" onClick={() => setTool(null)}>
                Uses {tool}
                <span className="chip__x" aria-hidden="true">
                  ×
                </span>
                <span className="sr-only">, remove this filter</span>
              </button>
            )}
          </div>
          <div className="explorer">
            <div className="explorer__list">
              {visible.length ? (
                <Waterfall spans={visible} selected={selected} onSelect={setSelected} onOpen={openFromList} />
              ) : (
                <div className="empty">
                  <p>No spans match these filters.</p>
                  <button type="button" className="btn btn--line" onClick={clear}>
                    Clear filters
                  </button>
                </div>
              )}
            </div>
            {wide && (
              <aside className="explorer__detail" aria-label="Selected span">
                <SpanDetail id={selected} onOpen={setSelected} />
              </aside>
            )}
          </div>
        </Section>

        <Section id="scores" title="Scores" lede="The numbers behind the work, each tied to the span that produced it.">
          <Scores onOpen={openDrawer} />
        </Section>

        <Section id="tools" title="Tools" lede="What I build with, and how many spans used each one. Select a tool to see that work.">
          <Tools onPick={pickTool} />
        </Section>

        <Section
          id="talk"
          title="Talk to my agent"
          lede="A voice twin that answers questions about my work. Every turn of the conversation is traced here as it happens."
        >
          <Session />
        </Section>

        <Section id="events" title="Events" lede="Degrees, courses and hackathons, newest first.">
          <Events onOpen={openDrawer} />
        </Section>

        <Section id="contact" className="sec--contact" title="Continue the run" lede={`${profile.availability}. Email reaches me fastest.`}>
          <a className="contact__mail" href={`mailto:${profile.email}`}>
            {profile.email}
          </a>
          <ul className="contact__rows">
            <li>
              <a href={profile.linkedin} target="_blank" rel="noreferrer">
                <span>LinkedIn</span>
                <span className="comment">linkedin.com/in/parvasheta</span>
              </a>
            </li>
            <li>
              <a href={profile.github} target="_blank" rel="noreferrer">
                <span>GitHub</span>
                <span className="comment">github.com/Parva101</span>
              </a>
            </li>
            <li>
              <a href={profile.resume}>
                <span>Resume</span>
                <span className="comment">PDF</span>
              </a>
            </li>
          </ul>
        </Section>
      </main>

      <footer className="foot">
        <p>Every date on this page comes from a resume, a semester folder or a git history. Built with React, three.js and LiveKit.</p>
        <p>© 2026 Parva Sheta</p>
      </footer>

      <Drawer id={drawer} onClose={closeDrawer} onOpen={openDrawer} reducedMotion={reduced} />
    </>
  );
}
