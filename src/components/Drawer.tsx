import { useEffect, useRef, useState } from "react";
import SpanDetail from "./SpanDetail.tsx";

type Props = { id: string | null; onClose: () => void; onOpen: (id: string) => void; reducedMotion: boolean };

// The span drawer: a modal dialog from the right. The browser returns focus to
// whatever opened it when it closes.
export default function Drawer({ id, onClose, onOpen, reducedMotion }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<string | null>(id);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const d = ref.current!;
    if (id) {
      setShown(id);
      if (!d.open) d.showModal();
      body.current?.scrollTo({ top: 0 });
      const f = requestAnimationFrame(() => setOpen(true));
      return () => cancelAnimationFrame(f);
    }
    if (d.open) {
      setOpen(false);
      const t = setTimeout(() => d.close(), reducedMotion ? 0 : 240);
      return () => clearTimeout(t);
    }
  }, [id, reducedMotion]);

  return (
    <dialog
      ref={ref}
      className={`drawer${open ? " is-open" : ""}`}
      aria-labelledby="drawer-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer__panel">
        <header className="drawer__head">
          <span>Span details</span>
          <button type="button" className="btn btn--quiet" onClick={onClose}>
            Close
          </button>
        </header>
        <div className="drawer__body" ref={body}>
          {shown && <SpanDetail id={shown} onOpen={onOpen} headingId="drawer-title" />}
        </div>
      </div>
    </dialog>
  );
}
