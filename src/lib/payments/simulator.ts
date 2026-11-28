import { config } from "../config";
import { q, one } from "../db";
import { hmac, newId, safeEqual } from "../ids";
import { PRODUCTS, type PaymentProvider, type VerifiedEvent } from "./provider";

/**
 * Local sandbox "hosted checkout" for QA without provider credentials. It speaks the same
 * contract as Stripe: a hosted page, an HMAC-signed webhook, session lookup and refunds.
 * It is refused in production unless ALLOW_SIMULATOR_IN_PRODUCTION=1.
 */
export const SIM_SIG_HEADER = "x-sim-signature";

export function signSimEvent(body: string) {
  return hmac(`sim-webhook.${body}`);
}

export function simulatorProvider(): PaymentProvider {
  return {
    name: "simulator",
    methods: () => ["wallet", "card"],
    async createCheckout(req) {
      const p = PRODUCTS[req.kind];
      const id = `sim_cs_${newId(12)}`;
      await q(
        `insert into sim_sessions (id, order_id, amount_cents, product_name, success_url, cancel_url) values ($1,$2,$3,$4,$5,$6)`,
        [id, req.orderId, p.amountCents, p.name, req.successUrl, req.cancelUrl],
      );
      return { url: `${config.appUrl}/sandbox/checkout/${id}`, sessionId: id };
    },
    async verifyWebhook(raw, headers) {
      const sig = headers.get(SIM_SIG_HEADER) ?? "";
      if (!safeEqual(sig, signSimEvent(raw))) return null;
      return JSON.parse(raw) as VerifiedEvent;
    },
    async getSession(id) {
      const s = await one<{ status: string; payment_id: string; customer_email: string; amount_cents: number }>(
        `select * from sim_sessions where id=$1`,
        [id],
      );
      return {
        paid: s?.status === "paid" || s?.status === "refunded",
        expired: s?.status === "expired" || s?.status === "cancelled",
        paymentId: s?.payment_id ?? undefined,
        email: s?.customer_email ?? undefined,
        amountCents: s?.amount_cents,
        currency: "usd",
      };
    },
    async refund(paymentId) {
      await q(`update sim_sessions set status='refunded' where payment_id=$1`, [paymentId]);
    },
  };
}
