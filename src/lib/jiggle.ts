"use client";

import { boing, gavel, jingle, meow, pop, prefersReducedMotion, stamp, thunk, whoopPop, whoosh } from "./sfx";

/**
 * Spring-driven "jiggles" for the court's illustrations. Each kind has its own motion and sound.
 * Motion is a damped spring (x(t) = A·e^(−ζωt)·cos(ω_d·t)) sampled into Web Animations keyframes.
 */
export type JiggleKind = "gavel" | "cat" | "paw" | "gift" | "cheese" | "fridge" | "seal" | "photo";

function spring(amplitude: number, freqHz: number, damping: number, ms: number, frames = 60) {
  const w = 2 * Math.PI * freqHz;
  const wd = w * Math.sqrt(1 - Math.min(0.99, damping) ** 2);
  return Array.from({ length: frames + 1 }, (_, i) => {
    const t = (i / frames) * (ms / 1000);
    return amplitude * Math.exp(-damping * w * t) * Math.cos(wd * t);
  });
}

const RECIPES: Record<JiggleKind, { origin: string; ms: number; frame: (v: number, i: number, n: number) => string; sound: () => void }> = {
  gavel: {
    origin: "85% 85%",
    ms: 900,
    frame: (v) => `rotate(${-v}deg)`,
    sound: () => gavel(),
  },
  cat: {
    origin: "50% 100%",
    ms: 800,
    frame: (v) => `rotate(${v * 0.6}deg) scale(${1 + Math.abs(v) / 120}, ${1 - Math.abs(v) / 160})`,
    sound: () => meow(),
  },
  paw: {
    origin: "50% 100%",
    ms: 1100,
    frame: (v) => `rotate(${v}deg)`,
    sound: () => [0, 0.12].forEach((d) => pop(d)),
  },
  gift: {
    origin: "50% 100%",
    ms: 1000,
    frame: (v) => `translateY(${-Math.abs(v)}px) rotate(${v / 4}deg)`,
    sound: () => {
      whoopPop();
      jingle(0.25);
    },
  },
  cheese: {
    origin: "50% 100%",
    ms: 900,
    frame: (v) => `scale(${1 + v / 100}, ${1 - v / 100})`,
    sound: () => boing(),
  },
  fridge: {
    origin: "50% 100%",
    ms: 600,
    frame: (v) => `translateX(${v}px) rotate(${v / 4}deg)`,
    sound: () => thunk(),
  },
  seal: {
    // Two full spins that overshoot and settle on 720° (spring amplitude 720 → 0), lifting as it spins.
    origin: "50% 50%",
    ms: 2200,
    frame: (v, i, n) => `rotate(${720 - v}deg) scale(${1 + 0.14 * Math.sin(Math.PI * Math.min(1, (i / n) * 1.6))})`,
    sound: () => {
      whoosh();
      whoosh(0.2);
      stamp(0.45); // first pass through 720°
    },
  },
  photo: {
    origin: "50% 100%",
    ms: 900,
    frame: (v) => `scale(${1 + v / 260}, ${1 - v / 260})`,
    sound: () => boing(),
  },
};

const PARAMS: Record<JiggleKind, [number, number, number]> = {
  // amplitude, frequency (Hz), damping ratio
  gavel: [34, 3.2, 0.22],
  cat: [12, 5.5, 0.18],
  paw: [22, 3.6, 0.15],
  gift: [26, 3, 0.22],
  cheese: [16, 4.2, 0.2],
  fridge: [7, 9, 0.12],
  seal: [720, 0.8, 0.72],
  photo: [18, 3.6, 0.2],
};

const running = new WeakMap<Element, Animation>();

/** Play a kind's sound and spring motion on an element. */
export function jiggle(el: HTMLElement, kind: JiggleKind) {
  const r = RECIPES[kind];
  r.sound();
  if (prefersReducedMotion() || !el.animate) return;
  running.get(el)?.cancel();
  const [a, f, z] = PARAMS[kind];
  const values = spring(a, f, z, r.ms);
  values[values.length - 1] = 0; // land exactly at rest, no snap
  const n = values.length - 1;
  const anim = el.animate(
    values.map((v, i) => ({ transform: r.frame(v, i, n), transformOrigin: r.origin })),
    { duration: r.ms, easing: "linear" },
  );
  running.set(el, anim);
}

/** Map an illustration file to its jiggle. */
export function kindForArt(src: string): JiggleKind {
  if (src.includes("gavel")) return "gavel";
  if (src.includes("cat")) return "cat";
  if (src.includes("paw")) return "paw";
  if (src.includes("gift")) return "gift";
  if (src.includes("fridge")) return "fridge";
  return "cheese";
}
