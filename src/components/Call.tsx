import { useEffect, useRef, useState } from "react";
import type { Room } from "livekit-client";

type State = "idle" | "connecting" | "live" | "error";

const label: Record<State, string> = {
  idle: "Start a call",
  connecting: "Connecting…",
  live: "End call",
  error: "Try again",
};

export default function Call() {
  const [state, setState] = useState<State>("idle");
  const [status, setStatus] = useState("Uses your microphone. Nothing is recorded on this site.");
  const [speaking, setSpeaking] = useState(false);
  const room = useRef<Room | null>(null);
  const audio = useRef<HTMLMediaElement[]>([]);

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

  useEffect(() => () => {
    room.current?.disconnect();
  }, []);

  const start = async () => {
    if (state === "live" || state === "connecting") return end();
    setState("connecting");
    setStatus("Waking up the agent. This takes a few seconds.");
    try {
      const res = await fetch("/api/agentic-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: "portfolio-v2" }),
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
        <span className="call__rings" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="call__label">{label[state]}</span>
      </button>
      <p id="call-status" className="call__status" role="status" aria-live="polite">
        {status}
      </p>
    </div>
  );
}
