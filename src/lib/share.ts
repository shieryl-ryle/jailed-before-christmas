import fsp from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import QRCode from "qrcode";
import { config } from "./config";
import { ffmpeg } from "./ffmpeg";
import { assEscape } from "./render";
import type { VerdictResult } from "./catalog/generate";

/**
 * Social share kit for a published case:
 *   story.jpg  1080×1920  Instagram/Facebook Stories, TikTok photo
 *   post.jpg   1080×1350  feed posts (4:5)
 *   og.jpg     1200×630   link preview (Open Graph / Messenger / Facebook)
 *   video.mp4  trial film + 3 s end card (story layout) for TikTok / Reels
 * Text is drawn by libass from the bundled fonts, like the trial film.
 */
export const SHARE_FILES = {
  story: { file: "story.jpg", type: "image/jpeg" },
  post: { file: "post.jpg", type: "image/jpeg" },
  og: { file: "og.jpg", type: "image/jpeg" },
  video: { file: "video.mp4", type: "video/mp4" },
} as const;
export type ShareVariant = keyof typeof SHARE_FILES;

const C = { cream: "#FFF9E8", paper: "#FFFDF5", green: "#133D32", red: "#B93324", lime: "#E3EDAB" };
const ASS = { red: "&H002433B9", green: "&H00323D13", cream: "&H00E8F9FF", lime: "&H00ABEDE3" };

export interface ShareInputs {
  portrait: string; // local normalized portrait
  film: string; // local final.mp4 (purchased film)
  verdict: VerdictResult;
  caseNo: string; // "NP-024"
  workDir: string;
}

function caseUrl(no: string) {
  return `${config.appUrl}/cases/${no}`;
}

async function qrPng(text: string, size: number) {
  return QRCode.toBuffer(text, { width: size, margin: 1, color: { dark: C.green, light: "#FFFFFF" }, errorCorrectionLevel: "M" });
}

