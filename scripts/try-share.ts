// Dev helper: build a share kit from local files. Usage: npx tsx scripts/try-share.ts <portrait> <film.mp4> <outDir>
import { generateVerdict } from "../src/lib/catalog/generate";
import { buildShareKit } from "../src/lib/share";
const [portrait, film, workDir] = process.argv.slice(2);
const verdict = generateVerdict({ dogName: "Pickle", clue: "cheese tax", answers: { motive: "A", method: "B", accomplice: "C", reaction: "A", bargain: "B" } });
const t0 = Date.now();
buildShareKit({ portrait, film, verdict, caseNo: "NP-024", workDir })
  .then((f) => console.log(f, Date.now() - t0 + "ms"))
  .catch((e) => { console.error(String(e).slice(-1500)); process.exit(1); });
