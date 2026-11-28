// Dev helper: render the film's sound cues to WAV for listening. Usage: npx tsx scripts/try-sfx.ts <outDir>
import path from "node:path";
import { soundEffects } from "../src/lib/render";
import { ffmpeg } from "../src/lib/ffmpeg";
const out = process.argv[2];
const s = soundEffects();
(async () => {
  for (const [name, f] of Object.entries(s)) await ffmpeg(["-f", "lavfi", "-i", f, "-ac", "2", path.join(out, `${name}.wav`)]);
  console.log("ok");
})().catch((e) => { console.error(String(e).slice(-800)); process.exit(1); });
