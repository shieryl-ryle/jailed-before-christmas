import fsp from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { config } from "./config";
import { ffmpeg, probe } from "./ffmpeg";
import type { VerdictResult } from "./catalog/generate";

/**
 * 10-second, 9:16 trial film.
 *   0–2 s   portrait + "GUILTY." + charge
 *   2–7 s   quirky clip + defense subtitle (clip audio)
 *   7–10 s  Santa's sentence card + signature + seal
 * Text is drawn by libass from bundled OFL fonts so captions stay sharp on phones.
 */
export const FILM = { w: 1080, h: 1920, fps: 30, seconds: 10 };

const ASS_COLORS = {
  red: "&H002433B9",
  green: "&H00323D13",
  cream: "&H00E8F9FF",
  lime: "&H00ABEDE3",
  black60: "&H66000000",
};

export function assEscape(s: string) {
  return s.replace(/[{}\\]/g, "").replace(/\r?\n/g, " ");
}

function t(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = (sec % 60).toFixed(2).padStart(5, "0");
  return `${h}:${String(m).padStart(2, "0")}:${s}`;
}

export function buildAss(v: VerdictResult, caseLabel: string) {
  const { red, green, cream, lime } = ASS_COLORS;
  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: ${FILM.w}
PlayResY: ${FILM.h}
WrapStyle: 1
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Mono,Space Mono,40,${red},${red},${green},&H00000000,0,0,0,0,100,100,4,0,1,0,0,7,96,96,0,1
Style: MonoLime,Space Mono,40,${lime},${lime},${green},&H00000000,0,0,0,0,100,100,4,0,1,0,0,7,96,96,0,1
Style: Guilty,Barlow Condensed ExtraBold,230,${red},${red},${green},&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,96,96,0,1
Style: Charge,Instrument Serif,104,${green},${green},${green},&H00000000,0,1,0,0,100,100,0,0,1,0,0,7,96,96,0,1
Style: Sub,Barlow Condensed ExtraBold,168,${cream},${cream},&H00101010,&H99000000,0,0,0,0,100,100,0,0,1,0,6,1,90,90,330,1
Style: Tag,Space Mono,38,${cream},${cream},&H40323D13,&H40323D13,0,0,0,0,100,100,3,0,3,14,0,7,0,0,0,1
Style: TagLime,Space Mono,38,${green},${green},&H00ABEDE3,&H00ABEDE3,0,0,0,0,100,100,3,0,3,14,0,7,0,0,0,1
Style: Sentence,Instrument Serif,104,${cream},${cream},${green},&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,96,96,0,1
Style: Sig,Fondamento,128,${lime},${lime},${green},&H00000000,0,1,0,0,100,100,0,-4,1,0,0,7,96,96,0,1
Style: Box,Space Mono,10,${cream},${cream},${cream},&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const e = (start: number, end: number, style: string, text: string, layer = 1) =>
    `Dialogue: ${layer},${t(start)},${t(end)},${style},,0,0,0,,${text}\n`;
  const charge = assEscape(v.captions.charge);
  const defense = assEscape(v.captions.defense);
  const sentence = assEscape(v.captions.sentence);
  const label = assEscape(caseLabel);
  const name = assEscape(v.dogName.toUpperCase());

  let ev = "";
  // ---- Segment 1: ruling card over the portrait
  const cardTop = 1250;
  ev += e(0, 2.12, "Box", `{\\pos(0,0)\\p1\\c${cream}\\1a&H00&}m 60 ${cardTop} l 1020 ${cardTop - 26} l 1026 ${cardTop + 560} l 66 ${cardTop + 586}{\\p0}`, 0);
  ev += e(0, 2.12, "Mono", `{\\pos(120,${cardTop + 40})\\frz1.5}SANTA'S RULING · ${label}`);
  ev += e(0.15, 2.12, "Guilty", `{\\pos(112,${cardTop + 70})\\frz1.5\\fad(120,0)\\fscx118\\fscy118\\t(0,180,\\fscx100\\fscy100)}GUILTY.`);
  ev += e(0.35, 2.12, "Charge", `{\\an7\\pos(120,${cardTop + 330})\\frz1.5\\q0\\fad(150,0)}${charge}`);
  ev += e(0, 2.12, "TagLime", `{\\pos(110,130)\\frz2}EXHIBIT A`);
  // ---- Segment 2: the clip and the defense
  ev += e(2.12, 7.12, "Tag", `{\\pos(110,130)}TRIAL FILM/${label}`);
  ev += e(2.25, 7.1, "Sub", `{\\fad(160,120)}“${defense}”`);
  // ---- Segment 3: the sentence
  ev += e(7.12, 10, "MonoLime", `{\\pos(96,300)}SANTA V. ${name}`);
  ev += e(7.2, 10, "MonoLime", `{\\pos(96,940)\\fad(150,0)}THE CHRISTMAS SENTENCE`);
  ev += e(7.3, 10, "Sentence", `{\\an7\\pos(96,1000)\\fad(200,0)}${sentence}`);
  ev += e(8.0, 10, "Sig", `{\\pos(96,1500)\\fad(250,0)\\frz4}Santa Claus`);
  ev += e(8.0, 10, "MonoLime", `{\\pos(100,1680)\\fad(250,0)}PRESIDING JUDGE`);
  return header + ev;
}

