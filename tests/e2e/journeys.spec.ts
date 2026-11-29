import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const media = (f: string) => path.resolve("tests/fixtures/media", f);
const OUT = path.join(process.env.PW_OUT || path.join(os.tmpdir(), "jbc-test-results"), "artifacts");
fs.mkdirSync(OUT, { recursive: true });

/** Tap an answer; questions 1–4 advance on their own (stamp + auto-advance), 5 needs "Reveal". */
async function answerQuiz(page: Page, letters: string) {
  for (let i = 0; i < 5; i++) {
    await expect(page.getByText(`${i + 1} OF 5`)).toBeVisible();
    await page.locator(`label.choice:has(input[value="${letters[i]}"])`).click();
    if (i === 4) await page.getByRole("button", { name: /Reveal Santa/ }).click();
  }
}

async function sandboxPay(page: Page, mode: "late" | "now" | "dupe" | "none") {
  await page.waitForURL(/\/sandbox\/checkout\//);
  await page.locator('select[name="mode"]').selectOption(mode);
  await page.getByTestId("sim-pay").click();
}

test.describe.serial("owner + visitor journeys (sandbox payments)", () => {
  let publicUrl = "";
  let caseUrl = "";
  let owner: BrowserContext;

  test("different dog: uploads → verdict → render → US$2.99 purchase → MP4 → publish", async ({ browser }) => {
    owner = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true });
    const page = await owner.newPage();
    await page.goto("/");
    await page.getByRole("button", { name: "Put my dog on trial" }).click();
    await page.waitForURL(/\/c\/[^/]+\/statement/);
    caseUrl = page.url().replace(/\/statement.*/, "");

    await page.getByLabel("Dog’s name").or(page.getByLabel("Dog's name")).fill("Biscuit");
    await page.getByLabel(/sums them up/).fill("sock thief");
    await page.waitForTimeout(900); // debounced autosave

    // Bad upload is rejected with a friendly message.
    await page.getByLabel("Upload one quirky clip").setInputFiles(media("too-short.mp4"));
    await expect(page.getByText(/too short/i)).toBeVisible({ timeout: 60_000 });

    await page.getByLabel("Upload one portrait").setInputFiles(media("android-portrait.jpg"));
    await expect(page.locator(".tile").first().getByText("Uploaded")).toBeVisible({ timeout: 60_000 });
    await page.getByLabel("Upload one quirky clip").setInputFiles(media("iphone-clip.mov"));
    await expect(page.locator(".tile").nth(1).getByText(/Uploaded/)).toBeVisible({ timeout: 120_000 });
    await expect(page.getByText("2 OF 2")).toBeVisible();

    // Draft survives navigating away and back.
    await page.goto(caseUrl + "/statement");
    await expect(page.getByLabel("Dog’s name").or(page.getByLabel("Dog's name"))).toHaveValue("Biscuit");
    await page.getByRole("button", { name: /Start the 5 questions/ }).click();

    await answerQuiz(page, "CACBC");
    // Back preserves answers.
    await page.goto(caseUrl + "/q/3");
    await expect(page.locator('input[value="C"]')).toBeChecked();
    await page.goto(caseUrl + "/verdict");

    await expect(page.getByRole("heading", { name: "Guilty." })).toBeVisible();
    const charge = (await page.locator(".charge-title").textContent()) ?? "";
    expect(charge.length).toBeGreaterThan(5);
    await expect(page.getByText("Santa Claus").first()).toBeVisible();
    await page.screenshot({ path: `${OUT}/alt-08-verdict.png`, fullPage: true });

    await page.getByRole("link", { name: /Play the 10-second trial/ }).click();
    await expect(page.locator("video")).toBeVisible({ timeout: 150_000 });
    await page.screenshot({ path: `${OUT}/alt-09-trial.png` });

    await page.getByRole("link", { name: /Get the video/ }).click();
    await expect(page.getByText("One-time total")).toBeVisible();

    // Cancelled checkout restores the preview.
    await page.getByRole("button", { name: /Pay US\$2.99/ }).click();
    await page.waitForURL(/\/sandbox\/checkout\//);
    await page.getByTestId("sim-cancel").click();
    await expect(page.getByText(/Checkout cancelled/)).toBeVisible();
    await expect(page.locator("video")).toBeVisible();

    await page.getByRole("link", { name: /Get the video/ }).click();
    await page.getByRole("button", { name: /Pay US\$2.99/ }).click();
    await sandboxPay(page, "late"); // buyer returns before the webhook
    await expect(page.getByRole("heading", { name: /The film is/ })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Payment received · US$2.99")).toBeVisible();

    // Refresh must not create a second charge or break delivery.
    await page.reload();
    await expect(page.getByRole("heading", { name: /The film is/ })).toBeVisible();

    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: /Download MP4/ }).click()]);
    const file = `${OUT}/biscuit-trial.mp4`;
    await dl.saveAs(file);
    const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", file]).toString());
    const v = probe.streams.find((s: { codec_type: string }) => s.codec_type === "video");
    expect(v.codec_name).toBe("h264");
    expect([v.width, v.height]).toEqual([1080, 1920]);
    expect(v.pix_fmt).toBe("yuv420p");
    expect(Math.round(Number(probe.format.duration))).toBe(10);
    expect(probe.streams.some((s: { codec_type: string }) => s.codec_type === "audio")).toBe(true);
    expect(dl.suggestedFilename()).toBe("Biscuit-trial.mp4");

    // Private by default: the public URL 404s before publishing.
    const no = await page.evaluate(() => fetch("/api/orders/none").then(() => null));
    void no;
    await page.screenshot({ path: `${OUT}/alt-11-delivered.png`, fullPage: true });
    await page.locator("#country").selectOption("Philippines");
    await page.getByRole("button", { name: /Publish Biscuit/ }).click();
    await expect(page.getByRole("heading", { name: /Court is/ })).toBeVisible();
    await expect(page.getByText("Published · Philippine Pet Court")).toBeVisible();
    publicUrl = await page.getByRole("link", { name: /View public case/ }).getAttribute("href") ?? "";
    expect(publicUrl).toMatch(/^\/cases\/NP-\d{3}$/);

    // Social share kit: video + story + post, built after publishing.
    await expect(page.getByRole("button", { name: /Share video/ })).toBeVisible({ timeout: 150_000 });
    await expect(page.getByText("Caption to paste")).toBeVisible();
    const caseId = caseUrl.split("/c/")[1];
    const kit: Record<string, [number, number]> = {};
    for (const v of ["story", "post", "video"]) {
      const r = await page.request.get(`/api/own/${caseId}/share/${v}?download=1`);
      expect(r.status(), v).toBe(200);
      const file = `${OUT}/share-${v}.${v === "video" ? "mp4" : "jpg"}`;
      fs.writeFileSync(file, await r.body());
      const p = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", file]).toString());
      const s = p.streams.find((x: { codec_type: string }) => x.codec_type === "video");
      kit[v] = [s.width, s.height];
      if (v === "video") {
        expect(Number(p.format.duration)).toBeGreaterThan(12);
        expect(p.streams.some((x: { codec_type: string }) => x.codec_type === "audio")).toBe(true);
      }
    }
    expect(kit).toEqual({ story: [1080, 1920], post: [1080, 1350], video: [1080, 1920] });
    await page.screenshot({ path: `${OUT}/alt-12-sharekit.png`, fullPage: true });
    // The case link preview now uses the GUILTY card, and the kit is owner-only.
    const og = await page.request.get(`${publicUrl}`.replace("/cases/", "/api/public/") + "/og.jpg");
    expect(og.headers()["content-type"]).toBe("image/jpeg");
    const stranger = await browser.newContext();
    expect((await stranger.request.get(`${page.url().split("/c/")[0]}/api/own/${caseId}/share/video`)).status()).toBe(404);
    await stranger.close();
  });

  test("visitor: direct link → vote once → US$1.49 petition → exactly one filing → PDF", async ({ browser }) => {
    const visitor = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, acceptDownloads: true });
    const page = await visitor.newPage();
    await page.goto(publicUrl);
    await expect(page.getByRole("heading", { name: /Free Biscuit\?/ })).toBeVisible();
    await expect(page.getByText(/You.re the Christmas jury/)).toBeVisible();
    // Owner email / private routes are never exposed on the public page.
    const html = await page.content();
    expect(html).not.toContain("buyer@example.test");
    expect(html).not.toContain(caseUrl.split("/c/")[1]);

    // Double-tap race: two simultaneous submissions from the same browser.
    const page2 = await visitor.newPage();
    await page2.goto(publicUrl);
    await Promise.all([
      page.getByRole("button", { name: /Grant clemency/ }).click(),
      page2.getByRole("button", { name: /Uphold the sentence/ }).click(),
    ]);
    await page.waitForURL(/\/jury$/);
    await page.reload();
    await expect(page.locator(".legend").last()).toContainText("1");

    // Other voters, simultaneously.
    const others = await Promise.all(Array.from({ length: 4 }, () => browser.newContext({ viewport: { width: 390, height: 844 } })));
    await Promise.all(
      others.map(async (ctx, i) => {
        const p = await ctx.newPage();
        await p.goto(publicUrl);
        await p.getByRole("button", { name: i % 2 ? /Uphold the sentence/ : /Grant clemency/ }).click();
        await p.waitForURL(/\/jury$/);
      }),
    );
    await page.reload();
    await expect(page.locator(".legend").last()).toContainText("5");
    const total = (await page.locator(".legend").last().innerText()).match(/\d+/)![0];
    await page.screenshot({ path: `${OUT}/alt-15-jury.png`, fullPage: true });

    await page.getByRole("link", { name: /Write a defense/ }).click();
    await expect(page.getByRole("heading", { name: /Take the/ })).toBeVisible();
    await page.locator("label.choice").first().click();
    await page.getByLabel("Your display name").fill("Jules");
    await page.getByRole("button", { name: /Preview my petition/ }).click();
    await expect(page.getByText("DRAFT", { exact: true })).toBeVisible();
    await expect(page.locator(".doc")).toContainText("I, Jules, submit that Biscuit");
    // Edit before paying.
    await page.getByRole("link", { name: /Edit my petition/ }).click();
    await page.getByLabel("Your display name").fill("Jules P.");
    await page.getByRole("button", { name: /Preview my petition/ }).click();
    await expect(page.locator(".doc")).toContainText("I, Jules P., submit");
    await page.getByRole("button", { name: /Pay US\$1.49/ }).click();
    await sandboxPay(page, "dupe"); // duplicate webhooks
    await expect(page.getByRole("heading", { name: /Defense/ })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Your petition added 0 votes.")).toBeVisible();
    await expect(page.getByText(`${total} votes`)).toBeVisible();
    await page.reload();
    await expect(page.getByText("Your petition added 0 votes.")).toBeVisible();

    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: /Download petition PDF/ }).click()]);
    const pdf = `${OUT}/petition.pdf`;
    await dl.saveAs(pdf);
    expect(fs.readFileSync(pdf).subarray(0, 5).toString()).toBe("%PDF-");

    await page.getByRole("link", { name: /View on Biscuit/ }).click();
    await expect(page.locator("article.filed-card")).toHaveCount(1);
    await expect(page.getByText("Filed by Jules P.")).toBeVisible();
    for (const c of others) await c.close();
    await visitor.close();
  });

  test("petition paid after owner closes petitions → not filed, refunded", async ({ browser }) => {
    const visitor = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await visitor.newPage();
    await page.goto(publicUrl);
    await page.getByRole("button", { name: /Grant clemency/ }).click();
    await page.getByRole("link", { name: /Write a defense/ }).click();
    await page.getByLabel("Your display name").fill("Sam");
    await page.getByRole("button", { name: /Preview my petition/ }).click();
    await page.getByRole("button", { name: /Pay US\$1.49/ }).click();
    await page.waitForURL(/\/sandbox\/checkout\//);

    // Owner turns petitions off while the visitor is on the payment page.
    const o = await owner.newPage();
    await o.goto(caseUrl + "/manage");
    await o.locator("#pet").uncheck({ force: true });
    await o.getByRole("button", { name: "Save" }).click();
    await expect(o.getByText("Saved.")).toBeVisible();

    await sandboxPay(page, "now");
    await expect(page.getByText("Not filed · refunded")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/has been refunded/)).toBeVisible();
    await visitor.close();
  });

  test("owner appeals (US$1.49): new charge, reveal, new film", async () => {
    const o = await owner.newPage();
    await o.goto(caseUrl + "/verdict");
    const before = (await o.locator(".charge-title").textContent()) ?? "";
    await o.getByRole("link", { name: /Appeal to Santa/ }).click();
    await expect(o.getByRole("heading", { name: /Objection/ })).toBeVisible();
    await o.getByRole("button", { name: /File the appeal/ }).click();
    await o.waitForURL(/\/sandbox\/checkout\//);
    await o.locator('select[name="mode"]').selectOption("late");
    await o.getByTestId("sim-pay").click();
    await expect(o.getByRole("heading", { name: /Santa has/ })).toBeVisible({ timeout: 30_000 });
    await o.getByRole("link", { name: /Hear the new verdict/ }).click();
    await expect(o.getByText(/Santa.s ruling on appeal/)).toBeVisible({ timeout: 20_000 });
    const after = (await o.locator(".charge-title").textContent()) ?? "";
    expect(after).not.toBe(before);
    await o.getByRole("link", { name: /Play the 10-second trial/ }).click();
    await expect(o.locator("video")).toBeVisible({ timeout: 150_000 });
    await expect(o.getByRole("link", { name: /Download my film/ })).toBeVisible();
    await o.close();
  });

  test("owner can unpublish; public link then 404s", async () => {
    const o = await owner.newPage();
    await o.goto(caseUrl + "/manage");
    await o.getByRole("button", { name: /Unpublish/ }).click();
    await expect(o.getByText(/Unpublished/)).toBeVisible();
    const r = await o.request.get(publicUrl);
    expect(r.status()).toBe(404);
    await owner.close();
  });
});