/** Photo in a white exhibit frame with a thin green border, slightly rotated. */
async function framedPhoto(file: string, w: number, h: number, rotateDeg: number) {
  const pad = Math.round(w * 0.02);
  const photo = await sharp(file).rotate().resize(w - pad * 2, h - pad * 2, { fit: "cover", position: sharp.strategy.attention }).toBuffer();
  const framed = await sharp({ create: { width: w, height: h, channels: 4, background: C.paper } })
    .composite([
      { input: photo, left: pad, top: pad },
      { input: Buffer.from(`<svg width="${w}" height="${h}"><rect x="1.5" y="1.5" width="${w - 3}" height="${h - 3}" fill="none" stroke="${C.green}" stroke-width="3"/></svg>`), left: 0, top: 0 },
    ])
    .png()
    .toBuffer();
  return sharp(framed).rotate(rotateDeg, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
}

function assHeader(w: number, h: number) {
  const { red, green, cream, lime } = ASS;
  return `[Script Info]
ScriptType: v4.00+
PlayResX: ${w}
PlayResY: ${h}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Brand,Barlow Condensed ExtraBold,60,${green},${green},${green},&H00000000,0,0,0,0,100,100,1,0,1,0,0,7,0,0,0,1
Style: BrandIt,Instrument Serif,48,${green},${green},${green},&H00000000,0,1,0,0,100,100,0,0,1,0,0,7,0,0,0,1
Style: Kicker,Space Mono,36,${red},${red},${red},&H00000000,0,0,0,0,100,100,4,0,1,0,0,7,0,0,0,1
Style: Guilty,Barlow Condensed ExtraBold,220,${red},${red},${red},&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1
Style: Charge,Instrument Serif,92,${green},${green},${green},&H00000000,0,1,0,0,100,100,0,0,1,0,0,7,0,0,0,1
Style: Help,Barlow Condensed ExtraBold,76,${lime},${lime},${lime},&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1
Style: Url,Space Mono,24,${cream},${cream},${cream},&H00000000,0,0,0,0,100,100,1,0,1,0,0,7,0,0,0,1
Style: Tag,Space Mono,32,${green},${green},${lime},${lime},0,0,0,0,100,100,3,0,3,12,0,7,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
}

/** One text event placed by margins (top-left aligned), so libass wraps within the given width. */
function ev(style: string, x: number, y: number, rightMargin: number, text: string, extra = "") {
  return `Dialogue: 1,0:00:00.00,0:00:05.00,${style},,${x},${rightMargin},${y},,${extra}${text}\n`;
}

interface Layout {
  w: number;
  h: number;
  photo: { x: number; y: number; w: number; h: number; rot: number; framed: boolean };
  seal?: { x: number; y: number; size: number };
  band: { y: number };
  qr: { x: number; y: number; size: number };
  text: (v: VerdictResult, no: string, host: string, name: string) => string;
}

const LAYOUTS: Record<"story" | "post" | "og", Layout> = {
  story: {
    w: 1080, h: 1920,
    photo: { x: 70, y: 190, w: 940, h: 880, rot: -1.6, framed: true },
    seal: { x: 820, y: 900, size: 210 },
    band: { y: 1640 },
    qr: { x: 820, y: 1672, size: 216 },
    text: (v, no, host, name) =>
      ev("Brand", 80, 70, 80, "JAILED") +
      ev("BrandIt", 214, 78, 80, "before Christmas") +
      ev("Tag", 112, 240, 80, "EXHIBIT A", "{\\frz2}") +
      ev("Kicker", 80, 1130, 80, `SANTA'S RULING · ${no.replace("-", "–")}`) +
      ev("Guilty", 72, 1160, 80, "GUILTY.") +
      ev("Charge", 80, 1400, 80, assEscape(v.charge)) +
      ev("Help", 70, 1672, 300, `Help free ${assEscape(name)}?`) +
      ev("Url", 74, 1772, 300, "VOTE FREE · SCAN OR VISIT") +
      ev("Url", 74, 1812, 300, assEscape(host)) +
      ev("Url", 74, 1846, 300, `/cases/${no}`),
  },
  post: {
    w: 1080, h: 1350,
    photo: { x: 60, y: 140, w: 960, h: 640, rot: -1.2, framed: true },
    seal: { x: 860, y: 640, size: 170 },
    band: { y: 1180 },
    qr: { x: 922, y: 1196, size: 138 },
    text: (v, no, host, name) =>
      ev("Brand", 60, 44, 60, "JAILED", "{\\fs52}") +
      ev("BrandIt", 178, 50, 60, "before Christmas", "{\\fs42}") +
      ev("Tag", 96, 180, 60, "EXHIBIT A", "{\\frz1.5\\fs28}") +
      ev("Kicker", 64, 820, 60, `SANTA'S RULING · ${no.replace("-", "–")}`, "{\\fs30}") +
      ev("Guilty", 58, 846, 60, "GUILTY.", "{\\fs150}") +
      ev("Charge", 64, 1012, 60, assEscape(v.charge), "{\\fs64}") +
      ev("Help", 60, 1196, 200, `Help free ${assEscape(name)}?`, "{\\fs58}") +
      ev("Url", 64, 1272, 200, "VOTE FREE · SCAN OR VISIT", "{\\fs20}") +
      ev("Url", 64, 1302, 200, `${assEscape(host)}/cases/${no}`, "{\\fs18}"),
  },
  og: {
    w: 1200, h: 630,
    photo: { x: 0, y: 0, w: 560, h: 630, rot: 0, framed: false },
    seal: { x: 430, y: 500, size: 115 },
    band: { y: 470 },
    qr: { x: 1062, y: 488, size: 124 },
    text: (v, no, host, name) =>
      ev("Kicker", 600, 46, 40, `SANTA'S RULING · ${no.replace("-", "–")}`, "{\\fs26}") +
      ev("Guilty", 594, 70, 40, "GUILTY.", "{\\fs150}") +
      ev("Charge", 600, 236, 40, assEscape(v.charge), "{\\fs58}") +
      ev("Help", 600, 486, 170, `Help free ${assEscape(name)}?`, "{\\fs52}") +
      ev("Url", 602, 556, 170, `VOTE FREE · ${assEscape(host)}/cases/${no}`, "{\\fs15}"),
  },
};

