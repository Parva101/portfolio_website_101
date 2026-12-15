import { useEffect, useRef, useState } from "react";
import type { Room } from "livekit-client";

type State = "idle" | "connecting" | "live" | "error";

const label: Record<State, string> = {
  idle: "Start a call",
  connecting: "Connecting…",
  live: "End the call",
  error: "Try again",
};

const DIV_X = 10;
const DIV_Y = 8;
const SPAN = 1024; // samples across the screen
const CH1 = "#f5b83d";
const CH2 = "#53d0f2";

type Chans = { ctx: AudioContext | null; you: AnalyserNode | null; agent: AnalyserNode | null };

const dbfs = (a: Float32Array) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * a[i];
  const rms = Math.sqrt(s / a.length);
  return rms > 1e-5 ? 20 * Math.log10(rms) : -Infinity;
};

// Find a rising zero crossing so the trace holds still, like a scope's trigger.
const trigger = (a: Float32Array) => {
  for (let i = 1; i < a.length - SPAN; i++) if (a[i - 1] < 0 && a[i] >= 0) return i;
  return 0;
};

export default function Scope({ reducedMotion }: { reducedMotion: boolean }) {
  const [state, setState] = useState<State>("idle");
  const [status, setStatus] = useState("Uses your microphone. Nothing is recorded on this site.");
  const [speaking, setSpeaking] = useState(false);
  const [levels, setLevels] = useState<[number, number]>([-Infinity, -Infinity]);
  const [msPerDiv, setMsPerDiv] = useState(2.1);
  const room = useRef<Room | null>(null);
  const audio = useRef<HTMLMediaElement[]>([]);
  const chans = useRef<Chans>({ ctx: null, you: null, agent: null });
  const grid = useRef<HTMLCanvasElement>(null);
  const trace = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const motion = useRef(!reducedMotion);
  motion.current = !reducedMotion;

  const cleanup = () => {
    audio.current.forEach((el) => el.remove());
    audio.current = [];
    chans.current.ctx?.close().catch(() => {});
    chans.current = { ctx: null, you: null, agent: null };
    setSpeaking(false);
    setLevels([-Infinity, -Infinity]);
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
      chans.current.ctx?.close().catch(() => {});
    },
    [],
  );

  const start = async () => {
    if (state === "live" || state === "connecting") return end();
    setState("connecting");
    setStatus("Waking up the agent. This takes a few seconds.");
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      await ctx.resume().catch(() => {});
      const analyser = () => {
        const a = ctx.createAnalyser();
        a.fftSize = 2048;
        a.smoothingTimeConstant = 0;
        return a;
      };
      chans.current = { ctx, you: analyser(), agent: analyser() };
      setMsPerDiv(((SPAN / ctx.sampleRate) * 1000) / DIV_X);

      const res = await fetch("/api/agentic-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: "portfolio-v4" }),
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
        const c = chans.current;
        if (c.ctx && c.agent) c.ctx.createMediaStreamSource(new MediaStream([track.mediaStreamTrack])).connect(c.agent);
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
      const mic = r.localParticipant.getTrackPublication(lk.Track.Source.Microphone)?.track?.mediaStreamTrack;
      const c = chans.current;
      if (mic && c.ctx && c.you) c.ctx.createMediaStreamSource(new MediaStream([mic])).connect(c.you);
      room.current = r;
      setState("live");
      setStatus("Connected. The agent will greet you in a moment.");
    } catch (err) {
      room.current?.disconnect();
      room.current = null;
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

  // The screen: a static graticule underneath, phosphor traces on top.
  useEffect(() => {
    const g = grid.current!;
    const tr = trace.current!;
    const host = box.current!;
    const gc = g.getContext("2d")!;
    const tc = tr.getContext("2d")!;
    let w = 1;
    let h = 1;
    let dpr = 1;
    const size = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = host.clientWidth;
      h = host.clientHeight;
      for (const c of [g, tr]) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      gc.setTransform(dpr, 0, 0, dpr, 0, 0);
      tc.setTransform(dpr, 0, 0, dpr, 0, 0);
      gc.clearRect(0, 0, w, h);
      gc.strokeStyle = "rgba(170, 196, 230, 0.13)";
      gc.lineWidth = 1;
      for (let i = 0; i <= DIV_X; i++) {
        const x = Math.round((i / DIV_X) * (w - 1)) + 0.5;
        gc.beginPath();
        gc.moveTo(x, 0);
        gc.lineTo(x, h);
        gc.stroke();
      }
      for (let j = 0; j <= DIV_Y; j++) {
        const y = Math.round((j / DIV_Y) * (h - 1)) + 0.5;
        gc.beginPath();
        gc.moveTo(0, y);
        gc.lineTo(w, y);
        gc.stroke();
      }
      // Minor ticks on the centre axes.
      gc.strokeStyle = "rgba(170, 196, 230, 0.28)";
      for (let i = 0; i <= DIV_X * 5; i++) {
        const x = (i / (DIV_X * 5)) * w;
        gc.beginPath();
        gc.moveTo(x, h / 2 - 3);
        gc.lineTo(x, h / 2 + 3);
        gc.stroke();
      }
      for (let j = 0; j <= DIV_Y * 5; j++) {
        const y = (j / (DIV_Y * 5)) * h;
        gc.beginPath();
        gc.moveTo(w / 2 - 3, y);
        gc.lineTo(w / 2 + 3, y);
        gc.stroke();
      }
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(host);

    const buf = new Float32Array(2048);
    const noise = new Float32Array(SPAN);
    let visible = false;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(host);
    let raf = 0;
    let lastLevels = 0;
    const lv: [number, number] = [-Infinity, -Infinity];

    const drawTrace = (data: Float32Array, start: number, center: number, color: string, gain: number) => {
      tc.strokeStyle = color;
      tc.lineWidth = 1.6;
      tc.shadowColor = color;
      tc.shadowBlur = 8;
      tc.beginPath();
      for (let i = 0; i < SPAN; i++) {
        const x = (i / (SPAN - 1)) * w;
        const y = center - data[start + i] * gain;
        if (i) tc.lineTo(x, y);
        else tc.moveTo(x, y);
      }
      tc.stroke();
      tc.shadowBlur = 0;
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible) return;
      // Phosphor persistence: fade the last frame instead of clearing it.
      tc.globalCompositeOperation = "destination-out";
      tc.fillStyle = motion.current ? "rgba(0,0,0,0.42)" : "rgba(0,0,0,1)";
      tc.fillRect(0, 0, w, h);
      tc.globalCompositeOperation = "source-over";
      const div = h / DIV_Y;
      const gain = div * 6;
      const c = chans.current;
      const chans2: [AnalyserNode | null, number, string][] = [
        [c.you, h / 2 - div * 1.8, CH1],
        [c.agent, h / 2 + div * 1.8, CH2],
      ];
      chans2.forEach(([a, center, color], k) => {
        if (a) {
          a.getFloatTimeDomainData(buf);
          drawTrace(buf, trigger(buf), center, color, gain);
          lv[k] = dbfs(buf);
        } else {
          const t = now / 1000;
          for (let i = 0; i < SPAN; i++) noise[i] = (Math.random() - 0.5) * 0.004 + (motion.current ? Math.sin(i * 0.05 + t * 3 + k) * 0.0015 : 0);
          drawTrace(noise, 0, center, color, gain);
        }
      });
      if (now - lastLevels > 250) {
        lastLevels = now;
        setLevels([lv[0], lv[1]]);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  const fmt = (v: number) => (Number.isFinite(v) ? `${v.toFixed(0)} dBFS` : "no signal");
  const live = state === "live";

  return (
    <div className={`scope scope--${state}${speaking ? " scope--speaking" : ""}`}>
      <div className="scope__screen" ref={box}>
        <canvas ref={grid} className="scope__grid" aria-hidden="true" />
        <canvas ref={trace} className="scope__trace" aria-hidden="true" />
        <div className="scope__hud" aria-hidden="true">
          <span className="scope__ch scope__ch--1">
            CH1 You <b>{live ? fmt(levels[0]) : "standby"}</b>
          </span>
          <span className="scope__ch scope__ch--2">
            CH2 PS-1 <b>{live ? fmt(levels[1]) : "standby"}</b>
          </span>
          <span className="scope__time">{msPerDiv.toFixed(1)} ms/div</span>
          <span className="scope__mode">{live ? (speaking ? "PS-1 talking" : "Listening") : state === "connecting" ? "Arming" : "Stopped"}</span>
        </div>
      </div>
      <div className="scope__panel">
        <button className="scope__run" type="button" onClick={start} aria-describedby="call-status">
          <span className="scope__lamp" aria-hidden="true" />
          {label[state]}
        </button>
        <p id="call-status" className="scope__status" role="status" aria-live="polite">
          {status}
        </p>
      </div>
    </div>
  );
}
