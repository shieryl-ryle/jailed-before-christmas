import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { config } from "./config";
import { q, one } from "./db";
import { newId } from "./ids";
import { storage } from "./storage";
import { MediaError, normalizeClip, normalizePortrait, sniffKind } from "./media";
import type { MediaRow } from "./cases";

/** Stream a request body to a temp file, enforcing a byte cap. */
export async function bodyToFile(body: ReadableStream<Uint8Array>, file: string, maxBytes: number) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  let n = 0;
  const cap = new Transform({
    transform(chunk, _enc, cb) {
      n += chunk.length;
      if (n > maxBytes) cb(new MediaError(`That file is too large (max ${Math.round(maxBytes / 1024 / 1024)} MB).`));
      else cb(null, chunk);
    },
  });
  await pipeline(Readable.fromWeb(body as never), cap, fs.createWriteStream(file));
  if (n === 0) throw new MediaError("The upload was empty. Try again.");
  return n;
}

/**
 * Accept one owner upload: keep the original privately, normalise it, and attach it
 * to the draft. Replacing media never touches earlier renders (they keep their own inputs).
 */
export async function acceptUpload(opts: {
  caseId: string;
  kind: "portrait" | "clip";
  body: ReadableStream<Uint8Array>;
  fileName: string;
  mime: string;
}): Promise<MediaRow> {
  const sniff = sniffKind(opts.fileName, opts.mime);
  if (opts.kind === "portrait" && sniff !== "image") throw new MediaError("The portrait needs to be a photo.");
  if (opts.kind === "clip" && sniff !== "video") throw new MediaError("The quirky clip needs to be a video.");

  const id = newId(9);
  const ext = (path.extname(opts.fileName).toLowerCase().replace(/[^.a-z0-9]/g, "") || (sniff === "image" ? ".jpg" : ".mp4")).slice(0, 6);
  const tmp = path.join(config.workDir, `upload-${id}`);
  const original = path.join(tmp, `original${ext}`);
  await q(`insert into media (id, case_id, kind, status, source_mime) values ($1,$2,$3,'processing',$4)`, [
    id, opts.caseId, opts.kind, opts.mime.slice(0, 80),
  ]);
  try {
    await bodyToFile(opts.body, original, opts.kind === "portrait" ? config.upload.maxImageBytes : config.upload.maxVideoBytes);
    const base = `uploads/${opts.caseId}/${id}`;
    await storage().put(`${base}/original${ext}`, original, opts.mime || "application/octet-stream");
    if (opts.kind === "portrait") {
      const r = await normalizePortrait(original, path.join(tmp, "out"));
      await storage().put(`${base}/portrait.jpg`, r.file, "image/jpeg");
      await storage().put(`${base}/thumb.jpg`, r.thumb, "image/jpeg");
      await q(
        `update media set status='ready', original_key=$2, normalized_key=$3, thumb_key=$4, width=$5, height=$6 where id=$1`,
        [id, `${base}/original${ext}`, `${base}/portrait.jpg`, `${base}/thumb.jpg`, r.width, r.height],
      );
      await q(`update cases set portrait_media_id=$2, updated_at=now() where id=$1`, [opts.caseId, id]);
    } else {
      const r = await normalizeClip(original, path.join(tmp, "out"));
      await storage().put(`${base}/clip.mp4`, r.file, "video/mp4");
      await storage().put(`${base}/poster.jpg`, r.poster, "image/jpeg");
      await q(
        `update media set status='ready', original_key=$2, normalized_key=$3, thumb_key=$4, width=$5, height=$6, duration_ms=$7, has_audio=$8 where id=$1`,
        [id, `${base}/original${ext}`, `${base}/clip.mp4`, `${base}/poster.jpg`, r.width, r.height, r.durationMs, r.hasAudio],
      );
      await q(`update cases set clip_media_id=$2, updated_at=now() where id=$1`, [opts.caseId, id]);
    }
  } catch (e) {
    const msg = e instanceof MediaError ? e.userMessage : "Upload failed. Please try again.";
    await q(`update media set status='failed', error=$2 where id=$1`, [id, msg]);
    if (!(e instanceof MediaError)) console.error("[upload]", e);
    throw e instanceof MediaError ? e : new MediaError(msg, String(e));
  } finally {
    await fsp.rm(tmp, { recursive: true, force: true }).catch(() => {});
  }
  return (await one<MediaRow>(`select * from media where id=$1`, [id]))!;
}

/** Copy bundled fixture files into storage as a case's media (demo + example cases). */
export async function attachFixtureMedia(caseId: string, portraitFile: string, clipFile: string) {
  const p = await acceptUpload({
    caseId, kind: "portrait", fileName: path.basename(portraitFile), mime: "image/jpeg",
    body: Readable.toWeb(fs.createReadStream(portraitFile)) as ReadableStream<Uint8Array>,
  });
  const c = await acceptUpload({
    caseId, kind: "clip", fileName: path.basename(clipFile), mime: "video/mp4",
    body: Readable.toWeb(fs.createReadStream(clipFile)) as ReadableStream<Uint8Array>,
  });
  return { portrait: p, clip: c };
}