async function renderCard(kind: keyof typeof LAYOUTS, inp: ShareInputs, fontsDir: string, out: string) {
  const L = LAYOUTS[kind];
  const host = new URL(config.appUrl).host;
  const layers: import("sharp").OverlayOptions[] = [];
  if (L.photo.framed) {
    const fp = await framedPhoto(inp.portrait, L.photo.w, L.photo.h, L.photo.rot);
    layers.push({ input: fp, left: L.photo.x - 8, top: L.photo.y - 8 });
  } else {
    const ph = await sharp(inp.portrait).rotate().resize(L.photo.w, L.photo.h, { fit: "cover", position: sharp.strategy.attention }).toBuffer();
    layers.push({ input: ph, left: L.photo.x, top: L.photo.y });
  }
  if (L.seal) {
    const seal = await sharp(path.join(process.cwd(), "assets", "render", "seal.png")).resize(L.seal.size).toBuffer();
    layers.push({ input: seal, left: L.seal.x, top: L.seal.y });
  }
  const bandX = kind === "og" ? 560 : 0;
  layers.push({
    input: Buffer.from(`<svg width="${L.w - bandX}" height="${L.h - L.band.y}"><rect width="100%" height="100%" fill="${C.green}"/></svg>`),
    left: bandX,
    top: L.band.y,
  });
  layers.push({ input: await qrPng(caseUrl(inp.caseNo), L.qr.size), left: L.qr.x, top: L.qr.y });
  const base = path.join(inp.workDir, `${kind}-base.png`);
  await sharp({ create: { width: L.w, height: L.h, channels: 3, background: C.cream } }).composite(layers).png().toFile(base);

  const ass = path.join(inp.workDir, `${kind}.ass`);
  await fsp.writeFile(ass, assHeader(L.w, L.h) + L.text(inp.verdict, inp.caseNo, host, inp.verdict.dogName), "utf8");
  await ffmpeg(
    ["-i", path.basename(base), "-vf", `subtitles=${path.basename(ass)}:fontsdir=${path.relative(inp.workDir, fontsDir).replace(/\\/g, "/")}`, "-frames:v", "1", "-q:v", "2", path.basename(out)],
    { cwd: inp.workDir, timeoutMs: 60_000 },
  );
}

export async function buildShareKit(inp: ShareInputs) {
  await fsp.mkdir(inp.workDir, { recursive: true });
  const fontsDir = path.join(inp.workDir, "fonts");
  await fsp.mkdir(fontsDir, { recursive: true });
  for (const f of await fsp.readdir(config.fontsDir)) await fsp.copyFile(path.join(config.fontsDir, f), path.join(fontsDir, f));
  const files: Record<ShareVariant, string> = {
    story: path.join(inp.workDir, SHARE_FILES.story.file),
    post: path.join(inp.workDir, SHARE_FILES.post.file),
    og: path.join(inp.workDir, SHARE_FILES.og.file),
    video: path.join(inp.workDir, SHARE_FILES.video.file),
  };
  await renderCard("story", inp, fontsDir, files.story);
  await renderCard("post", inp, fontsDir, files.post);
  await renderCard("og", inp, fontsDir, files.og);

  // Share video: the film, then the story card as a 3 s end screen (fade), audio padded with silence.
  await fsp.copyFile(inp.film, path.join(inp.workDir, "film.mp4"));
  await ffmpeg(
    [
      "-i", "film.mp4",
      "-loop", "1", "-t", "3.4", "-i", "story.jpg",
      "-filter_complex",
      [
        "[0:v]fps=30,scale=1080:1920,setsar=1,format=yuv420p[a]",
        "[1:v]fps=30,scale=1080:1920,setsar=1,format=yuv420p[b]",
        "[a][b]xfade=transition=fade:duration=0.4:offset=9.6,format=yuv420p[v]",
        "[0:a]apad=whole_dur=13[au]",
      ].join(";"),
      "-map", "[v]", "-map", "[au]", "-t", "13",
      "-c:v", "libx264", "-profile:v", "high", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", "-color_range", "tv",
      "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart",
      SHARE_FILES.video.file,
    ],
    { cwd: inp.workDir, timeoutMs: 300_000 },
  );
  return files;
}
