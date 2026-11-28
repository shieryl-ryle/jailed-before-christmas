"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./marks";
import { CopyButton } from "./CopyButton";

type Variant = "video" | "story" | "post";
const ITEMS: Array<{ v: Variant; label: string; hint: string; type: string; ext: string }> = [
  { v: "video", label: "Share video", hint: "TikTok · Reels · Facebook", type: "video/mp4", ext: "mp4" },
  { v: "story", label: "Share story photo", hint: "Instagram & Facebook Stories · 9:16", type: "image/jpeg", ext: "jpg" },
  { v: "post", label: "Share post photo", hint: "Instagram & Facebook feed · 4:5", type: "image/jpeg", ext: "jpg" },
];

/**
 * Owner share kit. Files are fetched ahead of time because iOS only opens the share sheet if
 * navigator.share() runs directly inside the tap (no network wait in between).
 */
export function ShareKit({ caseId, dogName, caseNo, publicUrl, caption, initialStatus }: {
  caseId: string;
  dogName: string;
  caseNo: string;
  publicUrl: string;
  caption: string;
  initialStatus: string;
}) {
  const [status, setStatus] = useState(initialStatus);
  const files = useRef<Partial<Record<Variant, File>>>({});
  const [loaded, setLoaded] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const base = `/api/own/${caseId}/share`;
  const fileName = (v: Variant, ext: string) => `${dogName.replace(/[^A-Za-z0-9]+/g, "-")}-${caseNo}-${v}.${ext}`;

  useEffect(() => {
    if (status === "ready" || status === "failed" || status === "none") return;
    const t = setInterval(async () => {
      try {
        const r = await fetch(`${base}/status`, { cache: "no-store" });
        if (r.ok) setStatus((await r.json()).status);
      } catch {}
    }, 2500);
    return () => clearInterval(t);
  }, [base, status]);

  useEffect(() => {
    if (status !== "ready") return;
    let cancelled = false;
    (async () => {
      for (const it of ITEMS) {
        try {
          const r = await fetch(`${base}/${it.v}`);
          if (!r.ok) continue;
          const blob = await r.blob();
          if (cancelled) return;
          files.current[it.v] = new File([blob], fileName(it.v, it.ext), { type: it.type });
          setLoaded((n) => n + 1);
        } catch {}
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, status]);

  function share(it: (typeof ITEMS)[number]) {
    const f = files.current[it.v];
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (f && nav.canShare?.({ files: [f] })) {
      // Called synchronously inside the tap; the file is already in memory.
      nav.share({ files: [f], title: `Help free ${dogName}`, text: caption }).catch(() => {});
      return;
    }
    // Desktop / unsupported: download the file instead.
    const a = document.createElement("a");
    a.href = `${base}/${it.v}?download=1`;
    a.download = fileName(it.v, it.ext);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setMsg("Saved — upload it from your gallery or downloads.");
    setTimeout(() => setMsg(null), 4000);
  }

  return (
    <section aria-labelledby="sharekit-h" style={{ marginTop: 26 }}>
      <hr className="double" style={{ margin: "0 0 18px" }} />
      <p className="kicker">For TikTok, Instagram &amp; Facebook</p>
      <h2 id="sharekit-h" className="display xs" style={{ textTransform: "none", fontSize: 32 }}>
        Share the <span className="it">evidence.</span>
      </h2>
      {status === "ready" ? (
        <>
          <p className="muted" style={{ margin: "6px 0 14px" }}>
            Ready-made video and photos with {dogName}&apos;s case number and a QR code to vote.
          </p>
          <div className="row" style={{ gap: 12, alignItems: "flex-start", marginBottom: 14 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${base}/story`} alt={`${dogName}'s share card`} style={{ width: 96, aspectRatio: "9/16", objectFit: "cover", border: "1px solid var(--rule)" }} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${base}/post`} alt="" style={{ width: 118, aspectRatio: "4/5", objectFit: "cover", border: "1px solid var(--rule)" }} />
          </div>
          <div className="stack-sm">
            {ITEMS.map((it, i) => (
              <button key={it.v} type="button" className={`btn ${i === 0 ? "" : "outline"}`} onClick={() => share(it)} aria-describedby={`hint-${it.v}`}>
                <span>
                  {it.label}
                  <span id={`hint-${it.v}`} style={{ display: "block", fontSize: 12.5, fontWeight: 500, opacity: 0.85 }}>{it.hint}</span>
                </span>
                <Icon name="share" size={22} />
              </button>
            ))}
          </div>
          <p className="hint" aria-live="polite">{msg ?? (loaded < ITEMS.length ? "Getting your files ready…" : "On a phone, pick TikTok, Instagram or Facebook from the share menu.")}</p>
          <div className="callout" style={{ marginTop: 12 }}>
            <b style={{ fontSize: 14 }}>Caption to paste</b>
            <p style={{ margin: "6px 0 10px", fontSize: 14.5 }}>{caption}</p>
            <CopyButton text={caption} label="Copy caption" />
          </div>
        </>
      ) : status === "failed" ? (
        <p className="muted">We couldn&apos;t make the share files. Your case link still works: <a href={publicUrl}>{publicUrl}</a></p>
      ) : (
        <div className="callout" role="status" aria-live="polite">
          <b>Printing your share video and photos…</b>
          <div className="meter" style={{ background: "var(--track)" }}>
            <i style={{ width: "60%", background: "var(--green)" }} />
          </div>
          <span className="muted small">Usually under a minute. Feel free to wander off and come back.</span>
        </div>
      )}
    </section>
  );
}
