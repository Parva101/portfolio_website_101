import { useEffect, useRef, useState } from "react";
import type { Room } from "livekit-client";

type State = "idle" | "connecting" | "live" | "error";

const label: Record<State, string> = {
  idle: "Start a call",
  connecting: "Connecting…",
  live: "End the call",
  error: "Try again",
};

// The film reel spins while the call is live, and faster while the agent talks.
function Reel() {
  const holes = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    return { x: 100 + Math.cos(a) * 52, y: 100 + Math.sin(a) * 52 };
  });
  return (
    <svg className="reel" viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="96" className="reel__rim" />
      <circle cx="100" cy="100" r="86" className="reel__film" />
      {Array.from({ length: 18 }, (_, i) => (
        <circle key={i} cx="100" cy="100" r={34 + i * 2.8} className="reel__wind" />
      ))}
      <circle cx="100" cy="100" r="80" className="reel__plate" />
      {holes.map((h, i) => (
        <circle key={i} cx={h.x} cy={h.y} r="19" className="reel__hole" />
      ))}
      <circle cx="100" cy="100" r="15" className="reel__hub" />
      <rect x="96" y="86" width="8" height="10" rx="2" className="reel__key" />
    </svg>
  );
}

export default function Call({ onLive }: { onLive?: (live: boolean) => void }) {
  const [state, setState] = useState<State>("idle");
  const [status, setStatus] = useState("Uses your microphone. Nothing is recorded on this site.");
  const [speaking, setSpeaking] = useState(false);
  const room = useRef<Room | null>(null);
  const audio = useRef<HTMLMediaElement[]>([]);

  useEffect(() => onLive?.(state === "live" || state === "connecting"), [state, onLive]);

  const cleanup = () => {
    audio.current.forEach((el) => el.remove());
    audio.current = [];
    setSpeaking(false);
  };

  const end = () => {
    room.current?.disconnect();
    room.current = null;
    cleanup();
    setState("idle");
    setStatus("Call ended. Start another whenever you like.");
  };

  useEffect(
    () => () => {
      room.current?.disconnect();
    },
    [],
  );

  const start = async () => {
    if (state === "live" || state === "connecting") return end();
    setState("connecting");
    setStatus("Waking up the agent. This takes a few seconds.");
    try {
      const res = await fetch("/api/agentic-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: "portfolio-v3" }),
      });
      if (!res.ok) throw new Error(`The call service answered ${res.status}.`);
      const data = await res.json();
      if (!data?.url || !data?.token) throw new Error("The call service sent an incomplete answer.");

      const lk = await import("livekit-client");
      const r = new lk.Room({ adaptiveStream: true, dynacast: true });
      r.on(lk.RoomEvent.TrackSubscribed, (track) => {
        if (track.kind !== lk.Track.Kind.Audio) return;
        const el = track.attach();
        el.autoplay = true;
        document.body.appendChild(el);
        el.play().catch(() => {});
        audio.current.push(el);
        setStatus("Connected. Say hello.");
      });
      r.on(lk.RoomEvent.ActiveSpeakersChanged, (speakers) => {
        setSpeaking(speakers.some((s) => s.identity !== r.localParticipant.identity));
      });
      r.on(lk.RoomEvent.Disconnected, () => {
        cleanup();
        room.current = null;
        setState("idle");
        setStatus("Call ended. Start another whenever you like.");
      });
      await r.connect(data.url, data.token);
      await r.localParticipant.setMicrophoneEnabled(true);
      room.current = r;
      setState("live");
      setStatus("Connected. The agent will greet you in a moment.");
    } catch (err) {
      cleanup();
      setState("error");
      const msg = err instanceof Error ? err.message : String(err);
      setStatus(
        /permission|NotAllowed/i.test(msg)
          ? "Microphone access was blocked. Allow it in your browser, then try again."
          : `The agent didn't pick up (${msg}). Email works every time.`,
      );
    }
  };

  return (
    <div className={`call call--${state}${speaking ? " call--speaking" : ""}`}>
      <button className="call__button" type="button" onClick={start} aria-describedby="call-status">
        <Reel />
        <span className="call__label">{label[state]}</span>
      </button>
      <p id="call-status" className="call__status" role="status" aria-live="polite">
        {status}
      </p>
    </div>
  );
}
