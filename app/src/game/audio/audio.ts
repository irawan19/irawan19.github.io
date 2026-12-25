/** All sound is synthesised, so there is nothing to download. Silent until the visitor turns it on. */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let enabled = false;

function init() {
  if (ctx) return;
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const d = noise.getChannelData(0);
  let b = 0;
  for (let i = 0; i < d.length; i++) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.12; d[i] = b; }

  const loop = (freq: number, q: number, gain: number, lfoRate: number, depth: number) => {
    const src = ctx!.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const f = ctx!.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx!.createGain();
    g.gain.value = gain;
    const lfo = ctx!.createOscillator();
    lfo.frequency.value = lfoRate;
    const lg = ctx!.createGain();
    lg.gain.value = depth;
    lfo.connect(lg).connect(g.gain);
    lfo.start();
    src.connect(f).connect(g).connect(master!);
    src.start(0, Math.random() * 3);
  };
  loop(320, 0.5, 0.42, 0.09, 0.2); // surf
  loop(1500, 0.7, 0.07, 0.05, 0.04); // wind
  // slow city pad: a low open fifth with gentle detune
  for (const [f, g] of [[65.4, 0.05], [98, 0.035], [130.8, 0.022], [196.4, 0.012]] as const) {
    for (const det of [-4, 4]) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      o.detune.value = det;
      const a = ctx.createGain();
      a.gain.value = g;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.04 + f / 4000;
      const lg = ctx.createGain();
      lg.gain.value = g * 0.6;
      lfo.connect(lg).connect(a.gain);
      o.connect(a).connect(master);
      o.start();
      lfo.start();
    }
  }
}

export function setSound(on: boolean) {
  enabled = on;
  if (on) init();
  if (!ctx || !master) return;
  if (on) void ctx.resume();
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.35);
}

function tone(freq: number, to: number, len: number, gain: number, type: OscillatorType = 'sine', delay = 0) {
  if (!enabled || !ctx || !master) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + len + 0.05);
}

export const sfx = {
  click: () => tone(880, 1250, 0.09, 0.12),
  near: () => { tone(520, 640, 0.16, 0.07); tone(780, 960, 0.2, 0.05, 'sine', 0.07); },
  open: () => { tone(260, 780, 0.35, 0.12, 'triangle'); tone(1040, 1560, 0.4, 0.05, 'sine', 0.08); },
  close: () => tone(700, 260, 0.24, 0.09, 'triangle'),
  step: (run: boolean) => {
    if (!enabled || !ctx || !master || !noise) return;
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 480 + Math.random() * 260;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(run ? 0.34 : 0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    s.connect(f).connect(g).connect(master);
    s.start(t, Math.random() * 3, 0.13);
  },
};
