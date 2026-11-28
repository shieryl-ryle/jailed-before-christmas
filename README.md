# Jailed before Christmas — North Pole Pet Court

Santa puts dogs on trial for the oddly specific crimes only their humans could report.

A mobile-first Next.js app: owner statement → 5 questions → Santa's ruling (free) → personalised 10-second 9:16 trial film (free preview, **US$1.99** to download + option to publish) → public country court with free voting → optional **US$0.99** signed defense petitions with PDF (adds 0 votes).

## Run locally

Requirements: Node ≥ 22, `ffmpeg` + `ffprobe` on PATH.

```bash
npm install
npm run dev                  # http://localhost:3000
```

With no env vars, the app uses embedded Postgres (PGlite, `.data/pglite`), local private storage (`.data/storage`) and the **sandbox checkout simulator**. A yellow banner marks sandbox mode. On first boot it seeds the three example cases (Pickle NP-024, Bao NP-019, Dot NP-011) and renders their films.

Delete `.data/` to reset.

## Test

```bash
npm run typecheck && npm run lint
npm test                      # 16 unit tests: catalog, generator, votes, orders, Stripe webhook adapter
npm run media:fixtures        # builds phone-like test uploads (HEVC MOV + rotation, no-audio MP4, EXIF JPEG)
npm run test:e2e              # 6 Playwright journeys against the dev server
SCREENS=1 npx playwright test screens viewports   # design screenshots (390px, 360px overflow, 1280px)
```

On Windows, run vitest from an uppercase-drive path (`C:\...`). A lowercase `c:` loads Vitest twice.

## Deploy (single container)

1. **Postgres:** Neon, Supabase or Railway. Set `DATABASE_URL`.
2. **Storage:** create a private Cloudflare R2 (or S3) bucket. Set `STORAGE_DRIVER=s3` and `S3_*`.
3. **Stripe:** set `STRIPE_SECRET_KEY` (`sk_test_…` first). Add a webhook endpoint at `https://<domain>/api/webhooks/stripe` for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`, `checkout.session.async_payment_failed` and `charge.refunded`. Put its `whsec_…` in `STRIPE_WEBHOOK_SECRET`.
4. Set `APP_URL`, `APP_SECRET` (random, 32+ chars), `ADMIN_TOKEN`, and the tracker vars. See `.env.example`.
5. Build and run:
   ```bash
   docker build -t jailed .
   docker run -p 3000:3000 --env-file .env jailed
   ```
   Railway, Render and Fly can deploy the Dockerfile directly. One small instance (1 vCPU / 1–2 GB) renders a film in about 6–10 s.

To scale out: set `INLINE_WORKER=0` on the web service and run `npm run worker` as a second service (needs Postgres + S3).

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `APP_URL` | yes | Public origin used in links, share URLs and checkout return URLs |
| `APP_SECRET` | yes (prod) | Signs recovery and download links and sandbox webhooks |
| `DATABASE_URL` | yes (prod) | Postgres. Omit locally for PGlite |
| `STORAGE_DRIVER`, `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | yes (prod) | Private object storage |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | yes (prod) | Payments. Without them the simulator runs, and production refuses to start |
| `NEXT_PUBLIC_TRACKER_SRC`, `NEXT_PUBLIC_TRACKER_SITE_ID`, `NEXT_PUBLIC_TRACKER_ATTR` | before launch | Ship or Die traffic tracker script |
| `ADMIN_TOKEN` | recommended | `/admin`: reports, takedowns, refund retries, sales totals |
| `RESEND_API_KEY`, `EMAIL_FROM` | optional | "Find my film" email recovery |
| `PUBLISHING_ENABLED`, `CHECKOUT_ENABLED` | optional | Launch kill-switches (default on) |
| `INLINE_WORKER`, `SEED_EXAMPLES`, `FFMPEG_PATH`, `FFPROBE_PATH`, `STRIPE_WALLETS` | optional | Ops toggles |

## Screen map (approved PDF → route)

| PDF | Screen | Route |
|---|---|---|
| 1 | Landing | `/` (+ `/how-it-works`) |
| 2 | Owner's statement | `/c/[id]/statement` |
| 3–7 | Personality intake | `/c/[id]/q/1` … `/q/5` |
| 8 | Santa's ruling | `/c/[id]/verdict` |
| 9 | Trial film | `/c/[id]/trial` |
| 10 | Film checkout | `/c/[id]/checkout` → hosted checkout |
| 11 | Delivery + invite a jury | `/c/[id]/delivered` |
| 12 | Court is in session | `/c/[id]/published` (private manage: `/c/[id]/manage`) |
| 13 | Public court | `/court` |
| 14 | Direct-entry case | `/cases/NP-###` |
| 15 | Jury results | `/cases/NP-###/jury` |
| 16 | Defense selection | `/cases/NP-###/defend` |
| 17 | Petition preview | `/cases/NP-###/petition/[pid]` |
| 18 | Defense on record | `/petitions/[pid]/filed` |

Pickle's demo: **How it works → "Walk through Pickle's demo case"**. Demo drafts can't be published (they show the NP-024 example), and they can't be bought in live mode.

## Operations
- `/admin` (needs `ADMIN_TOKEN`): open reports with take-down/restore, petition removal, refunds needing a retry, and gross sales.
- Every public case has a "Report this case" link.
- Owners unpublish from `/c/[id]/manage`. Their private link is shown after purchase.
