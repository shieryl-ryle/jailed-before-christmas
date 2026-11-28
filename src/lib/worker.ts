import fsp from "node:fs/promises";
import path from "node:path";
import { config } from "./config";
import { q } from "./db";
import { storage } from "./storage";
import { renderTrialFilm } from "./render";
import { caseLabel, type CaseRow, type MediaRow, type RenderRow, type VerdictRow } from "./cases";

const MAX_ATTEMPTS = 3;

/** Claim and render one queued trial film. Returns false when the queue is empty. */
export async function processNextRender(): Promise<boolean> {
  const [job] = await q<RenderRow>(
    `update renders set status='running', locked_at=now(), attempts=attempts+1, progress=1
     where id = (
       select id from renders
       where status='queued' or (status='running' and locked_at < now() - interval '10 minutes')
       order by created_at limit 1 for update skip locked)
     returning *`,
  );
  if (!job) return false;
  const work = path.join(config.workDir, `render-${job.id}-${Date.now()}`);
  try {
    const [c] = await q<CaseRow>(`select * from cases where id=$1`, [job.case_id]);
    const [v] = await q<VerdictRow>(`select * from verdicts where id=$1`, [job.verdict_id]);
    const media = await q<MediaRow>(`select * from media where id = any($1::text[])`, [[job.portrait_media_id, job.clip_media_id]]);
    const portrait = media.find((m) => m.id === job.portrait_media_id);
    const clip = media.find((m) => m.id === job.clip_media_id);
    if (!c || !v || portrait?.status !== "ready" || clip?.status !== "ready") throw new Error("render inputs not ready");
    // Never mix cases: inputs must belong to the render's own case.
    if (portrait.case_id !== c.id || clip.case_id !== c.id || v.case_id !== c.id) throw new Error("render input ownership mismatch");

    await fsp.mkdir(work, { recursive: true });
    const pFile = path.join(work, "in-portrait.jpg");
    const cFile = path.join(work, "in-clip.mp4");
    await storage().fetchTo(portrait.normalized_key!, pFile);
    await storage().fetchTo(clip.normalized_key!, cFile);

    let last = 0;
    const out = await renderTrialFilm({
      portrait: pFile,
      clip: cFile,
      verdict: v.result,
      caseLabel: caseLabel(c),
      workDir: path.join(work, "film"),
      onProgress: (p) => {
        if (p - last >= 10) {
          last = p;
          void q(`update renders set progress=$2 where id=$1`, [job.id, p]);
        }
      },
    });
    const base = `renders/${job.case_id}/${job.id}`;
    await storage().put(`${base}/final.mp4`, out.final, "video/mp4");
    await storage().put(`${base}/preview.mp4`, out.preview, "video/mp4");
    await storage().put(`${base}/poster.jpg`, out.poster, "image/jpeg");
    await q(
      `update renders set status='ready', progress=100, final_key=$2, preview_key=$3, poster_key=$4, error=null, finished_at=now() where id=$1`,
      [job.id, `${base}/final.mp4`, `${base}/preview.mp4`, `${base}/poster.jpg`],
    );
  } catch (e) {
    const msg = String(e instanceof Error ? e.message : e).slice(0, 2000);
    console.error(`[render ${job.id}] attempt ${job.attempts} failed:`, msg);
    await q(`update renders set status=$2, error=$3, locked_at=null where id=$1`, [
      job.id, job.attempts >= MAX_ATTEMPTS ? "failed" : "queued", msg,
    ]);
  } finally {
    await fsp.rm(work, { recursive: true, force: true }).catch(() => {});
  }
  return true;
}

type G = typeof globalThis & { __jbcWorker?: boolean };

/** Poll loop. Runs inside the web process (INLINE_WORKER=1) or via `npm run worker`. */
export function startWorker(intervalMs = 1500) {
  const g = globalThis as G;
  if (g.__jbcWorker) return;
  g.__jbcWorker = true;
  let busy = false;
  const tick = async () => {
    if (busy) return;
    busy = true;
    try {
      while (await processNextRender()) {
        /* drain */
      }
    } catch (e) {
      console.error("[worker]", e);
    } finally {
      busy = false;
    }
  };
  setInterval(tick, intervalMs).unref?.();
  void tick();
  console.log("[worker] render worker started");
}
