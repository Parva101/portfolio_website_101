import { useEffect, useRef } from "react";
import { films, filmTitle, screening, type Film } from "../films";
import { Poster } from "./Poster";

type Props = {
  film: Film | null;
  origin: { x: number; y: number } | null;
  reducedMotion: boolean;
  onClose: () => void;
  onPick: (id: string) => void;
  onAsk: () => void;
};

// A film's page: the poster, the story and the numbers. Opens with an iris
// from wherever it was asked for, the way old films cut to a close-up.
export default function FilmDialog({ film, origin, reducedMotion, onClose, onPick, onAsk }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (film && !d.open) {
      d.style.setProperty("--ox", `${origin?.x ?? window.innerWidth / 2}px`);
      d.style.setProperty("--oy", `${origin?.y ?? window.innerHeight / 2}px`);
      d.showModal();
      d.scrollTop = 0;
      requestAnimationFrame(() => d.classList.add("is-open"));
    } else if (!film && d.open) {
      d.classList.remove("is-open");
      const done = () => d.open && d.close();
      if (reducedMotion) done();
      else setTimeout(done, 380);
    }
  }, [film, origin, reducedMotion]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const onCancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    d.addEventListener("cancel", onCancel);
    return () => d.removeEventListener("cancel", onCancel);
  }, [onClose]);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>(".film__body")?.scrollTo({ top: 0 });
  }, [film?.id]);

  const i = film ? films.indexOf(film) : -1;
  const prev = i >= 0 ? films[(i - 1 + films.length) % films.length] : null;
  const next = i >= 0 ? films[(i + 1) % films.length] : null;
  const show = film ? screening(film.project) : null;
  const realName = film && film.project.name.toLowerCase() !== filmTitle(film).toLowerCase() ? film.project.name : null;

  return (
    <dialog
      ref={ref}
      className="film"
      aria-labelledby="film-title"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {film && (
        <div className="film__frame">
          <div className="film__poster">
            <Poster film={film} uid="dialog" />
          </div>
          <div className="film__body">
            <p className="film__context">{film.project.context}</p>
            <h2 id="film-title" className="film__title">
              {filmTitle(film)}
            </h2>
            {realName && <p className="film__real">{realName}</p>}
            <p className="film__logline">{film.project.line}</p>
            <p className="film__synopsis">{film.project.body}</p>
            {film.project.result && (
              <p className="film__box">
                <b>{film.project.result.value}</b>
                <span>{film.project.result.label}</span>
              </p>
            )}
            <dl className="film__facts">
              <div>
                <dt>Starring</dt>
                <dd>{film.project.stack.join(", ")}</dd>
              </div>
              <div>
                <dt>Genre</dt>
                <dd>{film.project.tags.join(", ")}</dd>
              </div>
            </dl>
            <div className="film__actions">
              {show?.href ? (
                <a className="btn btn--lamp" href={show.href} target="_blank" rel="noopener">
                  {show.href.includes("github.com") ? "View the source on GitHub" : `Visit ${new URL(show.href).hostname}`}
                </a>
              ) : (
                <p className="film__private">Client or private work: the code isn’t public.</p>
              )}
              <button className="btn btn--ghost" type="button" onClick={onAsk}>
                Ask my voice agent about it
              </button>
            </div>
            <nav className="film__nav" aria-label="Other films">
              {prev && (
                <button type="button" onClick={() => onPick(prev.id)}>
                  <small>Previous</small> {filmTitle(prev)}
                </button>
              )}
              {next && (
                <button type="button" onClick={() => onPick(next.id)}>
                  <small>Next</small> {filmTitle(next)}
                </button>
              )}
            </nav>
          </div>
          <button className="film__close" type="button" onClick={onClose} aria-label="Close the film page">
            Close
          </button>
        </div>
      )}
    </dialog>
  );
}
