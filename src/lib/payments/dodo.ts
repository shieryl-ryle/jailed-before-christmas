import crypto from "node:crypto";
import { config } from "../config";
import { PRODUCTS, type PaymentProvider, type SessionStatus, type VerifiedEvent } from "./provider";

/**
 * Dodo Payments (merchant of record). Hosted checkout sessions on fixed-price products that are
 * created from PRODUCTS by `npm run dodo:setup`. Webhooks follow the Standard Webhooks spec.
 * Amounts are integers in minor units (cents). Dodo may add sales tax on top of the price, so a
 * payment matches an order when either the charged total or the pre-tax amount equals the price.
 */
export const DODO_HOSTS = { test: "https://test.dodopayments.com", live: "https://live.dodopayments.com" } as const;

type Json = Record<string, unknown>;

export function dodoApi(apiKey = config.dodo.apiKey, mode = config.dodo.mode) {
  const base = DODO_HOSTS[mode];
  return async function call<T = Json>(method: string, path: string, body?: unknown): Promise<T> {
    const r = await fetch(`${base}${path}`, {
      method,
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await r.text();
    if (!r.ok) throw new Error(`Dodo ${method} ${path} → ${r.status}: ${text.slice(0, 500)}`);
    return (text ? JSON.parse(text) : {}) as T;
  };
}

interface DodoPayment {
  payment_id: string;
  status: string | null;
  total_amount: number;
  tax?: number | null;
  currency: string;
  metadata?: Record<string, unknown> | null;
  customer?: { email?: string | null } | null;
  checkout_session_id?: string | null;
  product_cart?: Array<{ product_id: string; quantity?: number }> | null;
}

function amountsOf(p: DodoPayment) {
  const total = Number(p.total_amount);
  const tax = Number(p.tax ?? 0);
  return { amountCents: total, amountCandidates: tax > 0 ? [total, total - tax] : [total] };
}

/** Buyers may pay in local currency (e.g. PHP), so match on the product rather than the USD amount. */
function productMatches(p: DodoPayment) {
  const kind = p.metadata?.kind;
  const want =
    kind === "film" ? config.dodo.productFilm : kind === "petition" ? config.dodo.productPetition : kind === "appeal" ? config.dodo.productAppeal : "";
  return !!want && !!p.product_cart?.length && p.product_cart.every((i) => i.product_id === want && (i.quantity ?? 1) === 1);
}

/** Standard Webhooks verification (https://www.standardwebhooks.com/). */
export function verifyStandardWebhook(raw: string, headers: Headers, secret: string, toleranceSec = 300) {
  const id = headers.get("webhook-id");
  const ts = headers.get("webhook-timestamp");
  const sigHeader = headers.get("webhook-signature");
  if (!id || !ts || !sigHeader || !secret) return false;
  const now = Math.floor(Date.now() / 1000);
  const t = Number(ts);
  if (!Number.isFinite(t) || Math.abs(now - t) > toleranceSec) return false;
  const key = Buffer.from(secret.startsWith("whsec_") ? secret.slice(6) : secret, "base64");
  const expected = crypto.createHmac("sha256", key).update(`${id}.${ts}.${raw}`).digest("base64");
  return sigHeader.split(" ").some((part) => {
    const [ver, sig] = part.split(",");
    if (ver !== "v1" || !sig) return false;
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
}

export function dodoProvider(): PaymentProvider {
  const api = dodoApi();
  const productId = { film: config.dodo.productFilm, petition: config.dodo.productPetition, appeal: config.dodo.productAppeal };
  const verifiedPrices = new Map<string, boolean>();

  /** Refuse to sell if a Dodo product's price drifted from PRODUCTS (checked once per process). */
  async function assertPrice(kind: keyof typeof PRODUCTS) {
    const id = productId[kind];
    if (verifiedPrices.get(id)) return;
    const prod = await api<{ price?: { price?: number; currency?: string } }>("GET", `/products/${id}`);
    const want = PRODUCTS[kind];
    if (prod.price?.price !== want.amountCents || (prod.price?.currency ?? "").toLowerCase() !== want.currency) {
      throw new Error(`Dodo product ${id} is priced ${prod.price?.price} ${prod.price?.currency}; expected ${want.amountCents} ${want.currency}. Run npm run dodo:setup.`);
    }
    verifiedPrices.set(id, true);
  }

  async function payment(id: string) {
    return api<DodoPayment>("GET", `/payments/${encodeURIComponent(id)}`);
  }

  return {
    name: "dodo",
    // Dodo's hosted checkout offers cards plus the wallets enabled on the account (Apple Pay / Google Pay).
    methods: () => (process.env.DODO_WALLETS === "0" ? ["card"] : ["wallet", "card"]),
    async createCheckout(req) {
      await assertPrice(req.kind);
      const s = await api<{ session_id: string; checkout_url: string }>("POST", "/checkouts", {
        product_cart: [{ product_id: productId[req.kind], quantity: 1 }],
        return_url: req.successUrl,
        cancel_url: req.cancelUrl,
        metadata: { order_id: req.orderId, kind: req.kind },
      });
      if (!s.checkout_url) throw new Error("Dodo returned no checkout_url");
      return { url: s.checkout_url, sessionId: s.session_id };
    },
    async verifyWebhook(raw, headers) {
      if (!verifyStandardWebhook(raw, headers, config.dodo.webhookSecret)) return null;
      const body = JSON.parse(raw) as { type?: string; data?: { payment_id?: string } };
      const id = headers.get("webhook-id")!;
      const type = body.type ?? "";
      const paymentId = body.data?.payment_id;
      const ev: VerifiedEvent = { id, type: "ignored", paymentId };
      if (!paymentId) return ev;
      if (type === "payment.succeeded" || type === "payment.failed" || type === "payment.cancelled") {
        // Read the payment back from the API: authoritative status, amount, metadata and email.
        const p = await payment(paymentId);
        Object.assign(ev, {
          orderId: typeof p.metadata?.order_id === "string" ? p.metadata.order_id : undefined,
          sessionId: p.checkout_session_id ?? undefined,
          email: p.customer?.email ?? undefined,
          currency: p.currency,
          productVerified: productMatches(p),
          ...amountsOf(p),
        });
        if (type === "payment.succeeded" && p.status === "succeeded") ev.type = "paid";
        else if (type !== "payment.succeeded") ev.type = "expired";
      } else if (type === "refund.succeeded") {
        const p = await payment(paymentId);
        ev.type = "refunded";
        ev.orderId = typeof p.metadata?.order_id === "string" ? p.metadata.order_id : undefined;
      }
      return ev;
    },
    async getSession(sessionId): Promise<SessionStatus> {
      const s = await api<{ payment_id?: string | null; payment_status?: string | null; created_at?: string }>(
        "GET",
        `/checkouts/${encodeURIComponent(sessionId)}`,
      );
      if (s.payment_id && s.payment_status === "succeeded") {
        const p = await payment(s.payment_id);
        if (p.status === "succeeded") {
          return {
            paid: true,
            expired: false,
            paymentId: p.payment_id,
            email: p.customer?.email ?? undefined,
            currency: p.currency,
            sessionId,
            productVerified: productMatches(p),
            ...amountsOf(p),
          };
        }
      }
      // Sessions live 24 h; after that with no successful payment the order is abandoned.
      const age = s.created_at ? Date.now() - Date.parse(s.created_at) : 0;
      return { paid: false, expired: age > 24 * 3600 * 1000 };
    },
    async refund(paymentId, orderId) {
      await api("POST", "/refunds", { payment_id: paymentId, reason: `Automatic refund for order ${orderId}` });
    },
  };
}
