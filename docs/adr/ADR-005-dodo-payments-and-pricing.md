# ADR-005: Dodo Payments as the launch provider; prices US$2.99 / US$1.49

- **Date:** 2026-11-28
- **Status:** Accepted
- **Supersedes:** ADR-003 (provider choice and prices; the fulfilment rules still apply)
- **Related:** `src/lib/payments/dodo.ts`, `scripts/dodo-setup.ts`, `/api/webhooks/dodo`

### Context
The founder is an unregistered individual seller in the Philippines, paid out via a local bank or Wise. Stripe doesn't onboard Philippine accounts, and a US account would misrepresent residency. Lemon Squeezy closed new sign-ups on 2026-11-16. Dodo Payments, Creem and Whop all list the Philippines.

### Options considered
1. **Dodo Payments**: officially accepts PH sellers (eligibility is by ID country). It is the merchant of record (handles tax), uses hosted checkout and Standard Webhooks, and costs 4% + US$0.40 (+1.5% on non-US cards).
2. **Creem**: 3.9% + US$0.40, also merchant of record, but payouts cost at least US$7 each.
3. **Whop**: 2.7% + US$0.30, but it is membership-oriented, so a quick buy has more friction.

### Decision
1. Dodo Payments in production, with Stripe and the simulator kept behind the same `PaymentProvider` interface (`PAYMENT_PROVIDER`).
2. Prices: **film US$2.99 (299), petition US$1.49 (149)**. That keeps about US$2.47 and US$1.03 per sale on US cards, against US$1.51 and US$0.55 at the old prices.
3. The Dodo products are created from `PRODUCTS` by `npm run dodo:setup`. At checkout the app checks each product's Dodo price against `PRODUCTS` and refuses to sell if they differ.
4. Fulfilment always reads the payment back from Dodo's API (status, amount, metadata). An order matches if either the charged total or the pre-tax amount equals the server price, because Dodo may add sales tax.

### Consequences
- The approved design's US$1.99 / US$0.99 copy now renders from `PRODUCTS`.
- Fees are higher than Stripe's, in exchange for tax handling and Philippine eligibility.
- Before launch: Dodo identity verification is approved, the payout account is connected, and Dodo is connected to TrustMRR.
