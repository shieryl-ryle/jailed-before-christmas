import { beforeAll, describe, expect, it, vi } from "vitest";

process.env.PGLITE_DIR = ":memory:";
process.env.STRIPE_SECRET_KEY = "";
process.env.PAYMENT_PROVIDER = "simulator";

const { q, getDb } = await import("@/lib/db");
const { castVote, tally } = await import("@/lib/cases");
const { handleProviderEvent, fulfillOrder, getOrder } = await import("@/lib/orders");

async function mkCase(id: string, extra = "") {
  await q(`insert into cases (id, owner_token_hash, dog_name, public_no, published_at, petitions_enabled, country) values ($1,'h','Rex',$2,now(),true,'Philippines') ${extra}`, [id, `NP-${id}`]);
}

beforeAll(async () => {
  await getDb();
});

describe("votes", () => {
  it("collapses 50 simultaneous taps from one browser into one vote", async () => {
    await mkCase("v1");
    await Promise.all(Array.from({ length: 50 }, (_, i) => castVote("v1", "voter-a", i % 2 ? "uphold" : "clemency")));
    const t = await tally("v1");
    expect(t.total).toBe(1);
  });
  it("counts different browsers separately with correct percentages", async () => {
    await mkCase("v2");
    await Promise.all(["a", "b", "c", "d"].map((v, i) => castVote("v2", v, i < 3 ? "clemency" : "uphold")));
    expect(await tally("v2")).toEqual({ clemency: 3, uphold: 1, total: 4, clemencyPct: 75, upholdPct: 25 });
  });
  it("starts real cases at zero", async () => {
    await mkCase("v3");
    expect((await tally("v3")).total).toBe(0);
  });
});

describe("orders", () => {
  it("fulfils once under duplicate webhooks and concurrent return-page reconciliation", async () => {
    await mkCase("o1");
    await q(`insert into orders (id, kind, case_id, render_id, amount_cents, provider, status) values ('ord1','film','o1','r1',199,'simulator','pending')`);
    const ev = { id: "evt_1", type: "paid" as const, orderId: "ord1", paymentId: "pi_1", amountCents: 199, currency: "usd" };
    const results = await Promise.all([
      handleProviderEvent("simulator", ev),
      handleProviderEvent("simulator", ev),
      fulfillOrder("ord1", ev),
      handleProviderEvent("simulator", { ...ev, id: "evt_2" }),
    ]);
    expect(results).toContain("duplicate");
    expect((await getOrder("ord1"))!.status).toBe("fulfilled");
    expect((await q(`select count(*)::int as n from orders where case_id='o1' and status='fulfilled'`))[0]).toEqual({ n: 1 });
  });
  it("rejects a payment whose amount doesn't match the server price", async () => {
    await mkCase("o2");
    await q(`insert into orders (id, kind, case_id, render_id, amount_cents, provider, status) values ('ord2','film','o2','r2',199,'simulator','pending')`);
    expect(await fulfillOrder("ord2", { amountCents: 1, currency: "usd", paymentId: "pi_2" })).toBe("failed");
  });
  it("refunds a second purchase of the same film instead of double-charging", async () => {
    await mkCase("o3");
    await q(`insert into orders (id, kind, case_id, render_id, amount_cents, provider, status) values ('ord3a','film','o3','r3',199,'simulator','pending'),('ord3b','film','o3','r3',199,'simulator','pending')`);
    await q(`insert into sim_sessions (id, order_id, amount_cents, product_name, success_url, cancel_url, status, payment_id) values ('s3b','ord3b',199,'x','x','x','paid','pi_3b')`);
    expect(await fulfillOrder("ord3a", { paymentId: "pi_3a", amountCents: 199 })).toBe("fulfilled");
    expect(await fulfillOrder("ord3b", { paymentId: "pi_3b", amountCents: 199 })).toBe("refund_required");
    expect((await getOrder("ord3b"))!.status).toBe("refunded");
  });
  it("publishes exactly one petition per payment and refunds if the case closed", async () => {
    await mkCase("p1");
    const doc = JSON.stringify({ caseNo: "NP-p1" });
    await q(`insert into petitions (id, case_id, draft_token_hash, argument_id, display_name, document, status) values ('pt1','p1','h','plea','Jules',$1,'pending_payment'),('pt2','p1','h','plea','Sam',$1,'pending_payment')`, [doc]);
    await q(`insert into orders (id, kind, case_id, petition_id, amount_cents, provider, status) values ('op1','petition','p1','pt1',99,'simulator','pending'),('op2','petition','p1','pt2',99,'simulator','pending')`);
    await Promise.all([fulfillOrder("op1", { paymentId: "pi_p1", amountCents: 99 }), fulfillOrder("op1", { paymentId: "pi_p1", amountCents: 99 })]);
    expect((await q(`select count(*)::int as n from petitions where status='published' and order_id='op1'`))[0]).toEqual({ n: 1 });
    expect((await tally("p1")).total).toBe(0); // petitions add zero votes
    await q(`update cases set published_at=null where id='p1'`);
    expect(await fulfillOrder("op2", { paymentId: "pi_p2", amountCents: 99 })).toBe("refund_required");
    expect((await q(`select status from petitions where id='pt2'`))[0]).toEqual({ status: "refunded" });
    expect((await getOrder("op2"))!.status).toBe("refunded");
  });
});

