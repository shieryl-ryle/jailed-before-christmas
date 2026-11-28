import { config } from "@/lib/config";
import { handleProviderEvent } from "@/lib/orders";
import { paymentProvider } from "@/lib/payments";

/** Dodo → us. Standard Webhooks signature (DODO_WEBHOOK_SECRET); fulfilment is idempotent. */
export async function POST(req: Request) {
  if (config.paymentProvider !== "dodo") return new Response("disabled", { status: 404 });
  const raw = await req.text();
  const ev = await paymentProvider().verifyWebhook(raw, req.headers);
  if (!ev) return new Response("bad signature", { status: 400 });
  try {
    const result = await handleProviderEvent("dodo", ev);
    return Response.json({ ok: true, result });
  } catch (e) {
    console.error("[dodo webhook]", e);
    return new Response("retry", { status: 500 });
  }
}
