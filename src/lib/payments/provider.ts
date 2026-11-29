/** Products and prices are server-controlled; the client only ever sends an order intent. */
export const PRODUCTS = {
  film: {
    amountCents: 299,
    currency: "usd",
    name: "Trial film download",
    description: "10-second vertical trial film (9:16 MP4) + option to publish your case.",
  },
  petition: {
    amountCents: 149,
    currency: "usd",
    name: "Defense petition: publish + PDF",
    description: "Publishes one signed defense on the public case and unlocks a PDF copy. Adds 0 votes.",
  },
  appeal: {
    amountCents: 149,
    currency: "usd",
    name: "Appeal to Santa",
    description: "Santa reconsiders: a brand-new charge, finding, defense and sentence, plus a new 10-second trial film (MP4).",
  },
} as const;
export type ProductKind = keyof typeof PRODUCTS;

export const formatUsd = (cents: number) => `US$${(cents / 100).toFixed(2)}`;

export type PaymentMethodKind = "wallet" | "card";

export interface CheckoutRequest {
  orderId: string;
  kind: ProductKind;
  successUrl: string;
  cancelUrl: string;
  preferredMethod?: PaymentMethodKind;
}

export interface VerifiedEvent {
  id: string;
  type: "paid" | "expired" | "refunded" | "ignored";
  orderId?: string;
  sessionId?: string;
  paymentId?: string;
  email?: string;
  amountCents?: number;
  /** Acceptable amounts (e.g. total incl. tax and pre-tax). Defaults to [amountCents]. */
  amountCandidates?: number[];
  currency?: string;
  /** Provider confirmed the purchased product is the one for this order (amount may be in local currency). */
  productVerified?: boolean;
}

export interface SessionStatus {
  paid: boolean;
  expired: boolean;
  paymentId?: string;
  email?: string;
  amountCents?: number;
  amountCandidates?: number[];
  currency?: string;
  sessionId?: string;
  productVerified?: boolean;
}

export interface PaymentProvider {
  name: "dodo" | "stripe" | "simulator";
  /** Methods the hosted checkout really offers for this account. */
  methods(): PaymentMethodKind[];
  createCheckout(req: CheckoutRequest): Promise<{ url: string; sessionId: string }>;
  /** Verify signature and normalise the event. Returns null on bad signature. */
  verifyWebhook(rawBody: string, headers: Headers): Promise<VerifiedEvent | null>;
  /** Ask the provider directly (used when the buyer returns before the webhook). */
  getSession(sessionId: string): Promise<SessionStatus>;
  refund(paymentId: string, orderId: string): Promise<void>;
}
