"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { boing, drumroll, gavel, jingle, prefersReducedMotion, stamp } from "@/lib/sfx";

type Phase = "idle" | "court" | "play" | "done";

/**
 * Courtroom reveal for Santa's ruling: "All rise" curtain with drumroll → gavel slam + shake →
 * GUILTY stamp (boing) → the ruling rises in → signature writes itself → seal stamps (jingle).
 * Plays once per verdict per browser session; Skip is always available; reduced motion skips it.
 */
export function VerdictReveal({ verdictId, children }: { verdictId: string; children: React.ReactNode }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const key = `jbc-reveal-${verdictId}`;

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(key) === "1";
    } catch {}
    const markSeen = () => {
      try {
        sessionStorage.setItem(key, "1");
      } catch {}
    };
    const run = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));
    if (seen || prefersReducedMotion()) {
      run(() => setPhase("done"), 0);
      return;
    }
    run(() => setPhase("court"), 0);
    drumroll(1.2, 0.05);
    gavel(1.25);
    run(() => {
      markSeen(); // only once it has really played (dev StrictMode runs effects twice)
      setPhase("play");
    }, 1450);
    boing(1.55);
    stamp(2.9);
    jingle(3.05);
    run(() => setPhase("done"), 4600);
    const t = timers.current;
    return () => t.forEach(clearTimeout);
  }, [key]);

  const skip = () => {
    timers.current.forEach(clearTimeout);
    try {
      sessionStorage.setItem(key, "1");
    } catch {}
    setPhase("done");
  };

  return (
    <div className="reveal" data-phase={phase}>
      {phase === "court" &&
        createPortal(
        <div className="all-rise" role="dialog" aria-label="Court is in session">
          <div className="all-rise-inner">
            <div className="gavel-swing" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/art/gavel.png" alt="" />
            </div>
            <p className="all-rise-title">All rise.</p>
            <p className="all-rise-sub">The North Pole Pet Court is now in session.</p>
          </div>
          <button type="button" className="all-rise-skip" onClick={skip}>
            Skip
          </button>
        </div>,
          document.body,
        )}
      {children}
    </div>
  );
}
