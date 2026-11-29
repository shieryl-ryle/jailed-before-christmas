import { test, expect, type Page } from "@playwright/test";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";

/**
 * Design QA: walks Pickle's demo through all 18 approved screens at 390 px wide and saves
 * screenshots at the PDF's pixel width (725 px) for side-by-side comparison.
 * Run: SCREENS=1 npx playwright test screens
 */
const OUT = path.join(process.env.PW_OUT || path.join(os.tmpdir(), "jbc-test-results"), "screens");
test.skip(!process.env.SCREENS, "set SCREENS=1 to capture design screenshots");
test.use({ viewport: { width: 390, height: 843 }, deviceScaleFactor: 725 / 390 });

async function shot(page: Page, n: number) {
  await page.addStyleTag({ content: ".sandbox-banner{display:none!important} nextjs-portal{display:none!important}" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: `${OUT}/p${String(n).padStart(2, "0")}.png` });
}

test("capture all 18 screens", async ({ page, browser }) => {
  await page.goto("/");
  await shot(page, 1);
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: /Pickle.s demo/ }).click();
  await page.waitForURL(/statement/);
  await shot(page, 2);
  await page.getByRole("button", { name: /Start the 5 questions/ }).click();
  for (let i = 1; i <= 5; i++) {
    await expect(page.getByText(`${i} OF 5`)).toBeVisible();
    await shot(page, 2 + i);
    await page.getByRole("button", { name: i === 5 ? /Reveal Santa/ : /Next question/ }).click();
  }
  await expect(page.getByRole("heading", { name: "Guilty." })).toBeVisible();
  await shot(page, 8);
  await page.getByRole("link", { name: /Play the 10-second trial/ }).click();
  const v = page.locator("video");
  await expect(v).toBeVisible({ timeout: 60_000 });
  await v.evaluate((el: HTMLVideoElement) => new Promise<void>((r) => { el.muted = true; el.currentTime = 4; el.onseeked = () => r(); }));
  await shot(page, 9);
  await page.getByRole("link", { name: /Get the video/ }).click();
  await expect(page.getByText("One-time total")).toBeVisible();
  await shot(page, 10);
  await page.getByRole("button", { name: /Pay US\$2.99/ }).click();
  await page.waitForURL(/sandbox/);
  await page.locator('select[name="mode"]').selectOption("now");
  await page.getByTestId("sim-pay").click();
  await expect(page.getByRole("heading", { name: /The film is/ })).toBeVisible({ timeout: 30_000 });
  await page.locator("#country").selectOption("Philippines");
  await shot(page, 11);
  await page.getByRole("button", { name: /Publish Pickle/ }).click();
  await expect(page.getByRole("heading", { name: /Court is/ })).toBeVisible();
  await shot(page, 12);

  const visitor = await browser.newContext({ viewport: { width: 390, height: 843 }, deviceScaleFactor: 725 / 390 });
  const vp = await visitor.newPage();
  await vp.goto("/court?country=Philippines&crime=food");
  await shot(vp, 13);
  await vp.goto("/cases/NP-024");
  await shot(vp, 14);
  await vp.getByRole("button", { name: /Grant clemency/ }).click();
  await vp.waitForURL(/jury/);
  await shot(vp, 15);
  await vp.getByRole("link", { name: /Write a defense/ }).click();
  await vp.getByLabel("Your display name").fill("Jules");
  await shot(vp, 16);
  await vp.getByRole("button", { name: /Preview my petition/ }).click();
  await expect(vp.locator(".doc")).toBeVisible();
  await shot(vp, 17);
  await vp.getByRole("button", { name: /Pay US\$1.49/ }).click();
  await vp.waitForURL(/sandbox/);
  await vp.locator('select[name="mode"]').selectOption("now");
  await vp.getByTestId("sim-pay").click();
  await expect(vp.getByText("Your petition added 0 votes.")).toBeVisible({ timeout: 30_000 });
  await shot(vp, 18);
  await visitor.close();
});
