import { useEffect, useRef, useState, type CSSProperties } from "react";
import { BLOCKS, blockRect, dieImage } from "../die/layout";
import { projectById } from "../sheet";

const KIND: Record<string, string> = {
  logic: "Digital logic",
  control: "Control logic",
  array: "Compute array",
  analog: "Analog front end",
  sram: "Memory",
};

export function MiniDie({ id, size = "m" }: { id?: string; size?: "s" | "m" }) {
  const b = BLOCKS.find((x) => x.id === id);
  const r = b && blockRect(b);
  return (
    <span className={`minidie minidie--${size}`} style={{ backgroundImage: `url(${dieImage()})` }} aria-hidden="true">
      {r && (
        <span
          className="minidie__hit"
          style={
            {
              left: `${r.x0 * 100}%`,
              top: `${r.y0 * 100}%`,
              width: `${(r.x1 - r.x0) * 100}%`,
              height: `${(r.y1 - r.y0) * 100}%`,
            } as CSSProperties
          }
        />
      )}
    </span>
  );
}

type Props = {
  id: string | null;
  order: string[];
  reducedMotion: boolean;
  onClose: () => void;
  onOpen: (id: string) => void;
  onCall: () => void;
};

export default function BlockSheet({ id, order, reducedMotion, onClose, onOpen, onCall }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [shown, setShown] = useState<string | null>(id);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const d = ref.current!;
    if (id) {
      setShown(id);
      if (!d.open) d.showModal();
      const f = requestAnimationFrame(() => setOpen(true));
      return () => cancelAnimationFrame(f);
    }
    if (d.open) {
      setOpen(false);
      const t = setTimeout(() => d.close(), reducedMotion ? 0 : 260);
      return () => clearTimeout(t);
    }
  }, [id, reducedMotion]);

  const p = shown ? projectById(shown) : undefined;
  const block = BLOCKS.find((b) => b.id === shown);
  const at = shown ? order.indexOf(shown) : -1;
  const prev = at > 0 ? order[at - 1] : null;
  const next = at >= 0 && at < order.length - 1 ? order[at + 1] : null;

  return (
    <dialog
      ref={ref}
      className={`sheet${open ? " is-open" : ""}`}
      aria-labelledby="sheet-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {p && (
        <article className="sheet__page">
          <header className="sheet__head">
            <span>PS-1 block description</span>
            <button type="button" className="sheet__close" onClick={onClose}>
              Close
            </button>
          </header>
          <div className="sheet__body">
            <div className="sheet__side">
              <MiniDie id={shown ?? undefined} />
              <p className="sheet__kind">
                {block ? KIND[block.kind] : "Not on the die"}
                <br />
                {p.context}
              </p>
            </div>
            <div className="sheet__main">
              <h2 id="sheet-title">{p.name}</h2>
              <p className="sheet__line">{p.line}</p>
              <p>{p.body}</p>
              {p.result && (
                <p className="sheet__result">
                  <b>{p.result.value}</b>
                  <span>{p.result.label}</span>
                </p>
              )}
              <dl className="sheet__meta">
                <div>
                  <dt>Stack</dt>
                  <dd>{p.stack.join(", ")}</dd>
                </div>
                <div>
                  <dt>Tags</dt>
                  <dd>{p.tags.join(", ")}</dd>
                </div>
                <div>
                  <dt>Source</dt>
                  <dd>
                    {p.link ? (
                      <a href={p.link} target="_blank" rel="noreferrer">
                        {new URL(p.link).hostname === "github.com" ? "Code on GitHub" : new URL(p.link).hostname}
                      </a>
                    ) : (
                      "Client or private work. The code isn't public."
                    )}
                  </dd>
                </div>
              </dl>
              <div className="sheet__actions">
                <button type="button" className="btn btn--ink" onClick={onCall}>
                  Ask my voice agent about it
                </button>
              </div>
            </div>
          </div>
          <footer className="sheet__nav">
            <button type="button" className="link" disabled={!prev} onClick={() => prev && onOpen(prev)}>
              Previous block{prev ? `: ${projectById(prev)?.name}` : ""}
            </button>
            <button type="button" className="link" disabled={!next} onClick={() => next && onOpen(next)}>
              Next block{next ? `: ${projectById(next)?.name}` : ""}
            </button>
          </footer>
        </article>
      )}
    </dialog>
  );
}
