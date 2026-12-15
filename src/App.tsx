import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { coursework, education, moreProjects, profile } from "./content";
import { filmById, films, filmTitle, GENRES, type Film } from "./films";
import { Poster } from "./components/Poster";
import FilmDialog from "./components/FilmDialog";
import Script from "./components/Script";
import Call from "./components/Call";
import { startProjector, type Projector } from "./sound";

const Theater = lazy(() => import("./theater/Theater"));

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

type Opened = { id: string; origin: { x: number; y: number } | null } | null;

const originOf = (e?: MouseEvent | null) => {
  if (!e) return null;
  if (e.clientX || e.clientY) return { x: e.clientX, y: e.clientY };
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

export default function App() {
  const reduced = useReducedMotion();
  const [opened, setOpened] = useState<Opened>(null);
  const [onScreen, setOnScreen] = useState<Film | null>(null);
  const [theater, setTheater] = useState<"loading" | "ready" | "failed">("loading");
  const [sound, setSound] = useState(false);
  const projector = useRef<Projector | null>(null);
  const hero = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const [cue, setCue] = useState(0);

  const openFilm = useCallback((id: string, e?: MouseEvent | null) => {
    e?.preventDefault();
    setOpened({ id, origin: originOf(e) });
  }, []);
  const closeFilm = useCallback(() => setOpened(null), []);

  // Scroll drives the walk down the aisle toward the screen.
  useEffect(() => {
    const on = () => {
      const el = hero.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const p = span > 40 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
      progress.current = p;
      el.style.setProperty("--p", p.toFixed(3));
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, []);

  // A cue mark flashes in the corner as each new reel (section) starts.
  useEffect(() => {
    if (reduced) return;
    let first = true;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          if (first) first = false;
          else setCue((c) => c + 1);
        }
      },
      { rootMargin: "-48% 0px -50% 0px" },
    );
    document.querySelectorAll("[data-reel]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [reduced]);

  const setProjector = (on: boolean) => {
    if (on && !projector.current) {
      try {
        projector.current = startProjector();
      } catch {
        return;
      }
    } else if (!on && projector.current) {
      projector.current.stop();
      projector.current = null;
    }
    setSound(on);
  };
  useEffect(() => () => projector.current?.stop(), []);
  const onCallLive = useCallback((live: boolean) => {
    if (live && projector.current) {
      projector.current.stop();
      projector.current = null;
      setSound(false);
    }
  }, []);

  const askAgent = () => {
    setOpened(null);
    setTimeout(() => document.getElementById("commentary")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" }), 400);
  };

  const film = opened ? filmById.get(opened.id) ?? null : null;

  return (
    <>
      <a className="skip" href="#films">
        Skip to the films
      </a>
      <div className="grain" aria-hidden="true" />
      <span key={cue} className={cue ? "cue is-on" : "cue"} aria-hidden="true" />

      <header className="bar">
        <a className="bar__name" href="#top">
          Parva Sheta
        </a>
        <nav className="bar__nav" aria-label="Sections">
          <a href="#films">Films</a>
          <a href="#script">Script</a>
          <a href="#school" className="bar__wide">
            School
          </a>
          <a href="#commentary">Call</a>
          <a href={profile.resume} target="_blank" rel="noopener" className="bar__wide">
            Resume
          </a>
        </nav>
        <button
          className="bar__sound"
          type="button"
          aria-pressed={sound}
          onClick={() => setProjector(!sound)}
          title="Play the sound of a film projector"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9h4l5-4v14l-5-4H4z" />
            {sound ? <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" /> : <path d="M16.5 9.5l5 5M21.5 9.5l-5 5" />}
          </svg>
          <span>Projector sound</span>
        </button>
      </header>

      <main id="top">
        <section className={`hero${reduced ? " hero--still" : ""}`} ref={hero} aria-labelledby="hero-title">
          <div className="hero__stage">
            <div className={`hero__frame is-${theater}`}>
              {theater !== "failed" && (
                <Quiet onFail={() => setTheater("failed")}>
                  <Suspense fallback={null}>
                    <Theater
                      progress={progress}
                      reducedMotion={reduced}
                      onFilm={setOnScreen}
                      onOpen={(f) =>
                        f ? openFilm(f.id) : document.getElementById("films")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" })
                      }
                      onReady={() => setTheater("ready")}
                      onFail={() => setTheater("failed")}
                    />
                  </Suspense>
                </Quiet>
              )}
              {theater === "failed" && (
                <div className="hero__fallback" aria-hidden="true">
                  <div className="fallback__screen">
                    <span>Parva Sheta</span>
                  </div>
                </div>
              )}
            </div>

            <div className="hero__matte">
              <h1 id="hero-title" className="hero__credit">
                Parva Sheta
                <span>AI engineer in Tempe, Arizona</span>
              </h1>
              <div className="hero__center">
                <p className="subtitle">
                  <span>I build AI agents that talk, listen and act.</span>{" "}
                  <span>Then I build the systems that check whether they should be trusted.</span>
                </p>
                <div className="hero__actions">
                  <a className="btn btn--lamp" href="#commentary">
                    Call my voice agent
                  </a>
                  <a className="btn btn--ghost" href="#films">
                    See the films
                  </a>
                </div>
              </div>
              <p className="hero__now">
                <span>On screen</span>
                {onScreen ? (
                  <button type="button" onClick={(e) => openFilm(onScreen.id, e)}>
                    {filmTitle(onScreen)}
                  </button>
                ) : (
                  <b>the title card</b>
                )}
              </p>
            </div>
          </div>
        </section>

        <Filmography onOpen={openFilm} reduced={reduced} />

        <section id="script" className="reel-section script-section" data-reel aria-labelledby="script-title">
          <header className="section-head">
            <h2 id="script-title">The script</h2>
            <p>
              My career so far, in three acts. The scenes are real. A few lines of dialogue are dramatized.
            </p>
          </header>
          <Script onOpen={openFilm} />
        </section>

        <Shorts />
        <FilmSchool onOpen={openFilm} />

        <section id="commentary" className="reel-section commentary" data-reel aria-labelledby="commentary-title">
          <div className="commentary__copy">
            <h2 id="commentary-title">Director’s commentary</h2>
            <p className="commentary__lede">
              My voice agent knows my work and answers the way I would. Ask it about a project, how something was built,
              or what I’m looking for next.
            </p>
            <p className="commentary__small">
              It runs on LiveKit, listens with AssemblyAI, thinks with a model served by Groq and speaks with Cartesia.
              If it’s asleep, <a href={`mailto:${profile.email}`}>email me</a> instead.
            </p>
          </div>
          <Call onLive={onCallLive} />
        </section>
      </main>

      <Credits />

      <FilmDialog
        film={film}
        origin={opened?.origin ?? null}
        reducedMotion={reduced}
        onClose={closeFilm}
        onPick={(id) => setOpened({ id, origin: null })}
        onAsk={askAgent}
      />
    </>
  );
}

function Filmography({ onOpen, reduced }: { onOpen: (id: string, e?: MouseEvent) => void; reduced: boolean }) {
  const [genre, setGenre] = useState("All");
  const shown = genre === "All" ? films : films.filter((f) => f.genres.includes(genre));
  const count = (g: string) => (g === "All" ? films.length : films.filter((f) => f.genres.includes(g)).length);

  const pick = (g: string) => {
    const go = () => setGenre(g);
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (doc.startViewTransition && !reduced) doc.startViewTransition(() => flushSync(go));
    else go();
  };

  return (
    <section id="films" className="reel-section films" data-reel aria-labelledby="films-title">
      <header className="section-head">
        <h2 id="films-title">Filmography</h2>
        <p>
          Sixteen projects, each with its own poster. Open one for what it does, how it’s built and how it measured
          up. Smaller builds are under Shorts.
        </p>
      </header>
      <div className="genres" role="group" aria-label="Filter by genre">
        {GENRES.map((g) => (
          <button key={g} type="button" aria-pressed={genre === g} onClick={() => pick(g)}>
            {g} <small>{count(g)}</small>
          </button>
        ))}
      </div>
      <ul className="wall">
        {shown.map((f) => (
          <li key={f.id} style={{ viewTransitionName: `poster-${f.id}` }}>
            <button
              type="button"
              id={`film-${f.id}`}
              className="wall__poster"
              onClick={(e) => onOpen(f.id, e)}
              aria-label={`${filmTitle(f)}: ${f.project.name}. ${f.tagline}`}
            >
              <Poster film={f} uid="wall" />
            </button>
            <p className="wall__caption">
              <b>{f.project.name}</b>
              <span>{f.project.context}</span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Shorts() {
  return (
    <section id="shorts" className="reel-section shorts" data-reel aria-labelledby="shorts-title">
      <header className="section-head">
        <h2 id="shorts-title">Shorts</h2>
        <p>Smaller builds, weekend experiments and team projects.</p>
      </header>
      <div className="strip" tabIndex={0} role="region" aria-label="Shorts. Scroll sideways for more.">
        <ol className="strip__frames">
          {moreProjects.map((p, i) => (
            <li key={p.id} className="frame">
              <span className="frame__no" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}A
              </span>
              <h3>{p.name}</h3>
              <p className="frame__line">{p.line}</p>
              <p className="frame__body">{p.body}</p>
              <p className="frame__meta">{p.context}</p>
              {p.link ? (
                <a href={p.link} target="_blank" rel="noopener">
                  View on GitHub
                </a>
              ) : (
                <span className="frame__private">Private code</span>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// Which course produced which film, by row in content.coursework.
const COURSE_FILM: Record<number, string> = { 0: "sheetcopilot", 1: "adaptivetoken", 2: "fog", 3: "skychain", 8: "swincxr" };

const HACKATHON_FILMS = ["donna", "accesscheck", "clarity"];

function FilmSchool({ onOpen }: { onOpen: (id: string, e?: MouseEvent) => void }) {
  return (
    <section id="school" className="reel-section school" data-reel aria-labelledby="school-title">
      <header className="section-head">
        <h2 id="school-title">Film school</h2>
        <p>Where the method comes from. Several of the films started as coursework.</p>
      </header>
      <div className="tickets">
        {education.map((e) => (
          <article key={e.school} className="ticket">
            <div className="ticket__main">
              <p className="ticket__admit">Admit one</p>
              <h3>{e.school}</h3>
              <p className="ticket__degree">{e.degree}</p>
              <p className="ticket__meta">
                {e.dates}
                {e.note ? `. ${e.note}` : ""}
              </p>
            </div>
            <div className="ticket__stub" aria-hidden="true">
              <span>{e.dates.slice(-4)}</span>
            </div>
          </article>
        ))}
      </div>
      <div className="school__grid">
        <div>
          <h3 className="school__h">Graduate courses at ASU</h3>
          <table className="courses">
            <thead>
              <tr>
                <th scope="col">Course</th>
                <th scope="col">Title</th>
                <th scope="col">What came of it</th>
              </tr>
            </thead>
            <tbody>
              {coursework.map((c, i) => {
                const f = COURSE_FILM[i] ? filmById.get(COURSE_FILM[i]) : undefined;
                return (
                  <tr key={c.code + c.name}>
                    <td>{c.code}</td>
                    <td>{c.name}</td>
                    <td>
                      {f ? (
                        <a href={`#film-${f.id}`} onClick={(e) => onOpen(f.id, e)}>
                          {c.note}
                        </a>
                      ) : (
                        c.note || <span className="muted">Coursework</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="festival">
          <h3 className="school__h">Hackathons</h3>
          <p>Third place with my team at an ASU DevLabs hackathon.</p>
          <ul>
            {HACKATHON_FILMS.map((id) => {
              const f = filmById.get(id)!;
              return (
                <li key={id}>
                  <a href={`#film-${id}`} onClick={(e) => onOpen(id, e)}>
                    {filmTitle(f)}
                  </a>
                  <span>{f.project.context}</span>
                </li>
              );
            })}
            <li>
              <span className="festival__plain">CoverageAtlas</span>
              <span>Hackathon, 2026</span>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}

const CREDITS: [string, string][] = [
  ["Written and directed by", "Parva Sheta"],
  ["Starring", "Python and SQL"],
  ["In supporting roles", "Solidity and C#"],
  ["Agents and voice", "LangGraph, LangChain, LiveKit, Twilio"],
  ["Models", "OpenAI, Claude, Gemini, Llama, Azure OpenAI"],
  ["Retrieval", "FAISS, Qdrant, BM25, rerankers"],
  ["Vision and learning", "PyTorch, timm, SigLIP2, Whisper, scikit-learn, XGBoost"],
  ["Backstage", "FastAPI, Celery, Redis, PostgreSQL, SQLite, Docker, vLLM, Slurm"],
  ["Evaluation", "pytest, LangSmith, regression suites, synthetic patients"],
  ["Clouds", "AWS, Azure AI Foundry, GCP"],
  ["Filmed on location in", "Bangalore, Ahmedabad, Phoenix and Tempe"],
  ["Schooled at", "Vellore Institute of Technology and Arizona State University"],
  ["Commentary voiced by", "An AI agent on LiveKit, Groq, Cartesia and AssemblyAI"],
  ["This site", "React, three.js and Vite, hosted on Vercel"],
  ["Typefaces", "Anybody and Courier Prime"],
  ["Music", "Whatever was on repeat"],
  ["Special thanks", "Every reviewer who asked “but how do you know it works?”"],
];

function Credits() {
  return (
    <footer className="credits" data-reel>
      <h2 className="sr-only">Credits</h2>
      <dl className="roll">
        {CREDITS.map(([role, names]) => (
          <div key={role}>
            <dt>{role}</dt>
            <dd>{names}</dd>
          </div>
        ))}
      </dl>
      <p className="roll__note">No patients were harmed in the testing of clinical agents. They were all synthetic.</p>
      <p className="roll__note">The people and events on this site are real. Any resemblance to a film is intentional.</p>

      <div className="post">
        <p className="post__hint">You stayed past the credits.</p>
        <p className="post__title">Coming May 2027</p>
        <p className="post__ask">{profile.availability}.</p>
        <a className="post__mail" href={`mailto:${profile.email}`}>
          {profile.email}
        </a>
        <ul className="post__links">
          <li>
            <a href={profile.linkedin} target="_blank" rel="noopener">
              LinkedIn
            </a>
          </li>
          <li>
            <a href={profile.github} target="_blank" rel="noopener">
              GitHub
            </a>
          </li>
          <li>
            <a href={profile.resume} target="_blank" rel="noopener">
              Resume (PDF)
            </a>
          </li>
        </ul>
        <p className="post__fine">© 2026 Parva Sheta</p>
      </div>
    </footer>
  );
}
