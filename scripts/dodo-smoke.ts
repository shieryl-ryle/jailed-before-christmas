// Smoke test against Dodo (test mode): creates a checkout for each product and reads the session back.
//   DODO_API_KEY=... DODO_PRODUCT_FILM=... DODO_PRODUCT_PETITION=... PAYMENT_PROVIDER=dodo npx tsx scripts/dodo-smoke.ts
import { dodoProvider } from "../src/lib/payments/dodo";

(async () => {
  const p = dodoProvider();
  for (const kind of ["film", "petition"] as const) {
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
