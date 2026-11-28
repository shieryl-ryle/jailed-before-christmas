import { notFound, redirect } from "next/navigation";
import { config } from "@/lib/config";
import { q, one } from "@/lib/db";
import { newId } from "@/lib/ids";
import { formatUsd } from "@/lib/payments";
import { SIM_SIG_HEADER, signSimEvent } from "@/lib/payments/simulator";

export const metadata = { title: "Sandbox checkout", robots: { index: false } };

type Sim = { id: string; order_id: string; amount_cents: number; product_name: string; status: string; success_url: string; cancel_url: string };

async function deliver(body: object) {
  const raw = JSON.stringify(body);
  await fetch(`${config.appUrl}/api/webhooks/simulator`, {
    method: "POST",
    headers: { "content-type": "application/json", [SIM_SIG_HEADER]: signSimEvent(raw) },
    body: raw,
  }).catch((e) => console.error("[sim] webhook delivery failed", e));
}

async function pay(sid: string, form: FormData) {
  "use server";
  if (config.paymentProvider !== "simulator") notFound();
  const s = await one<Sim>(`select * from sim_sessions where id=$1`, [sid]);
  if (!s) notFound();
  if (s.status === "open") {
    const pi = `sim_pi_${newId(10)}`;
    const email = String(form.get("email") || "buyer@example.test").slice(0, 120);
    await q(`update sim_sessions set status='paid', payment_id=$2, customer_email=$3 where id=$1 and status='open'`, [sid, pi, email]);
    const ev = { id: `sim_evt_${newId(10)}`, type: "paid", orderId: s.order_id, sessionId: sid, paymentId: pi, email, amountCents: s.amount_cents, currency: "usd" };
    const mode = String(form.get("mode") || "late");
    if (mode === "now") await deliver(ev);
    else if (mode === "dupe") {
      await deliver(ev);
      await deliver(ev);
      await deliver({ ...ev, id: `sim_evt_${newId(10)}` }); // different event, same payment
    } else if (mode === "late") {
      // Return the buyer before the webhook lands, like a real provider often does.
      setTimeout(() => void deliver(ev), 2500);
    }
    // mode "none": never send a webhook; the return page must reconcile by asking the provider.
  }
  redirect(s.success_url);
}

async function cancel(sid: string) {
  "use server";
  const s = await one<Sim>(`select * from sim_sessions where id=$1`, [sid]);
  if (!s) notFound();
  await q(`update sim_sessions set status='cancelled' where id=$1 and status='open'`, [sid]);
  redirect(s.cancel_url);
}

export default async function SandboxCheckout({ params }: { params: Promise<{ sid: string }> }) {
  if (config.paymentProvider !== "simulator") notFound();
  const { sid } = await params;
  const s = await one<Sim>(`select * from sim_sessions where id=$1`, [sid]);
  if (!s) notFound();
  return (
    <main style={{ maxWidth: 440, margin: "0 auto", padding: "28px 20px", fontFamily: "system-ui, sans-serif", color: "#1f2937", background: "#f6f7fb", minHeight: "100dvh" }}>
      <p style={{ background: "#fde9a8", padding: "6px 10px", fontSize: 12, borderRadius: 6, fontFamily: "monospace" }}>
        SANDBOX HOSTED CHECKOUT · NO REAL MONEY · replace with Stripe by setting STRIPE_SECRET_KEY
      </p>
      <h1 style={{ fontSize: 22, margin: "18px 0 4px" }}>{s.product_name}</h1>
      <p style={{ fontSize: 34, fontWeight: 700, margin: "0 0 18px" }}>{formatUsd(s.amount_cents)}</p>
      {s.status !== "open" ? (
        <p>This session is {s.status}.</p>
      ) : (
        <form action={pay.bind(null, sid)} style={{ display: "grid", gap: 12 }}>
          <label style={{ display: "grid", gap: 4 }}>
            Email for receipt
            <input name="email" type="email" defaultValue="buyer@example.test" style={{ padding: 10, border: "1px solid #cbd5e1", borderRadius: 6 }} />
          </label>
          <label style={{ display: "grid", gap: 4 }}>
            Card (test)
            <input readOnly value="4242 4242 4242 4242 · 12/34 · 123" style={{ padding: 10, border: "1px solid #cbd5e1", borderRadius: 6, background: "#eef2f7" }} />
          </label>
          <label style={{ display: "grid", gap: 4, fontSize: 14 }}>
            QA: webhook timing
            <select name="mode" defaultValue="late" style={{ padding: 8 }}>
              <option value="late">Return first, webhook 2.5 s later (realistic)</option>
              <option value="now">Webhook before return</option>
              <option value="dupe">Duplicate webhooks</option>
              <option value="none">No webhook (return-page reconciliation)</option>
            </select>
          </label>
          <button type="submit" data-testid="sim-pay" style={{ padding: 14, background: "#635bff", color: "#fff", border: 0, borderRadius: 6, fontSize: 17, fontWeight: 600 }}>
            Pay {formatUsd(s.amount_cents)}
          </button>
        </form>
      )}
      <form action={cancel.bind(null, sid)} style={{ marginTop: 12 }}>
        <button type="submit" data-testid="sim-cancel" style={{ background: "none", border: 0, color: "#4b5563", textDecoration: "underline", cursor: "pointer" }}>
          ← Cancel and return
        </button>
      </form>
    </main>
  );
}
