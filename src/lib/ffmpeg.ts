import { spawn } from "node:child_process";
import { config } from "./config";

export interface ProbeResult {
  durationMs: number;
  width: number;
  height: number;
  rotation: number;
  hasVideo: boolean;
  hasAudio: boolean;
  videoCodec?: string;
  formatName?: string;
}

export function run(bin: string, args: string[], opts: { cwd?: string; timeoutMs?: number; onStderr?: (s: string) => void } = {}) {
  return new Promise<{ stdout: string; stderr: string }>((resolve, reject) => {
    const p = spawn(bin, args, { cwd: opts.cwd, windowsHide: true });
    let stdout = "";
    let stderr = "";
    const t = setTimeout(() => {
      p.kill("SIGKILL");
      reject(new Error(`${bin} timed out`));
    }, opts.timeoutMs ?? 180_000);
    p.stdout.on("data", (d) => (stdout += d));
    p.stderr.on("data", (d) => {
      const s = String(d);
      stderr += s;
      if (stderr.length > 200_000) stderr = stderr.slice(-100_000);
      opts.onStderr?.(s);
    });
    p.on("error", (e) => {
      clearTimeout(t);
      reject(e);
    });
    p.on("close", (code) => {
      clearTimeout(t);
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`${bin} exited ${code}: ${stderr.slice(-1500)}`));
    });
  });
}

/**
 * In containers FFmpeg sees every host core and spawns a thread (and frame buffers) per core,
 * which gets small instances OOM-killed. Cap decoder, filter and encoder threads (FFMPEG_THREADS).
 */
const THREADS = String(Math.max(1, Number(process.env.FFMPEG_THREADS || 2)));

export function withThreadLimits(args: string[]) {
  const out: string[] = ["-filter_threads", "1", "-filter_complex_threads", "1"];
  args.forEach((a, i) => {
    if (a === "-i") out.push("-threads", THREADS); // decoder threads for this input
    if (i === args.length - 1) out.push("-threads", THREADS); // encoder threads for the output
    out.push(a);
  });
  return out;
}

export const ffmpeg = (args: string[], opts?: Parameters<typeof run>[2]) =>
  run(config.ffmpegPath, ["-hide_banner", "-nostdin", "-y", ...withThreadLimits(args)], opts);

export async function probe(file: string): Promise<ProbeResult> {
  const { stdout } = await run(config.ffprobePath, [
    "-v", "error", "-print_format", "json", "-show_format", "-show_streams", file,
  ], { timeoutMs: 30_000 });
  const j = JSON.parse(stdout) as {
    format?: { duration?: string; format_name?: string };
    streams?: Array<{
      codec_type: string; codec_name?: string; width?: number; height?: number; duration?: string;
      tags?: { rotate?: string };
      side_data_list?: Array<{ rotation?: number }>;
    }>;
  };
  const v = j.streams?.find((s) => s.codec_type === "video");
  const a = j.streams?.find((s) => s.codec_type === "audio");
  const rot = Number(v?.tags?.rotate ?? v?.side_data_list?.find((d) => d.rotation != null)?.rotation ?? 0);
  const norm = ((Math.round(rot) % 360) + 360) % 360;
  const dur = Number(j.format?.duration ?? v?.duration ?? 0);
  return {
    durationMs: Math.round((isFinite(dur) ? dur : 0) * 1000),
    width: v?.width ?? 0,
    height: v?.height ?? 0,
    rotation: norm,
    hasVideo: !!v,
    hasAudio: !!a,
    videoCodec: v?.codec_name,
    formatName: j.format?.format_name,
  };
}
