"use client";

import { useEffect, useState } from "react";
import { pop, prefersReducedMotion } from "@/lib/sfx";
import { PawGlyph } from "./marks";

function useCountUp(target: number, ms = 900) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (prefersReducedMotion()) {
      const id = requestAnimationFrame(() => setN(target));
      return () => cancelAnimationFrame(id);
    }
    const t0 = performance.now();
    let id = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setN(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [target, ms]);
  return n;
}

/** Live jury tally: numbers count up, the bar fills, paw confetti when your clemency vote lands. */
export function JuryTally({ clemency, uphold, total, clemencyPct, upholdPct, mine, caseNo }: {
  clemency: number;
  uphold: number;
  total: number;
  clemencyPct: number;
  upholdPct: number;
  mine: "clemency" | "uphold";
  caseNo: string;
}) {
  const lead = clemency >= uphold;
  const pct = useCountUp(lead ? clemencyPct : upholdPct);
  const c = useCountUp(clemency);
  const u = useCountUp(uphold);
  const tot = useCountUp(total);
  const [grown, setGrown] = useState(false);
  const [confetti, setConfetti] = useState<number[]>([]);

  useEffect(() => {
    const id = requestAnimationFrame(() => setGrown(true));
    const k = `jbc-voted-${caseNo}`;
    let first = false;
    try {
      first = sessionStorage.getItem(k) !== "1";
    } catch {}
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (first && mine === "clemency" && !prefersReducedMotion()) {
      timer = setTimeout(() => {
        try {
          sessionStorage.setItem(k, "1"); // mark only once it really plays (dev StrictMode runs effects twice)
        } catch {}
        setConfetti(Array.from({ length: 26 }, (_, i) => i));
        [0, 0.08, 0.16].forEach((d) => pop(d));
      }, 350);
    }
    return () => {
      cancelAnimationFrame(id);
      if (timer) clearTimeout(timer);
    };
  }, [caseNo, mine]);

  return (
    <>
      <p className="big-pct" aria-label={`${lead ? clemencyPct : upholdPct} percent ${lead ? "for clemency" : "to uphold"}`}>
        <span aria-hidden="true">{pct}</span>
        <small aria-hidden="true">%</small>
      </p>
      <p className="it-serif" style={{ fontSize: 34, margin: "2px 0 0", lineHeight: 1 }}>{lead ? "for clemency" : "to uphold"}</p>
      <div className="tallybar" aria-hidden="true">
        <span className="c" style={{ width: grown ? `${clemencyPct}%` : 0 }} />
        <span className="u" style={{ width: grown ? `${upholdPct}%` : 0 }} />
      </div>
      <div className="legend">
        <span><i style={{ background: "var(--green)" }} />Clemency</span>
        <span><b>{c}</b> <span className="muted">· {clemencyPct}%</span></span>
      </div>
      <div className="legend">
        <span><i style={{ background: "var(--red-bright)" }} />Uphold</span>
        <span><b>{u}</b> <span className="muted">· {upholdPct}%</span></span>
      </div>
      <div className="legend" style={{ borderTop: "1px solid var(--rule)", marginTop: 6, paddingTop: 14 }}>
        <b>Total jury votes</b>
        <b>{tot}</b>
      </div>
      <span className="sr-only">
        {clemency} for clemency, {uphold} to uphold, {total} votes in total.
      </span>
      {confetti.length > 0 && (
        <div className="paw-confetti" aria-hidden="true">
          {confetti.map((i) => (
            <span
              key={i}
              style={{
                left: `${(i * 37) % 100}%`,
                animationDelay: `${(i % 9) * 0.07}s`,
                animationDuration: `${1.6 + (i % 5) * 0.25}s`,
                transform: `rotate(${(i * 47) % 360}deg)`,
                color: i % 3 ? "var(--green)" : "var(--red)",
              }}
            >
              <PawGlyph width={22 + (i % 4) * 4} height={22 + (i % 4) * 4} />
            </span>
          ))}
        </div>
      )}
    </>
  );
}
