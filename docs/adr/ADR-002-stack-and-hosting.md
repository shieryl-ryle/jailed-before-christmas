# ADR-002 — Stack: Next.js 16 + Postgres + S3 storage + inline FFmpeg worker

- **Date:** 2026-11-28
- **Status:** Accepted
- **Owners:** founder
- **Related:** README, `src/lib/db.ts`, `src/lib/storage.ts`, `src/lib/worker.ts`, `Dockerfile`

### Context
A solo founder must ship before the Ship or Die revenue window closes (2026-12-16 13:00 UTC). The product needs persistent drafts, public cases, votes, orders, an FFmpeg video render and server-side PDFs.

### Options considered
1. **Next.js on Vercel + managed render service** — Pros: zero-ops web. Cons: FFmpeg doesn't fit serverless limits; two vendors to run.
2. **Next.js in one Docker container (web + inline worker) + managed Postgres + S3/R2** — Pros: one deployable, FFmpeg available, cheap. Cons: renders share CPU with web.

### Decision
1. Next.js 16 (App Router, TypeScript), deployed as one Docker container with Debian `ffmpeg`.
2. Postgres via `DATABASE_URL` (`pg`). When unset, embedded **PGlite** is used — local dev/QA only (single process).
3. Private object storage: S3-compatible (Cloudflare R2 recommended) or a persistent volume (`STORAGE_DRIVER=local`). Nothing is web-served directly; every read goes through an ownership / publication / entitlement check.
4. Render queue = the `renders` table (`FOR UPDATE SKIP LOCKED`, 3 attempts, 10-minute lock expiry). The worker runs inside the web process (`INLINE_WORKER=1`) or separately via `npm run worker`.
5. PDFs: `pdf-lib` with the bundled OFL fonts. Captions: libass with the same fonts.
6. No accounts: owners hold an httpOnly per-case token cookie, plus a private unlock link and optional email recovery (signed, expiring links).

### Consequences
- **Easier:** one `docker run`; identical fonts across web, video and PDF.
- **Harder:** scale-out needs `INLINE_WORKER=0` + a separate worker, and S3 storage (not a local volume).
