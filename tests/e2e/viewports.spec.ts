import { test, expect } from "@playwright/test";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";

const OUT = path.join(process.env.PW_OUT || path.join(os.tmpdir(), "jbc-test-results"), "viewports");

test("no horizontal overflow at 360px on public + demo screens", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const check = async (label: string) => {
    await page.evaluate(() => document.fonts.ready);
    const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    expect(o.sw, `${label} overflows (${o.sw} > ${o.cw})`).toBeLessThanOrEqual(o.cw);
    // Primary buttons must stay tappable (>= 44px tall).
    for (const h of await page.locator(".btn:visible").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) {
      expect(h, `${label} button too small`).toBeGreaterThanOrEqual(44);
    }
  };
  for (const url of ["/", "/how-it-works", "/court", "/cases/NP-024", "/privacy", "/recover"]) {
    await page.goto(url);
    await check(url);
  }
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: /Pickle.s demo/ }).click();
  await page.waitForURL(/statement/);
  await check("statement");
  await page.getByRole("button", { name: /Start the 5 questions/ }).click();
  for (let i = 1; i <= 5; i++) {
    await expect(page.getByText(`${i} OF 5`)).toBeVisible();
    await check(`q${i}`);
    await page.getByRole("button", { name: i === 5 ? /Reveal Santa/ : /Next question/ }).click();
  }
  await expect(page.getByRole("heading", { name: "Guilty." })).toBeVisible();
  await check("verdict");
  await page.getByRole("link", { name: /Play the 10-second trial/ }).click();
  await expect(page.locator("video")).toBeVisible({ timeout: 60_000 });
  await check("trial");
  await page.getByRole("link", { name: /Get the video/ }).click();
  await check("checkout");
  await ctx.close();
});

test("desktop layouts render (1280px)", async ({ browser }) => {
  test.skip(!process.env.SCREENS, "set SCREENS=1 to capture desktop screenshots");
  fs.mkdirSync(OUT, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await ctx.newPage();
  for (const [name, url] of [["landing", "/"], ["court", "/court"], ["case", "/cases/NP-024"]]) {
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    const o = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
    expect(o).toBe(true);
    await page.screenshot({ path: `${OUT}/desktop-${name}.png` });
  }
  await ctx.close();
});
