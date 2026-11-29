// One-time Dodo Payments setup: creates the two fixed-price products from PRODUCTS and (if the
// API allows) a webhook endpoint for this deployment. Prints the env vars to set.
//
//   DODO_API_KEY=... [OUT_FILE=dodo.env] npx tsx scripts/dodo-setup.ts https://your-app.up.railway.app
//
// Re-running creates NEW products; pass existing ids via DODO_PRODUCT_FILM / DODO_PRODUCT_PETITION
// to only verify them instead.
import { dodoApi } from "../src/lib/payments/dodo";
import { PRODUCTS } from "../src/lib/payments/provider";

const appUrl = (process.argv[2] || process.env.APP_URL || "").replace(/\/$/, "");
const key = process.env.DODO_API_KEY || "";
if (!key) {
  console.error("Set DODO_API_KEY.");
  process.exit(1);
}
const mode = (process.env.DODO_MODE || (key.startsWith("dodo_live_") ? "live" : "test")) as "test" | "live";
const api = dodoApi(key, mode);

async function ensureProduct(kind: keyof typeof PRODUCTS, existing?: string) {
  const p = PRODUCTS[kind];
  if (existing) {
    const prod = await api<{ product_id: string; price?: { price?: number; currency?: string } }>("GET", `/products/${existing}`);
    const ok = prod.price?.price === p.amountCents && (prod.price?.currency ?? "").toLowerCase() === p.currency;
    console.log(`${kind}: existing ${existing} ${ok ? "price OK" : `PRICE MISMATCH (${prod.price?.price} ${prod.price?.currency})`}`);
    return existing;
  }
  const prod = await api<{ product_id: string }>("POST", "/products", {
    name: p.name,
    description: p.description,
    tax_category: "digital_products",
    price: { type: "one_time_price", currency: p.currency.toUpperCase(), price: p.amountCents, discount: 0, purchasing_power_parity: false },
  });
  console.log(`${kind}: created ${prod.product_id} at ${p.amountCents} ${p.currency}`);
  return prod.product_id;
}

async function main() {
  console.log(`Dodo ${mode} mode`);
  const film = await ensureProduct("film", process.env.DODO_PRODUCT_FILM);
  const petition = await ensureProduct("petition", process.env.DODO_PRODUCT_PETITION);
  const appeal = await ensureProduct("appeal", process.env.DODO_PRODUCT_APPEAL);
  const out = [`DODO_PRODUCT_FILM=${film}`, `DODO_PRODUCT_PETITION=${petition}`, `DODO_PRODUCT_APPEAL=${appeal}`];
  if (appUrl && !process.env.SKIP_WEBHOOK) {
    const url = `${appUrl}/api/webhooks/dodo`;
    try {
      const wh = await api<{ id: string }>("POST", "/webhooks", {
        url,
        filter_types: ["payment.succeeded", "payment.failed", "payment.cancelled", "refund.succeeded"],
      });
      const sec = await api<{ secret: string }>("GET", `/webhooks/${wh.id}/secret`);
      out.push(`DODO_WEBHOOK_SECRET=${sec.secret}`);
      console.log(`webhook: created ${wh.id} → ${url}`);
    } catch (e) {
      console.log(`webhook: could not create via API (${String(e).slice(0, 200)}).`);
      console.log(`  Create it in the Dodo dashboard → Developer → Webhooks: URL ${url}`);
      console.log("  events: payment.succeeded, payment.failed, payment.cancelled, refund.succeeded; copy its secret into DODO_WEBHOOK_SECRET.");
    }
  }
  if (process.env.OUT_FILE) {
    (await import("node:fs")).writeFileSync(process.env.OUT_FILE, out.join("\n") + "\n");
    console.log(`\nWrote ${out.map((l) => l.split("=")[0]).join(", ")} to ${process.env.OUT_FILE}`);
  } else console.log("\nSet these env vars:\n" + out.join("\n"));
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
