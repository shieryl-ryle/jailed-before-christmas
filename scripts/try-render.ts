// Dev helper: render a trial film from local files. Usage: npx tsx scripts/try-render.ts <portrait> <clip> <outDir>
import { renderTrialFilm } from "../src/lib/render";
const [portrait, clip, out] = process.argv.slice(2);
const verdict = {
  catalogVersion: "x", premiseId: "food-01", family: "food", familyLabel: "Food crimes", dogName: "Pickle", clue: "cheese tax",
  charge: "Unlicensed cheese taxation", finding: "", defense: "", sentence: "", request: "",
  captions: { charge: "Unlicensed cheese taxation", defense: "The fridge light came on.", sentence: "Guard the Christmas crackers for one carol." },
  petitionArgs: [],
} as never;
const t0 = Date.now();
renderTrialFilm({ portrait, clip, verdict, caseLabel: "NP-024", workDir: out, onProgress: (p) => process.stdout.write(p + " ") })
  .then((r) => console.log("\n", r, (Date.now() - t0) + "ms"))
  .catch((e) => { console.error(e); process.exit(1); });
