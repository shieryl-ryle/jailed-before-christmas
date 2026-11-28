// Dev helper: render Pickle's petition PDF. Usage: npx tsx scripts/try-pdf.ts <out.pdf>
import fs from "node:fs";
import { generateVerdict } from "../src/lib/catalog/generate";
import { buildPetitionDoc } from "../src/lib/petitions";
import { renderPetitionPdf } from "../src/lib/pdf";
const v = generateVerdict({ dogName: "Pickle", clue: "cheese tax", answers: { motive: "A", method: "B", accomplice: "C", reaction: "A", bargain: "B" } });
const doc = buildPetitionDoc(v, "NP-024", "Philippines", "plea", "Jules");
renderPetitionPdf(doc, { status: "FILED", filedAt: new Date() }).then((b) => fs.writeFileSync(process.argv[2], b));