/**
 * Synthesized sound cues as FFmpeg source filters (mono, 44.1 kHz). Expressions avoid commas so
 * they can sit inside a filtergraph unescaped.
 */
export function soundEffects() {
  // Spring wobble: pitch = 260 Hz × (1 + 0.35·e^(−5t)·sin(2π·11t)), phase integrated approximately.
  const ph = (f: number) => `2*PI*${f}*(t-0.35*exp(-5*t)*cos(2*PI*11*t)/(2*PI*11))`;
  const boing =
    `aevalsrc='(0.5*sin(${ph(260)})+0.16*sin(${ph(520)}))*exp(-3.2*t)*(1-exp(-180*t))':s=44100:d=0.9`;
  const gate = "(0.5+0.5*sin(2*PI*7*t-PI/2))^6";
  const bells = "(0.13*sin(2*PI*2637*t)+0.1*sin(2*PI*3136*t)+0.08*sin(2*PI*3951*t)+0.2*(random(0)-0.5))";
  const jingle = `aevalsrc='2.4*${bells}*${gate}*exp(-2.2*t)':s=44100:d=1.2,highpass=f=1800`;
  return { boing, jingle };
}

export interface RenderInputs {
  portrait: string; // local file
  clip: string; // local normalized clip
  verdict: VerdictResult;
  caseLabel: string; // "NP-024" or "DRAFT"
  workDir: string;
  onProgress?: (pct: number) => void;
}

/**
 * Watermark for the FREE preview only (the paid MP4, the public film of a published case and the
 * share video stay clean): faint diagonal "FREE PREVIEW" bands + a corner badge with the case no.
 */
export function buildWatermarkAss(caseLabel: string) {
  // Diagonal bands kept above the subtitle zone (y > ~600 holds the defense caption).
  const band = (y: number) =>
    `Dialogue: 0,0:00:00.00,0:00:10.00,WM,,0,0,0,,{\\an5\\pos(270,${y})\\frz24\\alpha&HB4&}FREE PREVIEW · FREE PREVIEW\n`;
  return `[Script Info]
ScriptType: v4.00+
PlayResX: 540
PlayResY: 960
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: WM,Barlow Condensed ExtraBold,50,&H00E8F9FF,&H00E8F9FF,&H00323D13,&H00000000,0,0,0,0,100,100,2,0,1,1.5,0,5,0,0,0,1
Style: Badge,Space Mono,17,&H00323D13,&H00323D13,&H00ABEDE3,&H00ABEDE3,0,0,0,0,100,100,2,0,3,7,0,9,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${band(230)}${band(470)}Dialogue: 1,0:00:00.00,0:00:10.00,Badge,,0,0,0,,{\\an9\\pos(522,22)}PREVIEW · ${assEscape(caseLabel)}
`;
}

