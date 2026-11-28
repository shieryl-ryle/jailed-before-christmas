"use client";

/**
 * Tiny synthesized courtroom sound kit (Web Audio, no audio files).
 * Sounds only play after a user gesture and when the visitor hasn't muted them.
 */
type Ctx = AudioContext;
let ctx: Ctx | null = null;
const KEY = "jbc-sound";

export function soundOn() {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}
export function setSoundOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {}
  window.dispatchEvent(new CustomEvent("jbc-sound", { detail: on }));
}
export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

function audio(): Ctx | null {
  if (typeof window === "undefined" || !soundOn()) return null;
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function env(c: Ctx, g: GainNode, t: number, peak: number, attack: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function noise(c: Ctx, seconds: number) {
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  return src;
}

/** Rubber stamp: short low thud + papery click. */
export function stamp(delay = 0) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(60, t + 0.12);
  env(c, g, t, 0.5, 0.004, 0.16);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + 0.25);
  const n = noise(c, 0.06);
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 2200;
  const ng = c.createGain();
  env(c, ng, t, 0.25, 0.002, 0.05);
  n.connect(f).connect(ng).connect(c.destination);
  n.start(t);
}

/** Gavel: two woody knocks. */
export function gavel(delay = 0) {
  const c = audio();
  if (!c) return;
  [0, 0.16].forEach((dt, i) => {
    const t = c.currentTime + delay + dt;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(i ? 210 : 240, t);
    o.frequency.exponentialRampToValueAtTime(90, t + 0.09);
    env(c, g, t, 0.7, 0.002, 0.14);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + 0.2);
  });
}

/** Snare-ish drumroll that swells for `seconds`. */
export function drumroll(seconds = 1.2, delay = 0) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + delay;
  const n = noise(c, seconds + 0.1);
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 1800;
  f.Q.value = 0.8;
  const g = c.createGain();
  const lfo = c.createOscillator();
  const lfoGain = c.createGain();
  lfo.frequency.value = 22;
  lfoGain.gain.value = 0.05;
  lfo.connect(lfoGain).connect(g.gain);
  g.gain.setValueAtTime(0.02, t);
  g.gain.linearRampToValueAtTime(0.16, t + seconds);
  g.gain.linearRampToValueAtTime(0.0001, t + seconds + 0.08);
  n.connect(f).connect(g).connect(c.destination);
  n.start(t);
  lfo.start(t);
  n.stop(t + seconds + 0.1);
  lfo.stop(t + seconds + 0.1);
}

/** Cartoon spring "boing" (matches the trial film). */
export function boing(delay = 0) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const vib = c.createOscillator();
  const vibGain = c.createGain();
  const g = c.createGain();
  o.type = "sine";
  o.frequency.value = 260;
  vib.frequency.value = 11;
  vibGain.gain.setValueAtTime(90, t);
  vibGain.gain.exponentialRampToValueAtTime(1, t + 0.8);
  vib.connect(vibGain).connect(o.frequency);
  env(c, g, t, 0.35, 0.01, 0.8);
  o.connect(g).connect(c.destination);
  o.start(t);
  vib.start(t);
  o.stop(t + 0.9);
  vib.stop(t + 0.9);
}

/** Sleigh-bell shake (matches the trial film). */
export function jingle(delay = 0) {
  const c = audio();
  if (!c) return;
  for (let k = 0; k < 6; k++) {
    const t = c.currentTime + delay + k * 0.13;
    [2637, 3136, 3951].forEach((freq, i) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = "sine";
      o.frequency.value = freq * (1 + Math.random() * 0.01);
      env(c, g, t, 0.06 / (i + 1) * Math.exp(-k * 0.25), 0.003, 0.12);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + 0.16);
    });
  }
}

/** Soft UI tick for taps: a short woody click with a hint of paper. */
export function tick() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(1150, t);
  o.frequency.exponentialRampToValueAtTime(520, t + 0.035);
  env(c, g, t, 0.09, 0.001, 0.045);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + 0.07);
  const n = noise(c, 0.02);
  const f = c.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = 3500;
  const ng = c.createGain();
  env(c, ng, t, 0.04, 0.001, 0.015);
  n.connect(f).connect(ng).connect(c.destination);
  n.start(t);
}

/** Paw "pop" for clemency. */
export function pop(delay = 0) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(420, t);
  o.frequency.exponentialRampToValueAtTime(980, t + 0.08);
  env(c, g, t, 0.2, 0.004, 0.1);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + 0.15);
}

/** Cat: a short two-tone "mrrow" with vibrato. */
export function meow(delay = 0) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const vib = c.createOscillator();
  const vg = c.createGain();
  const f = c.createBiquadFilter();
  const g = c.createGain();
  o.type = "sawtooth";
  o.frequency.setValueAtTime(520, t);
  o.frequency.linearRampToValueAtTime(760, t + 0.12);
  o.frequency.exponentialRampToValueAtTime(430, t + 0.42);
  vib.frequency.value = 7;
  vg.gain.value = 18;
  vib.connect(vg).connect(o.frequency);
  f.type = "bandpass";
  f.frequency.value = 1300;
  f.Q.value = 2.5;
  env(c, g, t, 0.18, 0.04, 0.4);
  o.connect(f).connect(g).connect(c.destination);
  o.start(t);
  vib.start(t);
  o.stop(t + 0.5);
  vib.stop(t + 0.5);
}

/** Fridge door: low rubbery thunk plus a rattle of jars. */
export function thunk(delay = 0) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(95, t);
  o.frequency.exponentialRampToValueAtTime(48, t + 0.18);
  env(c, g, t, 0.6, 0.003, 0.22);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + 0.3);
  [0.07, 0.11, 0.16].forEach((dt, i) => {
    const b = c.createOscillator();
    const bg = c.createGain();
    b.type = "triangle";
    b.frequency.value = 1900 + i * 430;
    env(c, bg, t + dt, 0.05, 0.001, 0.06);
    b.connect(bg).connect(c.destination);
    b.start(t + dt);
    b.stop(t + dt + 0.08);
  });
}

/** Gift lid: a rising whoop then a pop. */
export function whoopPop(delay = 0) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(300, t);
  o.frequency.exponentialRampToValueAtTime(1100, t + 0.18);
  env(c, g, t, 0.16, 0.01, 0.2);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + 0.25);
  pop(delay + 0.2);
}

/** Quick airy whoosh (for spins). */
export function whoosh(delay = 0) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + delay;
  const n = noise(c, 0.4);
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(600, t);
  f.frequency.exponentialRampToValueAtTime(3200, t + 0.32);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.12, t + 0.12);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
  n.connect(f).connect(g).connect(c.destination);
  n.start(t);
  n.stop(t + 0.4);
}
