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
    await storage().put(`${base}/public.mp4`, out.publicFilm, "video/mp4");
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

/** Bump to rebuild every share kit (e.g. after a layout change). */
export const SHARE_KIT_VERSION = "1";

/** Build the social share kit for one published case whose film is ready. */
export async function processNextShareKit(): Promise<boolean> {
  const [c] = await q<CaseRow & { share_attempts: number; render_id: string; final_key: string; portrait_key: string }>(
    `update cases set share_status='running', share_attempts=share_attempts+1
     where id = (
       select c.id from cases c
       join renders r on r.verdict_id=c.current_verdict_id and r.portrait_media_id=c.portrait_media_id
                     and r.clip_media_id=c.clip_media_id and r.status='ready'
       where c.share_status='queued' and c.public_no is not null
       order by c.created_at limit 1 for update of c skip locked)
     returning cases.*,
       (select r.id from renders r where r.verdict_id=cases.current_verdict_id and r.portrait_media_id=cases.portrait_media_id and r.clip_media_id=cases.clip_media_id) as render_id,
       (select r.final_key from renders r where r.verdict_id=cases.current_verdict_id and r.portrait_media_id=cases.portrait_media_id and r.clip_media_id=cases.clip_media_id) as final_key,
       (select m.normalized_key from media m where m.id=cases.portrait_media_id) as portrait_key`,
  );
  if (!c) return false;
  const work = path.join(config.workDir, `share-${c.id}-${Date.now()}`);
  try {
    const [v] = await q<VerdictRow>(`select * from verdicts where id=$1`, [c.current_verdict_id]);
    await fsp.mkdir(work, { recursive: true });
    const portrait = path.join(work, "in-portrait.jpg");
    const film = path.join(work, "in-film.mp4");
    await storage().fetchTo(c.portrait_key, portrait);
    await storage().fetchTo(c.final_key, film);
    const { buildShareKit, SHARE_FILES } = await import("./share");
    const files = await buildShareKit({ portrait, film, verdict: v.result, caseNo: c.public_no!, workDir: path.join(work, "kit") });
    const source = `${c.render_id}:${c.public_no}:${SHARE_KIT_VERSION}`;
    const base = `share/${c.id}/${source.replace(/[^A-Za-z0-9_-]/g, "_")}`;
    for (const [k, file] of Object.entries(files)) {
      await storage().put(`${base}/${SHARE_FILES[k as keyof typeof SHARE_FILES].file}`, file, SHARE_FILES[k as keyof typeof SHARE_FILES].type);
    }
    await q(`update cases set share_status='ready', share_key=$2, share_source=$3, share_error=null where id=$1`, [c.id, base, source]);
  } catch (e) {
    const msg = String(e instanceof Error ? e.message : e).slice(0, 2000);
    console.error(`[share ${c.id}] attempt ${c.share_attempts} failed:`, msg);
    await q(`update cases set share_status=$2, share_error=$3 where id=$1`, [c.id, c.share_attempts >= MAX_ATTEMPTS ? "failed" : "queued", msg]);
  } finally {
    await fsp.rm(work, { recursive: true, force: true }).catch(() => {});
  }
  return true;
}

/** Queue a share kit when a case is (re)published or its film/number changed. */
export async function queueShareKit(caseId: string) {
  await q(
    `update cases c set share_status='queued', share_attempts=0, share_error=null
     where c.id=$1 and c.public_no is not null and (c.share_status is null or c.share_status in ('failed','ready'))
       and coalesce(c.share_source,'') <> coalesce((
         select r.id || ':' || c.public_no || ':' || $2 from renders r
         where r.verdict_id=c.current_verdict_id and r.portrait_media_id=c.portrait_media_id and r.clip_media_id=c.clip_media_id), '')`,
    [caseId, SHARE_KIT_VERSION],
  );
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
        /* drain films first: share kits depend on them */
      }
      while (await processNextShareKit()) {
        /* drain */
      }
    } catch (e) {
      console.error("[worker]", e);
    } finally {
      busy = false;
    }
  };
  setInterval(tick, intervalMs).unref?.();
  // A kit interrupted by a restart is simply rebuilt.
  void q(`update cases set share_status='queued' where share_status='running'`)
    .catch(() => {})
    .then(tick);
  console.log("[worker] render worker started");
}