export interface RenderOutputs {
  final: string;
  preview: string;
  /** Clean 540p film for the public page of a published (paid) case. */
  publicFilm: string;
  poster: string;
}

async function prepStills(inputs: RenderInputs) {
  const dir = inputs.workDir;
  const p916 = path.join(dir, "portrait916.jpg");
  await sharp(inputs.portrait)
    .rotate()
    .resize(FILM.w, FILM.h, { fit: "cover", position: sharp.strategy.attention })
    .jpeg({ quality: 90 })
    .toFile(p916);
  // Polaroid of the defendant for the sentence card.
  const photo = await sharp(inputs.portrait).rotate().resize(380, 380, { fit: "cover", position: sharp.strategy.attention }).toBuffer();
  const polaroid = path.join(dir, "polaroid.png");
  await sharp({ create: { width: 420, height: 480, channels: 4, background: "#FFFDF5" } })
    .composite([{ input: photo, left: 20, top: 20 }])
    .png()
    .toBuffer()
    .then((b) => sharp(b).rotate(5, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toFile(polaroid));
  const seal = path.join(dir, "seal.png");
  await fsp.copyFile(path.join(process.cwd(), "assets", "render", "seal.png"), seal);
  return { p916, polaroid, seal };
}

export async function renderTrialFilm(inputs: RenderInputs): Promise<RenderOutputs> {
  const dir = inputs.workDir;
  await fsp.mkdir(path.join(dir, "fonts"), { recursive: true });
  for (const f of await fsp.readdir(config.fontsDir)) {
    await fsp.copyFile(path.join(config.fontsDir, f), path.join(dir, "fonts", f));
  }
  await fsp.copyFile(inputs.clip, path.join(dir, "clip.mp4"));
  await fsp.writeFile(path.join(dir, "captions.ass"), buildAss(inputs.verdict, inputs.caseLabel), "utf8");
  await prepStills(inputs);

  const clipInfo = await probe(path.join(dir, "clip.mp4"));
  const clipSeconds = clipInfo.durationMs / 1000;
  const segLen = 5.25;
  const start = clipSeconds > segLen + 1.2 ? 1 : 0;
  const loop = clipSeconds < segLen + start ? ["-stream_loop", "-1"] : [];

  const { w, h, fps } = FILM;
  const filter = [
    // seg1: slow push-in on the portrait
    `[0:v]scale=w='${w}*(1+0.05*t/2.25)':h=-2:eval=frame,crop=${w}:${h},setsar=1,fps=${fps},format=yuv420p,trim=0:2.25,setpts=PTS-STARTPTS[s1]`,
    // seg2: the quirky clip, cover-cropped to 9:16
    `[1:v]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},setsar=1,fps=${fps},format=yuv420p,trim=0:${segLen},setpts=PTS-STARTPTS[c0]`,
    `color=c=black@0.0:s=${w}x700,format=rgba,geq=r=0:g=0:b=0:a='255*pow(Y/700,1.6)*0.85'[grad]`,
    `[c0][grad]overlay=0:${h - 700}:format=auto[s2]`,
    // seg3: sentence card
    `color=c=0x0F2E28:s=${w}x${h}:r=${fps}:d=3,format=yuv420p[bg3]`,
    `[2:v]scale=360:-1[pol]`,
    `[3:v]scale=300:-1[seal]`,
    `[bg3][pol]overlay=W-w-80:300[b3a]`,
    `[b3a][seal]overlay=W-w-70:1420,trim=0:3,setpts=PTS-STARTPTS[s3]`,
    `[s1][s2]xfade=transition=fade:duration=0.25:offset=2.0[x1]`,
    `[x1][s3]xfade=transition=fade:duration=0.25:offset=7.0,subtitles=captions.ass:fontsdir=fonts,scale=out_range=tv,format=yuv420p[v]`,
  ];
  // audio: the clip's own sound in the middle, framed by two synthesized cues (no licensed assets):
  //  0 s  cartoon "boing" on GUILTY: a wobbling spring tone (+ octave) with a soft attack
  //  7 s  sleigh-bell jingle on Santa's sentence: bright bell partials + noise, shaken at ~7 Hz
  const SFX = soundEffects();
  const audio: string[] = [];
  if (clipInfo.hasAudio) {
    audio.push(`[1:a]aresample=44100,aformat=channel_layouts=stereo,atrim=0:5,asetpts=PTS-STARTPTS,afade=t=in:d=0.15,afade=t=out:st=4.7:d=0.3,adelay=2000|2000[ca]`);
  } else {
    audio.push(`anullsrc=r=44100:cl=stereo,atrim=0:0.1[ca]`);
  }
  audio.push(`${SFX.boing},aformat=channel_layouts=stereo,adelay=60|60[g1]`);
  audio.push(`${SFX.jingle},aformat=channel_layouts=stereo,adelay=7100|7100[g2]`);
  audio.push(`[ca][g1][g2]amix=inputs=3:duration=longest:normalize=0,apad,atrim=0:${FILM.seconds}[a]`);

  const args = [
    "-loop", "1", "-t", "2.25", "-i", "portrait916.jpg",
    ...loop, "-ss", String(start), "-i", "clip.mp4",
    "-i", "polaroid.png",
    "-i", "seal.png",
    "-filter_complex", [...filter, ...audio].join(";"),
    "-map", "[v]", "-map", "[a]",
    "-t", String(FILM.seconds),
    "-c:v", "libx264", "-profile:v", "high", "-level", "4.1", "-preset", "veryfast", "-crf", "21",
    "-pix_fmt", "yuv420p", "-color_range", "tv", "-r", String(fps),
    "-c:a", "aac", "-b:a", "128k", "-ar", "44100",
    "-movflags", "+faststart",
    "-metadata", `title=Santa v. ${inputs.verdict.dogName} — ${inputs.verdict.charge}`,
    "final.mp4",
  ];
  await ffmpeg(args, {
    cwd: dir,
    timeoutMs: 300_000,
    onStderr: (s) => {
      const m = /time=(\d+):(\d+):(\d+\.\d+)/.exec(s);
      if (m && inputs.onProgress) {
        const sec = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
        inputs.onProgress(Math.min(95, Math.round((sec / FILM.seconds) * 90)));
      }
    },
  });
  // Free preview: 540p with the watermark. Public film: 540p clean.
  await fsp.writeFile(path.join(dir, "watermark.ass"), buildWatermarkAss(inputs.caseLabel), "utf8");
  await ffmpeg(
    ["-i", "final.mp4", "-vf", "scale=540:960,subtitles=watermark.ass:fontsdir=fonts", "-c:v", "libx264", "-preset", "veryfast", "-crf", "25", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", "preview.mp4"],
    { cwd: dir, timeoutMs: 120_000 },
  );
  await ffmpeg(
    ["-i", "final.mp4", "-vf", "scale=540:960", "-c:v", "libx264", "-preset", "veryfast", "-crf", "25", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", "public.mp4"],
    { cwd: dir, timeoutMs: 120_000 },
  );
  await ffmpeg(["-ss", "4", "-i", "final.mp4", "-frames:v", "1", "-vf", "scale=540:-2", "-q:v", "3", "poster.jpg"], {
    cwd: dir,
    timeoutMs: 30_000,
  });
  inputs.onProgress?.(100);
  return {
    final: path.join(dir, "final.mp4"),
    preview: path.join(dir, "preview.mp4"),
    publicFilm: path.join(dir, "public.mp4"),
    poster: path.join(dir, "poster.jpg"),
  };
}
