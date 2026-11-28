export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { config, assertSafePaymentConfig } = await import("./lib/config");
  assertSafePaymentConfig();
  const { getDb } = await import("./lib/db");
  await getDb();
  const { ensureSeeded } = await import("./lib/seed");
  void ensureSeeded();
  if (config.inlineWorker) {
    const { startWorker } = await import("./lib/worker");
    startWorker();
  }
}
