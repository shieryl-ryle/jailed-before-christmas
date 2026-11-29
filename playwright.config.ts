import { defineConfig, devices } from "@playwright/test";
import os from "node:os";
import path from "node:path";

// Test output lives outside the project: the dev server reloads pages when files inside it change.
const OUT = process.env.PW_OUT || path.join(os.tmpdir(), "jbc-test-results");

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: path.join(OUT, "runs"),
  timeout: 240_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3000",
    ...devices["iPhone 13"],
    browserName: "chromium",
    viewport: { width: 390, height: 844 },
    trace: "retain-on-failure",
    acceptDownloads: true,
  },
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "npm run dev", url: "http://localhost:3000", reuseExistingServer: true, timeout: 180_000 },
});
