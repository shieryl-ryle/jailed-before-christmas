import os from "node:os";
import path from "node:path";

/** Central, server-only configuration. Every secret is read from the environment. */
const root = process.cwd();

function bool(v: string | undefined, d = false) {
  if (v == null || v === "") return d;
  return ["1", "true", "yes", "on"].includes(v.toLowerCase());
}

export const config = {
  appUrl: (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, ""),
  isProd: process.env.NODE_ENV === "production",
  /** Postgres connection string. When absent, an embedded PGlite database is used (dev/QA only). */
  databaseUrl: process.env.DATABASE_URL || "",
  pgliteDir: process.env.PGLITE_DIR || path.join(root, ".data", "pglite"),
  /** Storage: "local" (private folder outside /public) or "s3" (any S3-compatible bucket, e.g. R2). */
  storageDriver: (process.env.STORAGE_DRIVER || "local") as "local" | "s3",
  storageDir: process.env.STORAGE_DIR || path.join(root, ".data", "storage"),
  s3: {
    bucket: process.env.S3_BUCKET || "",
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT || undefined,
    accessKeyId: process.env.S3_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "",
  },
  // Scratch space outside the project (the dev server reloads on file changes inside it).
  workDir: process.env.RENDER_WORK_DIR || path.join(os.tmpdir(), "jbc-work"),
  ffmpegPath: process.env.FFMPEG_PATH || "ffmpeg",
  ffprobePath: process.env.FFPROBE_PATH || "ffprobe",
  fontsDir: path.join(root, "assets", "fonts"),
  fixturesDir: path.join(root, "assets", "fixtures"),
  /** Run the render worker inside the web process (simple single-box deploys). */
  inlineWorker: bool(process.env.INLINE_WORKER, true),
  /**
   * "dodo" (merchant of record, Philippines-eligible), "stripe", or "simulator" (local sandbox).
   * Defaults to whichever provider has credentials, else the simulator.
   */
  paymentProvider: (process.env.PAYMENT_PROVIDER ||
    (process.env.DODO_API_KEY ? "dodo" : process.env.STRIPE_SECRET_KEY ? "stripe" : "simulator")) as
    | "dodo"
    | "stripe"
    | "simulator",
  allowSimulatorInProd: bool(process.env.ALLOW_SIMULATOR_IN_PRODUCTION),
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || "",
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "",
  },
  dodo: {
    apiKey: process.env.DODO_API_KEY || "",
    /** "test" | "live". Defaults from the key prefix (dodo_live_ → live), else test. */
    mode: (process.env.DODO_MODE || ((process.env.DODO_API_KEY || "").startsWith("dodo_live_") ? "live" : "test")) as "test" | "live",
    webhookSecret: process.env.DODO_WEBHOOK_SECRET || "",
    productFilm: process.env.DODO_PRODUCT_FILM || "",
    productPetition: process.env.DODO_PRODUCT_PETITION || "",
    /** Optional: the Appeal button only shows once this is set. */
    productAppeal: process.env.DODO_PRODUCT_APPEAL || "",
  },
  /** HMAC secret used for signed links and the simulator webhook. */
  appSecret: process.env.APP_SECRET || "dev-only-secret-change-me",
  adminToken: process.env.ADMIN_TOKEN || "",
  /** Public support address shown in the footer, refund policy, terms and checkout. */
  supportEmail: process.env.SUPPORT_EMAIL || "",
  resendApiKey: process.env.RESEND_API_KEY || "",
  emailFrom: process.env.EMAIL_FROM || "",
  /** Launch kill-switches. */
  publishingEnabled: bool(process.env.PUBLISHING_ENABLED, true),
  checkoutEnabled: bool(process.env.CHECKOUT_ENABLED, true),
  upload: {
    maxImageBytes: 25 * 1024 * 1024,
    maxVideoBytes: 200 * 1024 * 1024,
    maxVideoSeconds: 60,
    minVideoSeconds: 1,
  },
};

export function assertSafePaymentConfig() {
  if (config.isProd && config.paymentProvider === "simulator" && !config.allowSimulatorInProd) {
    throw new Error("Simulator checkout is disabled in production. Set DODO_API_KEY (or STRIPE_SECRET_KEY).");
  }
  if (config.paymentProvider === "dodo" && (!config.dodo.apiKey || !config.dodo.productFilm || !config.dodo.productPetition)) {
    throw new Error("Dodo needs DODO_API_KEY, DODO_PRODUCT_FILM and DODO_PRODUCT_PETITION (run `npm run dodo:setup`).");
  }
  if (config.isProd && config.appSecret === "dev-only-secret-change-me") {
    throw new Error("APP_SECRET must be set in production.");
  }
}
