// A projector running, synthesized: motor hum, the shutter's 24 clicks a
// second and a little hiss. Nothing is downloaded; it only plays when asked.

export type Projector = { stop: () => void };

export function startProjector(): Projector {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  const rate = ctx.sampleRate;
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);

  // Motor hum.
  const hum = ctx.createOscillator();
  hum.type = "sawtooth";
  hum.frequency.value = 48;
  const humLow = ctx.createBiquadFilter();
  humLow.type = "lowpass";
  humLow.frequency.value = 160;
  const humGain = ctx.createGain();
  humGain.gain.value = 0.06;
  hum.connect(humLow).connect(humGain).connect(master);

  // Shutter clatter: one second of 24 short, slightly uneven clicks, looped.
  const clicks = ctx.createBuffer(1, rate, rate);
  const data = clicks.getChannelData(0);
  for (let k = 0; k < 24; k++) {
    const at = Math.floor((k / 24) * rate + (Math.random() - 0.5) * rate * 0.002);
    const amp = 0.55 + Math.random() * 0.45;
    const len = Math.floor(rate * 0.007);
    for (let i = 0; i < len && at + i < rate; i++) {
      data[at + i] += (Math.random() * 2 - 1) * amp * Math.exp(-i / (len / 4));
    }
  }
  const clatter = ctx.createBufferSource();
  clatter.buffer = clicks;
  clatter.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 1900;
  band.Q.value = 0.9;
  const clatterGain = ctx.createGain();
  clatterGain.gain.value = 0.16;
  clatter.connect(band).connect(clatterGain).connect(master);

  // Hiss.
  const noise = ctx.createBuffer(1, rate * 2, rate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const hiss = ctx.createBufferSource();
  hiss.buffer = noise;
  hiss.loop = true;
  const high = ctx.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = 5000;
  const hissGain = ctx.createGain();
  hissGain.gain.value = 0.012;
  hiss.connect(high).connect(hissGain).connect(master);

  hum.start();
  clatter.start();
  hiss.start();
  master.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 0.8);

  return {
    stop() {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0, now + 0.4);
      setTimeout(() => void ctx.close(), 500);
    },
  };
}
