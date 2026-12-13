// Tiny synthesiser for placeholder sound effects (no audio files needed).
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;

export function unlockAudio() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.35;
  return muted;
}

function tone(type: OscillatorType, f0: number, f1: number, dur: number, vol = 0.5, delay = 0) {
  if (!ctx || !master || muted) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur: number, vol = 0.4, cutoff = 1200) {
  if (!ctx || !master || muted) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = cutoff;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start();
}

export const sfx = {
  shoot: () => tone('square', 880, 220, 0.07, 0.12),
  hit: () => tone('sawtooth', 300, 80, 0.08, 0.15),
  splat: () => { noise(0.18, 0.3, 900); tone('sine', 160, 50, 0.15, 0.3); },
  podDie: () => { noise(0.5, 0.5, 600); tone('sawtooth', 120, 30, 0.5, 0.3); },
  hurt: () => tone('square', 160, 90, 0.15, 0.2),
  spit: () => tone('sine', 500, 900, 0.12, 0.15),
  pickup: () => { tone('square', 660, 660, 0.06, 0.15); tone('square', 990, 990, 0.08, 0.15, 0.06); },
  key: () => [523, 659, 784].forEach((f, i) => tone('triangle', f, f, 0.1, 0.25, i * 0.07)),
  door: () => { noise(0.35, 0.35, 400); tone('sawtooth', 90, 60, 0.35, 0.15); },
  thump: () => { noise(0.14, 0.45, 260); tone('sine', 70, 40, 0.14, 0.35); },
  tick: () => tone('square', 1200, 1200, 0.03, 0.08),
  upgrade: () => [523, 784, 1047].forEach((f, i) => tone('square', f, f * 1.01, 0.09, 0.18, i * 0.06)),
  denied: () => tone('square', 140, 140, 0.2, 0.15),
  emp: () => { tone('sine', 1400, 60, 0.7, 0.5); noise(0.6, 0.4, 3000); },
  lift: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.14, 0.25, i * 0.09)),
  alarm: () => tone('sawtooth', 440, 330, 0.25, 0.08),
  die: () => [400, 300, 200, 100].forEach((f, i) => tone('sawtooth', f, f * 0.8, 0.25, 0.25, i * 0.2)),
};
