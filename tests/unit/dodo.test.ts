import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import crypto from "node:crypto";

const SECRET_RAW = crypto.randomBytes(24);
const SECRET = `whsec_${SECRET_RAW.toString("base64")}`;

process.env.PGLITE_DIR = ":memory:";
process.env.PAYMENT_PROVIDER = "dodo";
process.env.DODO_API_KEY = "dodo_test_dummy";
process.env.DODO_WEBHOOK_SECRET = SECRET;
process.env.DODO_PRODUCT_FILM = "pdt_film";
process.env.DODO_PRODUCT_PETITION = "pdt_pet";

const { dodoProvider, verifyStandardWebhook, DODO_HOSTS } = await import("@/lib/payments/dodo");
const { q, getDb } = await import("@/lib/db");
const { fulfillOrder } = await import("@/lib/orders");

function sign(body: string, id = "msg_1", ts = Math.floor(Date.now() / 1000)) {
  const sig = crypto.createHmac("sha256", SECRET_RAW).update(`${id}.${ts}.${body}`).digest("base64");
  return new Headers({ "webhook-id": id, "webhook-timestamp": String(ts), "webhook-signature": `v1,${sig}` });
}

type Call = { method: string; url: string; body?: unknown };
function mockFetch(routes: Record<string, unknown>) {
  const calls: Call[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const method = init.method ?? "GET";
    calls.push({ method, url, body: init.body ? JSON.parse(String(init.body)) : undefined });
    const path = url.replace(DODO_HOSTS.test, "");
    const res = routes[`${method} ${path}`];
    if (res === undefined) return new Response(JSON.stringify({ message: "no route" }), { status: 404 });
    return new Response(JSON.stringify(res), { status: 200 });
  });
  return calls;
}

beforeAll(async () => {
  await getDb();
});
afterEach(() => vi.unstubAllGlobals());

