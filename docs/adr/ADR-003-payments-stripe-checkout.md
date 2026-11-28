# ADR-003 — Payments: Stripe Checkout (hosted), server-priced, webhook-fulfilled

- **Date:** 2026-11-28
- **Status:** Accepted (pending founder confirmation of account eligibility)
- **Related:** `src/lib/payments/*`, `src/lib/orders.ts`, `/api/webhooks/stripe`

### Context
Contest rules accept only TrustMRR-supported providers (Stripe, Lemon Squeezy, Polar, Paddle, Dodo, Creem, Whop, …). Two micro-prices: US$1.99 (film) and US$0.99 (petition).

### Options considered
1. **Merchant-of-record (Lemon Squeezy / Polar / Creem / Paddle / Dodo)** — Pros: they handle sales tax. Cons: typically ~4–5% + ~US$0.40–0.50 per sale, which takes roughly half of a US$0.99 sale.
2. **Stripe Checkout** — Pros: hosted, PCI-free, wallets (Apple Pay / Google Pay / Link) plus cards; lowest fixed fee (about 2.9% + US$0.30 on US cards, more for international cards and currency conversion). Cons: the founder handles tax registration.

### Decision
1. Stripe Checkout Sessions in `payment` mode with inline `price_data`. **Amounts and product names live only in `PRODUCTS`** on the server.
2. Fulfilment only on a verified provider fact: a signed webhook (`checkout.session.completed` / `async_payment_succeeded`) **or** a server-side `sessions.retrieve` when the buyer returns before the webhook.
3. Idempotency: a `webhook_events` primary key, row lock on the order, status guard, Stripe idempotency keys on session creation and refunds.
4. A duplicate film purchase, or a petition paid after its case closed, is **auto-refunded** (`refund_required → refunded`). Failures surface in `/admin`.
5. A local **simulator** implements the same provider interface for QA without credentials. It is refused in production unless explicitly allowed.

### Consequences
- **Must verify before launch:** the account can sell to the target countries in USD; per-sale fees are acceptable (US$0.99 nets roughly US$0.66 on a US card); TrustMRR is connected; the webhook endpoint and its secret are configured.