describe("stripe adapter (offline)", () => {
  it("verifies signed webhooks and normalises checkout.session.completed", async () => {
    vi.resetModules();
    process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_secret";
    const { stripeProvider } = await import("@/lib/payments/stripe");
    const Stripe = (await import("stripe")).default;
    const payload = JSON.stringify({
      id: "evt_test", object: "event", type: "checkout.session.completed",
      data: { object: { id: "cs_test", object: "checkout.session", payment_status: "paid", payment_intent: "pi_test", amount_total: 199, currency: "usd", metadata: { order_id: "ord_x" }, customer_details: { email: "a@b.co" } } },
    });
    const header = new Stripe("sk_test_dummy").webhooks.generateTestHeaderString({ payload, secret: "whsec_test_secret" });
    const p = stripeProvider();
    const ev = await p.verifyWebhook(payload, new Headers({ "stripe-signature": header }));
    expect(ev).toMatchObject({ type: "paid", orderId: "ord_x", paymentId: "pi_test", amountCents: 199, email: "a@b.co" });
    expect(await p.verifyWebhook(payload, new Headers({ "stripe-signature": "t=1,v1=bad" }))).toBeNull();
  });
});

describe("verdicts & appeals", () => {
  async function caseWithMedia(id: string) {
    await q(`insert into cases (id, owner_token_hash, dog_name, clue, answers) values ($1,'h','Momo','sock thief',$2)`, [
      id, JSON.stringify({ motive: "A", method: "A", accomplice: "B", reaction: "C", bargain: "C" }),
    ]);
    await q(`insert into media (id, case_id, kind, status, normalized_key) values ($1,$2,'portrait','ready','k1'),($3,$2,'clip','ready','k2')`, [`${id}p`, id, `${id}c`]);
    await q(`update cases set portrait_media_id=$2, clip_media_id=$3 where id=$1`, [id, `${id}p`, `${id}c`]);
  }
  it("revealing the same answers twice reuses the verdict and render (no duplicate film)", async () => {
    const { ensureVerdict } = await import("@/lib/cases");
    await caseWithMedia("ev1");
    const a = await ensureVerdict("ev1");
    const b = await ensureVerdict("ev1");
    expect(b.verdict.id).toBe(a.verdict.id);
    expect(b.render.id).toBe(a.render.id);
  });
  it("a paid appeal issues exactly one new verdict + render, even with duplicate notifications", async () => {
    const { ensureVerdict, getCase } = await import("@/lib/cases");
    await caseWithMedia("ap1");
    const first = await ensureVerdict("ap1");
    await q(`insert into orders (id, kind, case_id, amount_cents, provider, status) values ('oa1','appeal','ap1',149,'simulator','pending')`);
    const ev = { paymentId: "pi_a1", amountCents: 149, currency: "usd" };
    const r = await Promise.all([fulfillOrder("oa1", ev), fulfillOrder("oa1", ev), fulfillOrder("oa1", ev)]);
    expect(r.filter((x) => x === "fulfilled").length).toBe(3);
    const versions = await q<{ n: number }>(`select count(*)::int as n from verdicts where case_id='ap1'`);
    expect(versions[0].n).toBe(2);
    const c = (await getCase("ap1"))!;
    expect(c.current_verdict_id).not.toBe(first.verdict.id);
    const v = await q<{ premise_id: string; appeal: number }>(`select premise_id, (result->>'appeal')::int as appeal from verdicts where id=$1`, [c.current_verdict_id]);
    expect(v[0].premise_id).not.toBe(first.verdict.premise_id);
    expect(v[0].appeal).toBe(1);
    const o = (await getOrder("oa1"))!;
    expect(o.render_id).toBeTruthy();
    // The appeal film counts as purchased for downloads.
    const { fulfilledFilmOrder } = await import("@/lib/orders");
    expect((await fulfilledFilmOrder("ap1", o.render_id))?.id).toBe("oa1");
  });
});
