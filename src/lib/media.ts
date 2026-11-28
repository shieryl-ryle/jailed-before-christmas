import fsp from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { config } from "./config";
import { ffmpeg, probe } from "./ffmpeg";

export class MediaError extends Error {
  constructor(public userMessage: string, detail?: string) {
    super(detail ?? userMessage);
  }
}

export interface NormalizedImage {
  file: string;
  thumb: string;
  width: number;
  height: number;
}

/**
 * Phone portraits: honour EXIF orientation, convert HEIC/PNG/WebP to JPEG,
 * cap the long edge at 1600px and make a 600px square thumb (attention crop).
 */
export async function normalizePortrait(input: string, outDir: string): Promise<NormalizedImage> {
  await fsp.mkdir(outDir, { recursive: true });
  const file = path.join(outDir, "portrait.jpg");
  const thumb = path.join(outDir, "portrait-thumb.jpg");
  let src: string = input;
  try {
    await sharp(input, { failOn: "none" }).metadata();
  } catch {
    // e.g. HEVC-coded HEIC that libvips can't decode — FFmpeg can.
    src = path.join(outDir, "portrait-decoded.png");
    try {
      await ffmpeg(["-i", input, "-frames:v", "1", src], { timeoutMs: 60_000 });
    } catch (e) {
      throw new MediaError("We couldn't read that photo. Try a JPEG or PNG.", String(e));
    }
  }
  try {
    const img = sharp(src, { failOn: "none" }).rotate();
    const meta = await img.metadata();
    const w0 = meta.autoOrient?.width ?? meta.width ?? 0;
    const h0 = meta.autoOrient?.height ?? meta.height ?? 0;
    if (w0 < 240 || h0 < 240) throw new MediaError("That photo is too small. Use one at least 240px wide.");
    const info = await img
      .clone()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 86, mozjpeg: true })
      .toFile(file);
    await sharp(file).resize(600, 600, { fit: "cover", position: sharp.strategy.attention }).jpeg({ quality: 82 }).toFile(thumb);
    return { file, thumb, width: info.width, height: info.height };
  } catch (e) {
    if (e instanceof MediaError) throw e;
    throw new MediaError("We couldn't read that photo. Try a JPEG or PNG.", String(e));
  }
}

export interface NormalizedClip {
  file: string;
  poster: string;
  width: number;
  height: number;
  durationMs: number;
  hasAudio: boolean;
}

/**
 * Phone clips (iPhone MOV/HEVC with rotation metadata, Android MP4, WebM):
 * apply rotation, keep the first 15 s, re-encode to H.264/AAC 30 fps, long edge 1280.
 */
export async function normalizeClip(input: string, outDir: string): Promise<NormalizedClip> {
  await fsp.mkdir(outDir, { recursive: true });
  let info;
  try {
    info = await probe(input);
  } catch (e) {
    throw new MediaError("We couldn't read that clip. Try an MP4 or MOV from your phone.", String(e));
  }
  if (!info.hasVideo || info.width === 0) throw new MediaError("That file has no video. Pick a short clip of your dog.");
  if (info.durationMs < config.upload.minVideoSeconds * 1000)
    throw new MediaError("That clip is too short. Use at least 1 second.");
  if (info.durationMs > config.upload.maxVideoSeconds * 1000 + 500)
    throw new MediaError(`That clip is too long. Trim it to ${config.upload.maxVideoSeconds} seconds or less.`);

  const file = path.join(outDir, "clip.mp4");
  const poster = path.join(outDir, "clip-poster.jpg");
  const vf =
    "scale='if(gt(iw,ih),min(1280,iw),-2)':'if(gt(iw,ih),-2,min(1280,ih))':flags=bicubic,fps=30,format=yuv420p,setsar=1";
  const args = ["-i", input, "-t", "15", "-map", "0:v:0", "-vf", vf, "-c:v", "libx264", "-preset", "veryfast", "-crf", "22"];
  if (info.hasAudio) args.push("-map", "0:a:0?", "-c:a", "aac", "-b:a", "128k", "-ac", "2", "-ar", "44100");
  else args.push("-an");
  args.push("-movflags", "+faststart", file);
  try {
    await ffmpeg(args, { timeoutMs: 180_000 }); // FFmpeg auto-rotates using display-matrix metadata.
    const out = await probe(file);
    const at = Math.min(1, out.durationMs / 2000).toFixed(2);
    await ffmpeg(["-ss", at, "-i", file, "-frames:v", "1", "-vf", "scale=600:-2", "-q:v", "4", poster], { timeoutMs: 30_000 });
    return { file, poster, width: out.width, height: out.height, durationMs: out.durationMs, hasAudio: out.hasAudio };
  } catch (e) {
    throw new MediaError("We couldn't process that clip. Try a different video.", String(e));
  }
}

export function sniffKind(name: string, mime: string): "image" | "video" | "unknown" {
  const ext = path.extname(name).toLowerCase();
  if (mime.startsWith("image/") || [".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif", ".gif", ".avif"].includes(ext)) return "image";
  if (mime.startsWith("video/") || [".mp4", ".mov", ".m4v", ".webm", ".3gp", ".mkv"].includes(ext)) return "video";
  return "unknown";
}
