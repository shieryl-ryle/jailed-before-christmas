import { config } from "@/lib/config";
import { handleProviderEvent } from "@/lib/orders";
import { paymentProvider } from "@/lib/payments";

/** Local sandbox webhook — same verification + idempotency path as Stripe. */
export async function POST(req: Request) {
  if (config.paymentProvider !== "simulator") return new Response("disabled", { status: 404 });
  const raw = await req.text();
  const ev = await paymentProvider().verifyWebhook(raw, req.headers);
  if (!ev) return new Response("bad signature", { status: 400 });
  try {
    return Response.json({ ok: true, result: await handleProviderEvent("simulator", ev) });
  } catch (e) {
    console.error("[sim webhook]", e);
    return new Response("retry", { status: 500 });
  }
}
