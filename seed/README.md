# Seed data — {{PROJECT_NAME}}

> Known-state data for development, tests, and the demo. Referenced by
> [Demo script](../docs/demo-script.md) and [Methods](../docs/methods.md) (`DS-###`).

**Loader:** `{{path to loader script}}` — reads `{{data file}}`, validates it against the schema,
and loads it. Idempotent; `{{--reset}}` wipes and reseeds.

```
{{seed command}}
{{seed command --reset}}
```

**Data rules:**
- **Synthetic only** — invented records. No real people, customers, or employer data.
- Deterministic: same seed → same data, so tests and the demo are reproducible.
- Labelled as synthetic wherever it is shown in the UI.

## What the seed contains
| Record / case | Type | Why it exists (which flow, rule, or test needs it) |
|---|---|---|
| {{…}} | {{…}} | {{F-### / BR-### / TC-###}} |

## Expected outcomes
Expected results for each case live in `{{tests/fixtures/…}}`, **not** in data the app or the AI
model reads — so the system can't just echo the answer key.
