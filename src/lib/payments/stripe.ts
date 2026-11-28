import Stripe from "stripe";
import { config } from "../config";
import { PRODUCTS, type PaymentProvider, type VerifiedEvent } from "./provider";

/**
 * Stripe Checkout (hosted). Stripe shows card plus whichever wallets the account has enabled
 * (Apple Pay / Google Pay / Link) on supported devices — no card data touches this server.
 */
export function stripeProvider(): PaymentProvider {
  const stripe = new Stripe(config.stripe.secretKey);
  return {
    name: "stripe",
    methods: () => (process.env.STRIPE_WALLETS === "0" ? ["card"] : ["wallet", "card"]),
    async createCheckout(req) {
      const p = PRODUCTS[req.kind];
      const s = await stripe.checkout.sessions.create(
        {
          mode: "payment",
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: p.currency,
                unit_amount: p.amountCents,
                product_data: { name: p.name, description: p.description },
              },
            },
          ],
          client_reference_id: req.orderId,
          metadata: { order_id: req.orderId, kind: req.kind },
          payment_intent_data: { metadata: { order_id: req.orderId, kind: req.kind } },
          success_url: req.successUrl,
          cancel_url: req.cancelUrl,
          expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
        },
        { idempotencyKey: `checkout-${req.orderId}` },
      );
      return { url: s.url!, sessionId: s.id };
    },
    async verifyWebhook(raw, headers) {
      const sig = headers.get("stripe-signature");
      if (!sig || !config.stripe.webhookSecret) return null;
      let ev: Stripe.Event;
      try {
        ev = stripe.webhooks.constructEvent(raw, sig, config.stripe.webhookSecret);
      } catch {
        return null;
      }
      const out: VerifiedEvent = { id: ev.id, type: "ignored" };
      if (
        ev.type === "checkout.session.completed" ||
        ev.type === "checkout.session.async_payment_succeeded" ||
        ev.type === "checkout.session.expired" ||
        ev.type === "checkout.session.async_payment_failed"
      ) {
        const s = ev.data.object as Stripe.Checkout.Session;
        out.orderId = s.metadata?.order_id ?? s.client_reference_id ?? undefined;
        out.sessionId = s.id;
        out.paymentId = typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id;
        out.email = s.customer_details?.email ?? undefined;
        out.amountCents = s.amount_total ?? undefined;
        out.currency = s.currency ?? undefined;
        if (ev.type === "checkout.session.expired" || ev.type === "checkout.session.async_payment_failed") out.type = "expired";
        else if (s.payment_status === "paid") out.type = "paid";
      } else if (ev.type === "charge.refunded") {
        const ch = ev.data.object as Stripe.Charge;
        out.type = "refunded";
        out.orderId = ch.metadata?.order_id;
        out.paymentId = typeof ch.payment_intent === "string" ? ch.payment_intent : ch.payment_intent?.id;
      }
      return out;
    },
    async getSession(id) {
      const s = await stripe.checkout.sessions.retrieve(id);
      return {
        paid: s.payment_status === "paid",
        expired: s.status === "expired",
        paymentId: typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id,
        email: s.customer_details?.email ?? undefined,
        amountCents: s.amount_total ?? undefined,
        currency: s.currency ?? undefined,
      };
    },
    async refund(paymentId, orderId) {
      await stripe.refunds.create({ payment_intent: paymentId, metadata: { order_id: orderId } }, { idempotencyKey: `refund-${orderId}` });
    },
  };
}
