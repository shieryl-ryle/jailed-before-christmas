// Dev helper: filmstrip of the verdict reveal. Usage: node scripts/reveal-strip.mjs [baseUrl] [outDir]
import { chromium } from "@playwright/test";
import fs from "node:fs";

const base = process.argv[2] || "http://localhost:3000";
const out = process.argv[3] || "previews/reveal";
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.goto(`${base}/how-it-works`);
await page.getByRole("button", { name: /Pickle.s demo/ }).click();
await page.waitForURL(/statement/);
await page.getByRole("button", { name: /Start the 5 questions/ }).click();
for (let i = 1; i <= 5; i++) {
  await page.getByText(`${i} OF 5`).waitFor();
  if (i === 1) await page.screenshot({ path: `${out}/quiz.png` });
  await page.getByRole("button", { name: i === 5 ? /Reveal Santa/ : /Next question/ }).click();
}
await page.waitForURL(/verdict/);
const t0 = Date.now();
for (const ms of [300, 1000, 1600, 1900, 2400, 3200, 4800]) {
  await page.waitForTimeout(Math.max(0, ms - (Date.now() - t0)));
  await page.screenshot({ path: `${out}/t${String(ms).padStart(4, "0")}.png` });
}
await b.close();
console.log("ok");
