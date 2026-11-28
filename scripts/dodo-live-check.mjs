// Drives the deployed site to Dodo's hosted checkout (test mode) and reports what the page asks for.
// Usage: node scripts/dodo-live-check.mjs https://your-app.up.railway.app [outDir]
import { chromium } from "@playwright/test";
import fs from "node:fs";

const base = process.argv[2];
const out = process.argv[3] || "test-results/dodo-live";
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(`${base}/how-it-works`);
await page.getByRole("button", { name: /Pickle.s demo/ }).click();
await page.waitForURL(/statement/);
await page.getByRole("button", { name: /Start the 5 questions/ }).click();
for (let i = 1; i <= 5; i++) {
  await page.getByText(`${i} OF 5`).waitFor();
  await page.getByRole("button", { name: i === 5 ? /Reveal Santa/ : /Next question/ }).click();
}
await page.getByRole("heading", { name: "Guilty." }).waitFor();
const caseUrl = page.url().replace(/\/verdict.*/, "");
await page.goto(`${caseUrl}/trial`);
await page.locator("video").waitFor({ timeout: 120_000 });
await page.goto(`${caseUrl}/checkout`);
await page.getByRole("button", { name: /Pay US\$2\.99/ }).click();
await page.waitForURL(/dodopayments\.com/, { timeout: 60_000 });
await page.waitForLoadState("networkidle").catch(() => {});
await page.screenshot({ path: `${out}/dodo-checkout.png`, fullPage: true });
const fields = await page.evaluate(() =>
  [...document.querySelectorAll("input, select, button, iframe")].map((e) => ({
    tag: e.tagName, type: e.getAttribute("type"), name: e.getAttribute("name"), ph: e.getAttribute("placeholder"),
    aria: e.getAttribute("aria-label"), text: (e.textContent || "").trim().slice(0, 40), src: (e.getAttribute("src") || "").slice(0, 80),
  })),
);
console.log(JSON.stringify({ caseUrl, checkoutHost: new URL(page.url()).host, fields }, null, 1));
fs.writeFileSync(`${out}/case-url.txt`, caseUrl);
await b.close();
