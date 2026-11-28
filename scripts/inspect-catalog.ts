// Dev helper: inspect catalog matching. Usage: npx tsx scripts/inspect-catalog.ts "clue" ABCAB [id...]
import { PREMISES } from "../src/lib/catalog";
import { scoreFamilies, generateVerdict } from "../src/lib/catalog/generate";
import type { Choice } from "../src/lib/questions";
const [clue = "", a = "ABCAB", ...ids] = process.argv.slice(2);
const c = a.split("") as Choice[];
const answers = { motive: c[0], method: c[1], accomplice: c[2], reaction: c[3], bargain: c[4] };
for (const id of ids) { const p = PREMISES.find((x) => x.id === id); console.log(id, p?.charge, "|", p?.excuse, "| kw:", p?.kw.join(",")); }
console.log(scoreFamilies({ dogName: "Rex", clue, answers }));
console.log(JSON.stringify(generateVerdict({ dogName: "Rex", clue, answers }), null, 2));
