// Writes sample Christmas Eve certificates: npx tsx scripts/try-final.ts <outDir>
import fs from "node:fs";
import path from "node:path";
import { renderFinalRulingPdf } from "../src/lib/pdf";
import { FINAL_RULING_AT } from "../src/lib/final";

(async () => {
  const out = process.argv[2] || "previews";
  fs.mkdirSync(out, { recursive: true });
  for (const [outcome, c, u] of [["pardoned", 41, 12], ["upheld", 9, 23]] as const) {
    const pdf = await renderFinalRulingPdf({
      dogName: "Pickle", caseNo: "NP–024", court: "Court of the Philippines",
      charge: "Running an unlicensed cheese tax on the household fridge",
      sentence: "Guard the fridge door, unpaid, until New Year.", outcome, clemency: c, uphold: u, ruledAt: FINAL_RULING_AT,
    });
    fs.writeFileSync(path.join(out, `final-${outcome}.pdf`), pdf);
  }
  console.log("wrote", out);
})();
