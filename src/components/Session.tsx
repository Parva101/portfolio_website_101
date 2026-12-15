import { useEffect, useRef, useState } from "react";
import type { Room } from "livekit-client";
import { joinDeadline, stepTurns, type Turn } from "../trace.ts";

type State = "idle" | "connecting" | "waiting" | "live" | "error";
type Line = { id: string; who: "you" | "agent"; text: string };

const BUTTON: Record<State, string> = {
  idle: "Start a session",
  connecting: "Connecting…",
  waiting: "Waiting for the agent…",
  live: "End the session",
  error: "Try again",
};
const TURN_LABEL: Record<Turn["kind"], string> = { listening: "listening", thinking: "thinking", speaking: "speaking" };
const fmtMs = (ms: number) => `${Math.round(ms).toLocaleString("en-US")} ms`;
const SHOWN = 12;

export default function Session() {
  const [state, setState] = useState<State>("idle");
  const [status, setStatus] = useState("Uses your microphone. Nothing is recorded on this site.");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [lines, setLines] = useState<Line[]>([]);
  const [runId, setRunId] = useState<string | null>(null);
  const [now, setNow] = useState(() => performance.now());
  const room = useRef<Room | null>(null);
  const audio = useRef<HTMLMediaElement[]>([]);
  const timer = useRef<number>(0);
  // Each start gets a number; ending or restarting makes older attempts stale,
  // so a connect that finishes after you pressed the button again is dropped.
  const attempt = useRef(0);

  const cleanup = () => {
    window.clearInterval(timer.current);
    audio.current.forEach((el) => el.remove());
    audio.current = [];
    setTurns((ts) => stepTurns(ts, "ended", performance.now()));
  };

  const finish = (next: State, message: string) => {
    attempt.current++;
    const r = room.current;
    room.current = null;
    r?.disconnect();
    cleanup();
    setState(next);
    setStatus(message);
  };

  useEffect(
    () => () => {
      window.clearInterval(timer.current);
      room.current?.disconnect();
    },
    [],
  );

  // A running clock, so open turns grow while you watch.
  useEffect(() => {
    if (state !== "live") return;
    let raf = 0;
    const tick = () => {
      setNow(performance.now());
      raf = window.setTimeout(tick, 100);
    };
    tick();
    return () => window.clearTimeout(raf);
  }, [state]);

  const start = async () => {
    if (state === "live" || state === "waiting" || state === "connecting") {
      return finish("idle", "Session ended. Start another whenever you like.");
    }
    setState("connecting");
    setStatus("Starting a session. This takes a few seconds.");
    setTurns([]);
    setLines([]);
    const mine = ++attempt.current;
    const stale = () => attempt.current !== mine;
    try {
      const res = await fetch("/api/agentic-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: "portfolio-v5" }),
      });
      if (!res.ok) throw new Error(`The session service answered ${res.status}.`);
      const data = await res.json();
      if (!data?.url || !data?.token) throw new Error("The session service sent an incomplete answer.");
      if (stale()) return;
      setRunId(data.room ?? null);

      const lk = await import("livekit-client");
      if (stale()) return;
      const r = new lk.Room({ adaptiveStream: true, dynacast: true });
      const isAgent = (p: { kind?: unknown; attributes?: Record<string, string> }) =>
        p.kind === lk.ParticipantKind.AGENT || "lk.agent.state" in (p.attributes ?? {});
      let joined = false;

      const onAgent = (p: { attributes: Record<string, string> }) => {
        if (!joined) {
          joined = true;
          setState("live");
          setStatus("Connected. Say hello whenever you’re ready.");
        }
        const st = p.attributes["lk.agent.state"];
        if (st) setTurns((ts) => stepTurns(ts, st, performance.now()));
      };

      r.on(lk.RoomEvent.ParticipantConnected, (p) => isAgent(p) && onAgent(p));
      r.on(lk.RoomEvent.ParticipantAttributesChanged, (_changed, p) => {
        if (p !== r.localParticipant && isAgent(p)) onAgent(p);
      });
      r.on(lk.RoomEvent.TrackSubscribed, (track) => {
        if (track.kind !== lk.Track.Kind.Audio) return;
        const el = track.attach();
        el.autoplay = true;
        document.body.appendChild(el);
        el.play().catch(() => {});
        audio.current.push(el);
      });
      r.on(lk.RoomEvent.Disconnected, () => {
        if (room.current === r) finish("idle", "Session ended. Start another whenever you like.");
      });

      // Transcripts arrive as text streams, one per segment. Interim results for
      // the same segment replace each other; agent speech streams in pieces.
      r.registerTextStreamHandler("lk.transcription", async (reader, info) => {
        const seg = reader.info.attributes?.["lk.segment_id"] ?? reader.info.id;
        const who: Line["who"] = info.identity === r.localParticipant.identity ? "you" : "agent";
        let text = "";
        for await (const chunk of reader) {
          text += chunk;
          const t = text.trim();
          if (!t) continue;
          setLines((ls) => {
            const i = ls.findIndex((l) => l.id === seg);
            if (i < 0) return [...ls, { id: seg, who, text: t }].slice(-40);
            const next = ls.slice();
            next[i] = { ...ls[i], text: t };
            return next;
          });
        }
      });

      await r.connect(data.url, data.token);
      if (stale()) {
        r.disconnect();
        return;
      }
      room.current = r;
      await r.localParticipant.setMicrophoneEnabled(true);
      if (stale()) return;
      r.remoteParticipants.forEach((p) => isAgent(p) && onAgent(p));
      if (!joined) {
        setState("waiting");
        setStatus("Connected. Waiting for the agent to join.");
      }
      const startedAt = performance.now();
      timer.current = window.setInterval(() => {
        if (joinDeadline(startedAt, performance.now(), joined) === "timeout") {
          finish("idle", "The agent didn’t join. It runs on Parva’s own machine and may be offline right now. Email works every time.");
        }
        if (joined) window.clearInterval(timer.current);
      }, 500);
    } catch (err) {
      if (stale()) return;
      const msg = err instanceof Error ? err.message : String(err);
      finish(
        "error",
        /permission|NotAllowed/i.test(msg)
          ? "Microphone access was blocked. Allow it in your browser, then try again."
          : `The session didn’t start (${msg}). Email works every time.`,
      );
    }
  };

  const shown = turns.slice(-SHOWN);
  const t0 = shown[0]?.start ?? 0;
  const t1 = Math.max(t0 + 1000, ...shown.map((t) => t.end ?? now));
  const x = (v: number) => `${((v - t0) / (t1 - t0)) * 100}%`;
  const active = state === "connecting" || state === "waiting" || state === "live";

  return (
    <div className={`session is-${state}`}>
      <div className="session__panel">
        <p className="session__run">
          <span className={`live-dot${state === "live" ? "" : " is-off"}`} aria-hidden="true" />
          <code>{runId ? `run ${runId}` : "no run yet"}</code>
        </p>
        <button type="button" className={`btn ${active ? "btn--line" : "btn--ink"} session__go`} onClick={start} aria-describedby="session-status">
          {BUTTON[state]}
        </button>
        <p id="session-status" className="session__status" role="status" aria-live="polite">
          {status}
        </p>
        <p className="session__note comment">
          // the agent knows my projects, roles and how to reach me. It speaks for me, so check anything important by email.
        </p>
      </div>

      <div className="session__trace">
        <div className="session__turns" aria-label="Turns in this session">
          {shown.length === 0 ? (
            <p className="session__empty">
              No spans yet. Start a session and every turn of the conversation appears here with its real timing.
            </p>
          ) : (
            <ol>
              {shown.map((tn) => {
                const end = tn.end ?? now;
                return (
                  <li key={tn.start} className={`turn turn--${tn.kind}${tn.end === null ? " is-open" : ""}`}>
                    <span className="turn__name">{TURN_LABEL[tn.kind]}</span>
                    <span className="turn__track" aria-hidden="true">
                      <span style={{ left: x(tn.start), width: `max(2px, calc(${x(end)} - ${x(tn.start)}))` }} />
                    </span>
                    <span className="turn__ms">{fmtMs(end - tn.start)}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
        <ol className="session__lines" aria-label="Transcript" aria-live="polite">
          {lines.map((l) => (
            <li key={l.id} className={`line line--${l.who}`}>
              <span className="line__who">{l.who === "you" ? "You" : "Agent"}</span>
              <span className="line__text">{l.text}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
