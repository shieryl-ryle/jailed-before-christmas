<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Jailed before Christmas — Agent Guide

## Project overview
A mobile-first web app where Santa puts a dog on trial for an absurd, oddly specific, fictional crime built from the owner's clue and five quiz answers. The verdict and the 10-second trial film are free. US$1.99 buys the MP4 and the option to publish; visitors vote free; US$0.99 files one signed petition with a PDF (0 votes). **It must never make a case public without the owner's explicit publish action, never charge twice for one deliverable, and never export one dog's media (or Pickle's demo media) in another customer's purchase.**

## Source of truth
- **Design:** the approved 18-page "Jailed before Christmas — Mobile Screens" PDF. Screens map 1:1 to routes (see README → Screen map). Visual QA: `SCREENS=1 npx playwright test screens`, then `node scripts/compare-screens.cjs`.
- **Decisions:** [`docs/adr/`](./docs/adr/), newest first (ADR-002 stack, ADR-003 payments, ADR-004 rendering + catalog).
- The other `docs/*.md` files are unfilled starter templates; don't treat them as requirements.

## Architecture (one paragraph)
Next.js 16 App Router (`cacheComponents` off). Postgres via `DATABASE_URL` (embedded PGlite when unset; single process, dev only). Private object storage via `src/lib/storage.ts` (local folder or S3/R2). FFmpeg renders run in an inline worker that polls the `renders` table. `pdf-lib` builds the PDFs. Stripe Checkout handles payments, with a local simulator for QA. No accounts: an owner cookie per case plus signed recovery links.

## Map
| Concern | File(s) |
|---|---|
| Schema (append-only) | `src/lib/schema.ts` |
| Charge catalog (240 premises) | `src/lib/catalog/families/*.ts`, generator `src/lib/catalog/generate.ts` |
| Quiz | `src/lib/questions.ts` |
| Drafts, verdict freeze, votes | `src/lib/cases.ts` |
| Uploads / normalization | `src/lib/uploads.ts`, `src/lib/media.ts` |
| Trial film | `src/lib/render.ts`, `src/lib/worker.ts` |
| Orders, fulfilment, refunds | `src/lib/orders.ts`, `src/lib/payments/*` |
| Petitions + PDF | `src/lib/petitions.ts`, `src/lib/pdf.ts` |
| Owner/voter/petition cookies | `src/lib/session.ts`, `src/proxy.ts` |

## Build & run
```
npm install
npm run dev            # http://localhost:3000 (PGlite + local storage + sandbox payments)
```

## Test
```
npm run typecheck && npm run lint
npm test               # vitest (run from a path with an UPPERCASE drive letter on Windows: C:\...)
npm run test:e2e       # Playwright journeys; needs ffmpeg/ffprobe on PATH
```

## Rules
- Prices and product names live only in `PRODUCTS` (`src/lib/payments/provider.ts`). Changing one needs an ADR.
- Fulfil only on a verified provider fact (signed webhook or server-side session lookup). Keep every handler idempotent.
- Verdicts are immutable rows. Don't regenerate text for an existing verdict. Append catalog premises; never reorder them.
- Inside `tx(...)`, use the provided `query`, never the global `q()` (PGlite would deadlock).
- Public responses must never include owner email, case ids, tokens or original uploads.
- Secrets live only in env vars (`.env.example` lists them). Never commit `.env*`.
