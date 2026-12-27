// Every sound is synthesized. Off until the visitor asks for it.
let ctx: AudioContext | null = null;
let master: GainNode, hum: GainNode;
let on = false, mains = true;
export const soundOn = () => on;

function boot() {
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  hum = ctx.createGain();
  hum.gain.value = 0;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = 230;
  for (const [hz, g] of [[60, 0.5], [120, 0.32], [181, 0.09]]) {
    const o = ctx.createOscillator(), a = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = hz; a.gain.value = g;
    o.connect(a).connect(f); o.start();
  }
  f.connect(hum).connect(master);
}
export async function setSound(next: boolean) {
  on = next;
  if (on && !ctx) boot();
  if (!ctx) return;
  if (on) await ctx.resume();
  master.gain.setTargetAtTime(on ? 0.6 : 0, ctx.currentTime, 0.05);
  hum.gain.setTargetAtTime(mains ? 0.05 : 0, ctx.currentTime, 0.2);
}
export function setHum(v: boolean) {
  mains = v;
  if (ctx) hum.gain.setTargetAtTime(v ? 0.05 : 0, ctx.currentTime, v ? 0.5 : 0.06);
}
function noise(dur: number, hz: number, q: number, gain: number, when = 0, type: BiquadFilterType = 'bandpass') {
  if (!on || !ctx) return;
  const n = Math.ceil(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b; f.type = type; f.frequency.value = hz; f.Q.value = q; g.gain.value = gain;
  s.connect(f).connect(g).connect(master); s.start(ctx.currentTime + when);
}
function tone(hz: number, to: number, dur: number, gain: number, type: OscillatorType = 'sine', when = 0) {
  if (!on || !ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + when;
  o.type = type; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur);
}
let lastFlap = 0;
export const sfx = {
  key: () => { noise(0.05, 2400 + Math.random() * 900, 1.2, 0.5); noise(0.05, 320, 1, 0.5); },
  click: () => noise(0.04, 1700, 2, 0.6),
  yank: () => { noise(0.14, 700, 0.7, 1.6); tone(620, 28, 0.9, 0.35, 'sawtooth'); tone(90, 34, 0.35, 0.8); },
  plug: () => { noise(0.08, 1200, 1, 1.4); tone(70, 60, 0.18, 0.9); tone(45, 240, 1.1, 0.1, 'sawtooth', 0.1); },
  relay: (w = 0) => { noise(0.03, 2600, 2, 0.8, w); noise(0.05, 420, 1, 0.7, w); },
  flap: () => { const n = performance.now(); if (n - lastFlap < 24) return; lastFlap = n; noise(0.025, 1500 + Math.random() * 900, 1.5, 0.28); },
  puck: (hard: number) => { noise(0.07, 900 + hard * 120, 1.2, Math.min(1.4, 0.25 + hard * 0.16)); tone(190, 90, 0.08, Math.min(0.5, hard * 0.07)); },
  horn: () => { for (const h of [233, 294, 349]) tone(h, h * 0.99, 1.1, 0.12, 'sawtooth'); },
  chirp: (up = true) => { tone(up ? 560 : 420, up ? 980 : 260, 0.12, 0.12, 'square'); tone(up ? 760 : 330, up ? 1240 : 210, 0.1, 0.08, 'square', 0.1); },
  good: () => { tone(523, 523, 0.18, 0.18, 'triangle'); tone(784, 784, 0.35, 0.18, 'triangle', 0.13); },
  bad: () => { tone(262, 247, 0.22, 0.2, 'triangle'); tone(196, 175, 0.45, 0.2, 'triangle', 0.18); },
};