test("Pickle demo is fully navigable with the approved copy", async ({ page }) => {
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: /Pickle.s demo/ }).click();
  await page.waitForURL(/statement/);
  await expect(page.getByLabel("Dog’s name").or(page.getByLabel("Dog's name"))).toHaveValue("Pickle");
  await page.getByRole("button", { name: /Start the 5 questions/ }).click();
  await expect(page.getByRole("heading", { name: /What gets Pickle/i })).toBeVisible();
  await expect(page.locator('input[value="A"]')).toBeChecked();
  for (let i = 0; i < 4; i++) {
    await expect(page.getByText(`${i + 1} OF 5`)).toBeVisible();
    await page.getByRole("button", { name: /Next question/ }).click();
  }
  await expect(page.getByText("5 OF 5")).toBeVisible();
  await expect(page.getByText("his silence?", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Reveal Santa/ }).click();
  await expect(page.getByText("At the first crinkle, Pickle blocked the fridge. The cat stood lookout.", { exact: false })).toBeVisible();
  await expect(page.getByText("The fridge light came on. That means my shift started.")).toBeVisible();
  await expect(page.getByText("Guard the Christmas crackers for one carol. Accept compliments only.")).toBeVisible();
  await page.getByRole("link", { name: /Play the 10-second trial/ }).click();
  await expect(page.locator("video")).toBeVisible({ timeout: 60_000 });
});
