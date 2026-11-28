# ADR-004 — Dynamic rendering; deterministic, versioned verdict catalog

- **Date:** 2026-11-28
- **Status:** Accepted
- **Related:** `next.config.ts`, `src/lib/catalog/*`, `src/lib/cases.ts`

### Decision
1. `cacheComponents` and partial prefetching are **off**. Almost every screen reads per-request cookie or DB state; the classic dynamic model avoids stale private data.
2. Verdicts come from a **deterministic, human-written catalog**: 12 families × 20 premises = 240 premises. There are no LLM calls, so there's no latency, no cost, and no risk of unsafe text. The clue's keyword hits pick the family and premise; the five answers weight the family and supply the opener, method, accomplice, reaction (defense tag) and bargain (sentence, petition request).
3. Every verdict is frozen as an immutable `verdicts` row (version, catalog version, premise id, full text). Renders, orders, public pages and PDFs reference that row, so editing the catalog never changes an existing case.
4. Pickle's approved case is an exact fixture: `Pickle | cheese tax | ABCAB`.
5. Premise ids are positional (`food-01`). Only **append** premises, and bump `CATALOG_VERSION` when text changes.
