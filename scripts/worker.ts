// Standalone render worker for split deployments (web with INLINE_WORKER=0 + this process).
// Requires DATABASE_URL (Postgres) and shared storage (STORAGE_DRIVER=s3), since PGlite is single-process.
import { getDb } from "../src/lib/db";
import { startWorker } from "../src/lib/worker";
getDb().then(() => startWorker(1000)).catch((e) => { console.error(e); process.exit(1); });
setInterval(() => {}, 1 << 30);
