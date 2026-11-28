// Generates phone-like upload fixtures into tests/fixtures/media (run: npm run media:fixtures).
//  - android-portrait.jpg   JPEG stored sideways with EXIF Orientation=6 (must be auto-rotated)
//  - iphone-portrait.heic   HEIF container (AV1-coded; real iPhone HEIC is HEVC-coded → FFmpeg fallback)
//  - iphone-clip.mov        HEVC 'hvc1' 1920x1080 + display-matrix rotation 90° + AAC (iPhone portrait video)
//  - android-clip.mp4       H.264 720x1280, NO audio track
//  - too-short.mp4          0.4 s clip (must be rejected)
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { ffmpeg } from "../src/lib/ffmpeg";

const out = path.resolve("tests/fixtures/media");
fs.mkdirSync(out, { recursive: true });
const art = path.resolve("public/art/fridge.png");

async function main() {
  const ill = await sharp(art).resize(700, 700, { fit: "inside" }).toBuffer();
  const portrait = await sharp({ create: { width: 900, height: 1200, channels: 3, background: "#d8c7a4" } })
    .composite([{ input: ill, gravity: "center" }])
    .jpeg()
    .toBuffer();
  // Store rotated 90° CCW, flagged Orientation=6 so a correct reader turns it upright.
  await sharp(portrait).rotate(-90).withMetadata({ orientation: 6 }).jpeg({ quality: 90 }).toFile(path.join(out, "android-portrait.jpg"));
  await sharp(portrait).heif({ compression: "av1", quality: 60 }).toFile(path.join(out, "iphone-portrait.heic"));

  const src = path.join(out, "_src.png");
  await sharp({ create: { width: 1920, height: 1080, channels: 3, background: "#eceed9" } })
    .composite([{ input: await sharp(art).rotate(-90).resize(900, 900, { fit: "inside" }).toBuffer(), gravity: "center" }])
    .png()
    .toFile(src);
  const land = path.join(out, "_land.mov");
  await ffmpeg([
    "-loop", "1", "-i", src, "-f", "lavfi", "-i", "sine=frequency=520:sample_rate=48000",
    "-vf", "zoompan=z='1+0.0015*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=150:s=1920x1080:fps=30,format=yuv420p",
    "-t", "5", "-c:v", "libx265", "-preset", "ultrafast", "-tag:v", "hvc1", "-c:a", "aac", "-shortest", land,
  ]);
  await ffmpeg(["-display_rotation:v:0", "90", "-i", land, "-c", "copy", path.join(out, "iphone-clip.mov")]);
  await ffmpeg([
    "-loop", "1", "-i", portrait.length ? path.join(out, "android-portrait.jpg") : src,
    "-vf", "scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,zoompan=z='1+0.002*on':d=120:s=720x1280:fps=30,format=yuv420p",
    "-t", "4", "-c:v", "libx264", "-preset", "veryfast", "-an", path.join(out, "android-clip.mp4"),
  ]);
  await ffmpeg(["-f", "lavfi", "-i", "color=c=green:s=320x240:d=0.4", "-c:v", "libx264", "-t", "0.4", path.join(out, "too-short.mp4")]);
  fs.rmSync(src);
  fs.rmSync(land);
  console.log("wrote", fs.readdirSync(out));
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
