"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/** Midnight starting Christmas Day in the visitor's own time zone. */
function christmas(now: Date) {
  return new Date(now.getFullYear(), 11, 25, 0, 0, 0);
}

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return {
    d: Math.floor(s / 86400),
    h: Math.floor((s % 86400) / 3600),
    m: Math.floor((s % 3600) / 60),
    s: s % 60,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** True, gentle urgency: time left to get a dog sentenced before Christmas. Hidden after Christmas. */
export function ChristmasCountdown() {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setLeft(christmas(new Date()).getTime() - Date.now());
    const first = setTimeout(update, 0);
    const t = setInterval(update, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  if (left !== null && left <= 0) return null;
  const p = left === null ? null : parts(left);
  return (
    <div className="countdown" role="note">
      <span className="cd-long">Get your dog sentenced before Christmas</span>
      <span className="cd-short">Before Christmas:</span>
      <span className="countdown-time" aria-label={p ? `${p.d} days ${p.h} hours ${p.m} minutes left` : undefined}>
        {p ? (
          <>
            <b>{p.d}</b>d <b>{pad(p.h)}</b>h <b>{pad(p.m)}</b>m<span className="cd-sec"> <b>{pad(p.s)}</b>s</span> left
          </>
        ) : (
          " "
        )}
      </span>
      <Link href="/" className="countdown-cta">Start →</Link>
    </div>
  );
}
