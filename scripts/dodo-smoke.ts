// Smoke test against Dodo (test mode): creates a checkout for each product and reads the session back.
//   DODO_API_KEY=... DODO_PRODUCT_FILM=... DODO_PRODUCT_PETITION=... [DODO_PRODUCT_APPEAL=...] PAYMENT_PROVIDER=dodo npx tsx scripts/dodo-smoke.ts
import { dodoProvider } from "../src/lib/payments/dodo";

(async () => {
  const p = dodoProvider();
  const kinds = (["film", "petition", "appeal"] as const).filter((k) => k !== "appeal" || !!process.env.DODO_PRODUCT_APPEAL);
  for (const kind of kinds) {
    const r = await p.createCheckout({
      orderId: `smoke_${kind}_${Date.now()}`,
      kind,
      successUrl: "https://example.com/ok",
      cancelUrl: "https://example.com/cancel",
    });
    const s = await p.getSession(r.sessionId);
    console.log(kind, "checkout:", r.url.replace(/session\/.*/, "session/…"), "| session:", JSON.stringify(s));
  }
})().catch((e) => {
  console.error(String(e));
  process.exit(1);
});
