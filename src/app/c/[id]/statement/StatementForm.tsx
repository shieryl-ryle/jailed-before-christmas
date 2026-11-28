"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/marks";
import { autosaveStatement, saveStatement, type FormState } from "@/app/actions";

type Tile = { id?: string; thumb?: string; durationMs?: number | null; hasAudio?: boolean | null };

function fmt(ms?: number | null) {
  if (!ms) return "";
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function UploadTile({ caseId, kind, title, initial, locked, onReady }: { caseId: string; kind: "portrait" | "clip"; title: string; initial: Tile; locked?: boolean; onReady: (ok: boolean) => void }) {
  const [tile, setTile] = useState<Tile>(initial);
  const [pct, setPct] = useState<number | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function upload(file: File) {
    setError(null);
    setPct(0);
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", `/api/cases/${caseId}/media?kind=${kind}&name=${encodeURIComponent(file.name)}`);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) setPct(Math.round((e.loaded / e.total) * 100));
      if (e.loaded === e.total) setProcessing(true);
    };
    xhr.onload = () => {
      setPct(null);
      setProcessing(false);
      let body: { error?: string; thumb?: string; id?: string; durationMs?: number; hasAudio?: boolean } = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status >= 200 && xhr.status < 300) {
        setTile({ id: body.id, thumb: body.thumb, durationMs: body.durationMs, hasAudio: body.hasAudio });
        onReady(true);
      } else setError(body.error || "Upload failed. Please try again.");
    };
    xhr.onerror = () => {
      setPct(null);
      setProcessing(false);
      setError("Connection lost. Tap to retry.");
    };
    xhr.send(file);
  }

  const ready = !!tile.id;
  const busy = pct !== null || processing;
  return (
    <div className={`tile${error ? " error" : ""}`}>
      <div className="media">
        {tile.thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={tile.thumb} src={tile.thumb} alt={kind === "portrait" ? "Your dog's portrait" : "First frame of your quirky clip"} />
        ) : (
          <div className="empty">
            <Icon name={kind === "portrait" ? "plus" : "film"} size={26} />
            <span>{kind === "portrait" ? "Add a clear photo" : "Add a 3–15 s video"}</span>
          </div>
        )}
        {kind === "clip" && tile.durationMs ? (
          <span className="dur">
            <Icon name="play" size={11} />
            {fmt(tile.durationMs)}
          </span>
        ) : null}
        {ready && !locked && (
          <span className="edit" aria-hidden="true">
            <Icon name="pencil" size={16} />
          </span>
        )}
        {busy && <span className="bar" style={{ width: `${processing ? 100 : pct}%` }} />}
        {!locked && (
          <input
            ref={inputRef}
            type="file"
            accept={kind === "portrait" ? "image/*,.heic,.heif" : "video/*,.mov,.mp4"}
            aria-label={ready ? `Replace ${title.toLowerCase()}` : `Upload ${title.toLowerCase()}`}
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) upload(f);
              e.target.value = "";
            }}
          />
        )}
      </div>
      <div className="meta">
        <b>{title}</b>
        <span aria-live="polite">
          {busy ? (
            processing ? "Processing…" : `Uploading ${pct}%`
          ) : error ? (
            <span style={{ color: "var(--red)" }}>{error}</span>
          ) : ready ? (
            <>
              <Icon name="check" size={15} /> Uploaded{kind === "clip" && tile.hasAudio === false ? " · no sound" : ""}
            </>
          ) : (
            "Required"
          )}
        </span>
      </div>
    </div>
  );
}

export function StatementForm(props: {
  caseId: string;
  dogName: string;
  clue: string;
  pronounLabel: string;
  portrait: Tile;
  clip: Tile;
  demo: boolean;
  incomplete?: boolean;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveStatement.bind(null, props.caseId), undefined);
  const nameRef = useRef<HTMLInputElement>(null);
  const clueRef = useRef<HTMLInputElement>(null);
  const [have, setHave] = useState({ portrait: !!props.portrait.id, clip: !!props.clip.id });
  const count = (have.portrait ? 1 : 0) + (have.clip ? 1 : 0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autosave = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    void autosaveStatement(props.caseId, nameRef.current?.value ?? "", clueRef.current?.value ?? "");
  };
  const scheduleSave = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(autosave, 500);
  };
  useEffect(() => {
    const flush = () => timer.current && autosave();
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  });

  return (
    <form action={action} className="stack" style={{ marginTop: 26, display: "flex", flexDirection: "column", flex: 1 }} noValidate>
      {(state?.error || props.incomplete) && (
        <div className="notice warn" role="alert">{state?.error ?? "Finish the statement and evidence first."}</div>
      )}
      <div>
        <label className="label" htmlFor="dogName">Dog&apos;s name</label>
        <input ref={nameRef} id="dogName" name="dogName" className="field" defaultValue={props.dogName} maxLength={24} autoComplete="off" required onBlur={autosave} onChange={scheduleSave} aria-invalid={!!state?.fieldErrors?.dogName} readOnly={props.demo} />
        {state?.fieldErrors?.dogName && <p className="form-error">{state.fieldErrors.dogName}</p>}
      </div>
      <div>
        <label className="label" htmlFor="clue">{props.pronounLabel}</label>
        <input ref={clueRef} id="clue" name="clue" className="field" defaultValue={props.clue} maxLength={40} autoComplete="off" placeholder="e.g. sock thief, zoomies, cheese tax" required onBlur={autosave} onChange={scheduleSave} aria-invalid={!!state?.fieldErrors?.clue} readOnly={props.demo} />
        {state?.fieldErrors?.clue && <p className="form-error">{state.fieldErrors.clue}</p>}
      </div>
      <div>
        <div className="row between" style={{ marginBottom: 10 }}>
          <span className="label" style={{ margin: 0 }}>Attach the evidence</span>
          <span className="mono small">{count} OF 2</span>
        </div>
        <div className="tiles">
          <UploadTile caseId={props.caseId} kind="portrait" title="One portrait" initial={props.portrait} locked={props.demo} onReady={(ok) => setHave((h) => ({ ...h, portrait: ok }))} />
          <UploadTile caseId={props.caseId} kind="clip" title="One quirky clip" initial={props.clip} locked={props.demo} onReady={(ok) => setHave((h) => ({ ...h, clip: ok }))} />
        </div>
        <p className="hint row" style={{ gap: 8 }}>
          <Icon name="lock" size={17} /> Private until you choose to publish.
        </p>
        {props.demo && <p className="hint">This is Pickle&apos;s approved demo. Start your own case to use your dog&apos;s photo and clip.</p>}
      </div>
      <div className="dock">
        <button className="btn" type="submit" disabled={pending}>
          {pending ? "Saving…" : "Start the 5 questions"} <Icon name="arrow-right" size={24} />
        </button>
      </div>
    </form>
  );
}
