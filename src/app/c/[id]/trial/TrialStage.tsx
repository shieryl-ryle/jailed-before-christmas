"use client";

import { useEffect, useState } from "react";
import { FilmPlayer } from "@/components/FilmPlayer";

type Status = { status: string; progress: number; preview: string | null; poster: string | null; error: string | null };

export function TrialStage({ caseId, initial, title, captions, retry }: { caseId: string; initial: Status; title: string; captions?: string; retry: () => Promise<void> }) {
  const [s, setS] = useState<Status>(initial);
  useEffect(() => {
    if (s.status === "ready" || s.status === "failed") return;
    const t = setInterval(async () => {
      try {
        const r = await fetch(`/api/cases/${caseId}/render`, { cache: "no-store" });
        if (r.ok) setS(await r.json());
      } catch {}
    }, 1500);
    return () => clearInterval(t);
  }, [caseId, s.status]);

  if (s.status === "ready" && s.preview) {
    return <FilmPlayer src={s.preview} poster={s.poster ?? undefined} title={title} captions={captions} />;
  }
  if (s.status === "failed") {
    return (
      <div className="render-wait" role="alert">
        <div>
          <p className="kicker lime">Projector jam</p>
          <p style={{ margin: "0 0 16px" }}>The film snagged in the projector. Your verdict is safe.</p>
          <form action={retry}>
            <button className="btn lime compact" type="submit">Try rendering again</button>
          </form>
        </div>
      </div>
    );
  }
  const pct = Math.max(4, s.progress || 0);
  return (
    <div className="render-wait" aria-live="polite">
      <div style={{ width: "100%" }}>
        <p className="kicker lime">The court reporter is typing</p>
        <p style={{ margin: 0 }}>Cutting your photo, your clip and Santa&apos;s sentence into ten seconds.</p>
        <div className="meter" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: `${pct}%` }} />
        </div>
        <span className="mono small">{pct}%</span>
      </div>
    </div>
  );
}