describe("dodo adapter", () => {
  it("verifies Standard Webhooks signatures and rejects tampering / stale timestamps", () => {
    const body = JSON.stringify({ type: "payment.succeeded" });
    expect(verifyStandardWebhook(body, sign(body), SECRET)).toBe(true);
    expect(verifyStandardWebhook(body + " ", sign(body), SECRET)).toBe(false);
    expect(verifyStandardWebhook(body, sign(body, "msg_1", Math.floor(Date.now() / 1000) - 3600), SECRET)).toBe(false);
    expect(verifyStandardWebhook(body, new Headers({ "webhook-id": "x" }), SECRET)).toBe(false);
  });

  it("creates a hosted checkout on the server-priced product with order metadata", async () => {
    const calls = mockFetch({
      "GET /products/pdt_film": { product_id: "pdt_film", price: { price: 299, currency: "USD" } },
      "POST /checkouts": { session_id: "cks_1", checkout_url: "https://test.checkout.dodopayments.com/session/cks_1" },
    });
    const r = await dodoProvider().createCheckout({ orderId: "ord_9", kind: "film", successUrl: "https://a/s?order=ord_9", cancelUrl: "https://a/c" });
    expect(r).toEqual({ url: "https://test.checkout.dodopayments.com/session/cks_1", sessionId: "cks_1" });
    const post = calls.find((c) => c.method === "POST")!;
    expect(post.url).toBe(`${DODO_HOSTS.test}/checkouts`);
    expect(post.body).toMatchObject({ product_cart: [{ product_id: "pdt_film", quantity: 1 }], metadata: { order_id: "ord_9", kind: "film" }, cancel_url: "https://a/c" });
  });

  it("refuses to sell when the Dodo product price drifted from PRODUCTS", async () => {
    mockFetch({ "GET /products/pdt_pet": { product_id: "pdt_pet", price: { price: 99, currency: "USD" } } });
    await expect(dodoProvider().createCheckout({ orderId: "o", kind: "petition", successUrl: "s", cancelUrl: "c" })).rejects.toThrow(/expected 149/);
  });

  it("turns payment.succeeded into a verified paid event read back from the API (with tax)", async () => {
    mockFetch({
      "GET /payments/pay_1": { payment_id: "pay_1", status: "succeeded", total_amount: 329, tax: 30, currency: "USD", metadata: { order_id: "ord_t" }, customer: { email: "x@y.z" }, checkout_session_id: "cks_t" },
    });
    const body = JSON.stringify({ type: "payment.succeeded", data: { payload_type: "Payment", payment_id: "pay_1" } });
    const ev = await dodoProvider().verifyWebhook(body, sign(body, "msg_9"));
    expect(ev).toMatchObject({ id: "msg_9", type: "paid", orderId: "ord_t", paymentId: "pay_1", email: "x@y.z", amountCandidates: [329, 299] });

    // A taxed payment fulfils a US$2.99 order; a wrong amount does not.
    await q(`insert into cases (id, owner_token_hash) values ('dc1','h')`);
    await q(`insert into orders (id, kind, case_id, render_id, amount_cents, provider, status) values ('ord_t','film','dc1','r',299,'dodo','pending'),('ord_bad','film','dc1','r2',299,'dodo','pending')`);
    expect(await fulfillOrder("ord_t", ev!)).toBe("fulfilled");
    expect(await fulfillOrder("ord_bad", { paymentId: "p", amountCents: 100, amountCandidates: [100], currency: "USD" })).toBe("failed");
  });

  it("accepts a local-currency (PHP) payment for the right product, rejects an unrelated one", async () => {
    mockFetch({
      "GET /payments/pay_php": {
        payment_id: "pay_php", status: "succeeded", total_amount: 19811, currency: "PHP",
        metadata: { order_id: "ord_php", kind: "film" }, checkout_session_id: "cks_php",
        product_cart: [{ product_id: "pdt_film", quantity: 1 }],
      },
    });
    await q(`insert into cases (id, owner_token_hash) values ('dc2','h')`);
    await q(`insert into orders (id, kind, case_id, render_id, amount_cents, provider, status, provider_session_id) values
      ('ord_php','film','dc2','r',299,'dodo','pending','cks_php'),
      ('ord_other','film','dc2','r9',299,'dodo','pending','cks_other')`);
    const body = JSON.stringify({ type: "payment.succeeded", data: { payment_id: "pay_php" } });
    const ev = await dodoProvider().verifyWebhook(body, sign(body, "msg_php"));
    expect(ev).toMatchObject({ type: "paid", currency: "PHP", productVerified: true, sessionId: "cks_php" });
    expect(await fulfillOrder("ord_php", ev!)).toBe("fulfilled");
    // Same PHP amount but wrong session and no product confirmation → rejected.
    expect(await fulfillOrder("ord_other", { paymentId: "x", amountCents: 19811, currency: "PHP", sessionId: "cks_php" })).toBe("failed");
  });

  it("does not fulfil when the API says the payment didn't succeed", async () => {
    mockFetch({ "GET /payments/pay_2": { payment_id: "pay_2", status: "processing", total_amount: 299, currency: "USD", metadata: { order_id: "o2" } } });
    const body = JSON.stringify({ type: "payment.succeeded", data: { payment_id: "pay_2" } });
    expect((await dodoProvider().verifyWebhook(body, sign(body)))!.type).toBe("ignored");
  });

  it("reconciles an early return via the checkout session and refunds by payment id", async () => {
    const calls = mockFetch({
      "GET /checkouts/cks_3": { id: "cks_3", payment_id: "pay_3", payment_status: "succeeded", created_at: new Date().toISOString() },
      "GET /payments/pay_3": { payment_id: "pay_3", status: "succeeded", total_amount: 149, currency: "USD", metadata: {} },
      "POST /refunds": { refund_id: "ref_1", status: "succeeded" },
    });
    const p = dodoProvider();
    expect(await p.getSession("cks_3")).toMatchObject({ paid: true, paymentId: "pay_3", amountCandidates: [149] });
    await p.refund("pay_3", "ord_r");
    expect(calls.at(-1)).toMatchObject({ method: "POST", body: { payment_id: "pay_3" } });
  });
});
