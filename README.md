# Jailed before Christmas

**Santa puts dogs on trial for the oddly specific crimes only their humans could report.**

Tell the North Pole Pet Court your dog's name, one word that sums them up, a portrait and a quirky clip, then answer five questions. Santa rules on the spot with a charge, a finding, your dog's own defense, and a harmless Christmas sentence. He also cuts a 10-second trial film from your photos.

**Try it:** _live link coming soon_

<p>
  <img src="docs/screenshots/landing.jpg" width="180" alt="Landing page: Jailed before Christmas, with Pickle as Exhibit A">
  <img src="docs/screenshots/verdict.jpg" width="180" alt="Santa's ruling: Guilty of unlicensed cheese taxation">
  <img src="docs/screenshots/trial-film.jpg" width="180" alt="The 10-second trial film">
  <img src="docs/screenshots/public-case.jpg" width="180" alt="A public case: Free Pickle?">
</p>

## How it works

1. **Name the suspect.** Add your dog's name, one word or phrase, one portrait and one short clip. No account needed, and your case stays private.
2. **Five questions.** The motive, the method, the accomplice, the reaction and the bargain. Santa picks a charge from hundreds on his naughty list.
3. **Santa's ruling (free).** For example: *Pickle, guilty of unlicensed cheese taxation.* "The fridge light came on. That means my shift started."
4. **The trial film (free to watch).** A vertical 10-second film made from your own photo and clip. Keep the MP4 for **US$2.99**.
5. **Invite a jury (optional).** Publish to your country's pet court. Anyone with the link can watch the trial and vote, free. Owners get a ready-made share video and Story/post photos (with a QR code to vote) for TikTok, Instagram and Facebook.
6. **Defense petitions (optional).** If the owner allows them, a visitor can file one signed defense and keep a PDF for **US$1.49**. Petitions never change the vote.
7. **Appeal to Santa (optional).** Think the charge is wrong? For **US$1.49** Santa reviews the same evidence and issues a brand-new ruling and film.
8. **The Christmas Eve final ruling.** Voting closes on December 24. Santa announces every public case as **Pardoned** or **Sentence upheld**, with a free certificate to keep. The court page keeps live leaderboards until then: Most Wanted, Most Pardoned and Toughest Juries.

Every case is fictional comedy built from the owner's answers. Nothing is inferred from photos or video. Cases stay private unless the owner chooses to publish, and owners can unpublish at any time.

<p>
  <img src="docs/screenshots/jury.jpg" width="180" alt="The jury so far: 82% for clemency">
  <img src="docs/screenshots/petition.jpg" width="180" alt="A signed defense petition">
</p>

---

## For developers

A mobile-first Next.js 16 app with Postgres, private S3-compatible storage, an FFmpeg render worker, server-side PDFs and Dodo Payments hosted checkout. Design decisions are recorded in [`docs/adr/`](docs/adr/).

### Run locally

Requirements: Node ≥ 22, with `ffmpeg` and `ffprobe` on your PATH.

```bash
npm install
npm run dev                  # http://localhost:3000
```

With no environment variables, the app uses an embedded Postgres (PGlite), local private storage under `.data/`, and a **sandbox checkout** (marked by a yellow banner, no real money). On first start it seeds three example cases and renders their films. To try the full flow with the demo dog, open **How it works → Walk through Pickle's demo case**. Delete `.data/` to reset.

### Test

```bash
npm run typecheck && npm run lint
npm test                      # unit tests: catalog, generator, votes, orders, Dodo + Stripe adapters
npm run media:fixtures        # phone-like test uploads (HEVC MOV with rotation, silent MP4, EXIF JPEG)
npm run test:e2e              # Playwright: both purchase journeys, voting, petitions, demo
SCREENS=1 npx playwright test screens viewports   # design screenshots at 390px, 360px and 1280px
```

On Windows, run vitest from an uppercase drive path (`C:\...`).

### Deploy

Build the Docker image and run it as one container. It holds the web app and the render worker together.

1. Create a Postgres database and set `DATABASE_URL`.
2. Create a private Cloudflare R2 or S3 bucket, then set `STORAGE_DRIVER=s3` and the `S3_*` variables.
3. Payments use Dodo Payments. Set `DODO_API_KEY`, then run `DODO_API_KEY=… npm run dodo:setup https://<domain>`. It creates the two products and, where Dodo's API allows, the webhook. Copy the `DODO_PRODUCT_*` and `DODO_WEBHOOK_SECRET` values it prints into your environment. The webhook URL is `https://<domain>/api/webhooks/dodo`.
4. Set `APP_URL`, `APP_SECRET` and `ADMIN_TOKEN`, plus the `TRACKER_*` variables from the contest dashboard snippet.
5. Build and start the container:

```bash
docker build -t jailed .
docker run -p 3000:3000 --env-file .env jailed
```

Every variable is listed and explained in [`.env.example`](.env.example). Production refuses to start with the sandbox checkout or without the Dodo product ids.

### Project map

| Area | Where |
|---|---|
| Screens (owner flow) | `src/app/c/[id]/…` (statement, five questions, verdict, trial, checkout, delivery, manage) |
| Screens (public) | `src/app/court`, `src/app/cases/[no]/…`, `src/app/petitions/[pid]/filed` |
| Charge catalog (240 premises) | `src/lib/catalog/` |
| Trial film renderer | `src/lib/render.ts`, `src/lib/worker.ts` |
| Orders and payments | `src/lib/orders.ts`, `src/lib/payments/` |
| Petition PDF | `src/lib/pdf.ts` |

Fonts are licensed under the SIL Open Font License: Barlow Condensed, Instrument Serif, DM Sans, Space Mono and Fondamento.
