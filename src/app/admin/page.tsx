import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { config } from "@/lib/config";
import { q } from "@/lib/db";
import { safeEqual } from "@/lib/ids";
import { issueRefund } from "@/lib/orders";

// Rendered per request: depends on runtime env (payment mode, admin token).
export const dynamic = "force-dynamic";

export const metadata = { title: "Clerk's office", robots: { index: false } };

async function isAdmin() {
  const v = (await cookies()).get("jbc_admin")?.value ?? "";
  return !!config.adminToken && safeEqual(v, config.adminToken);
}

async function login(form: FormData) {
  "use server";
  const t = String(form.get("token") ?? "");
  if (config.adminToken && safeEqual(t, config.adminToken)) {
    (await cookies()).set("jbc_admin", t, { httpOnly: true, sameSite: "strict", secure: config.isProd, path: "/admin", maxAge: 8 * 3600 });
  }
  redirect("/admin");
}

async function act(form: FormData) {
  "use server";
  if (!(await isAdmin())) redirect("/admin");
  const kind = String(form.get("kind"));
  const id = String(form.get("id"));
  if (kind === "takedown") await q(`update cases set taken_down_at=now(), takedown_reason=$2 where id=$1`, [id, String(form.get("reason") ?? "report")]);
  if (kind === "restore") await q(`update cases set taken_down_at=null, takedown_reason=null where id=$1`, [id]);
  if (kind === "remove-petition") await q(`update petitions set status='removed' where id=$1`, [id]);
  if (kind === "resolve") await q(`update reports set resolved_at=now(), resolution=$2 where id=$1`, [id, String(form.get("resolution") ?? "dismissed")]);
  if (kind === "refund") await issueRefund(id);
  if (kind === "retry-renders") await q(`update renders set status='queued', attempts=0, error=null, progress=0, locked_at=null where status='failed'`);
  redirect("/admin");
}

export default async function Admin() {
  if (!config.adminToken) return <main style={{ padding: 24 }}>Set ADMIN_TOKEN to enable the clerk&apos;s office.</main>;
  if (!(await isAdmin())) {
    return (
      <main className="screen">
        <h1 className="display sm">Clerk&apos;s <span className="it">office</span></h1>
        <form action={login} className="stack" style={{ marginTop: 20 }}>
          <input name="token" type="password" className="field" placeholder="Admin token" aria-label="Admin token" />
          <button className="btn" type="submit">Enter</button>
        </form>
      </main>
    );
  }
  const reports = await q<{ id: string; case_id: string; public_no: string; dog_name: string; reason: string; details: string; petition_id: string | null; created_at: string; taken_down_at: string | null }>(
    `select r.*, c.public_no, c.dog_name, c.taken_down_at from reports r join cases c on c.id=r.case_id where r.resolved_at is null order by r.created_at desc limit 100`,
  );
  const refunds = await q<{ id: string; kind: string; amount_cents: number; note: string; status: string }>(
    `select * from orders where status='refund_required' order by updated_at desc limit 50`,
  );
  const stats = await q<{ kind: string; n: number; cents: number }>(
    `select kind, count(*)::int as n, coalesce(sum(amount_cents),0)::int as cents from orders where status='fulfilled' group by kind`,
  );
  const refunded = await q<{ n: number; cents: number }>(`select count(*)::int as n, coalesce(sum(amount_cents),0)::int as cents from orders where status='refunded'`);
  const failedRenders = (await q<{ n: number }>(`select count(*)::int as n from renders where status='failed'`))[0]?.n ?? 0;
  const btn = { padding: "6px 10px", marginRight: 6 } as const;
  return (
    <main className="screen wide" style={{ fontSize: 15 }}>
      <h1 className="display sm">Clerk&apos;s <span className="it">office</span></h1>
      <section className="callout" style={{ marginTop: 16 }}>
        <b>Sales (fulfilled):</b>{" "}
        {stats.map((s) => `${s.kind}: ${s.n} · US$${(s.cents / 100).toFixed(2)}`).join(" | ") || "none"} · <b>Refunded:</b> {refunded[0]?.n ?? 0} · US${((refunded[0]?.cents ?? 0) / 100).toFixed(2)}
        <p className="hint">Gross only — provider fees, refunds and ad spend must be reconciled from the provider dashboard for contest reporting.</p>
      </section>
      <section className="callout" style={{ marginTop: 12 }}>
        <b>Failed trial-film renders:</b> {failedRenders}
        {failedRenders > 0 && (
          <form action={act} style={{ display: "inline", marginLeft: 8 }}>
            <input type="hidden" name="kind" value="retry-renders" />
            <input type="hidden" name="id" value="all" />
            <button style={btn}>Retry failed renders</button>
          </form>
        )}
      </section>
      <h2 className="label" style={{ marginTop: 22 }}>Open reports ({reports.length})</h2>
      {reports.map((r) => (
        <div key={r.id} className="callout" style={{ marginBottom: 8 }}>
          <b>{r.public_no} · {r.dog_name}</b> — {r.reason} {r.petition_id ? `(petition ${r.petition_id})` : ""} {r.taken_down_at ? "· TAKEN DOWN" : ""}
          <p className="muted" style={{ margin: "4px 0" }}>{r.details}</p>
          <a href={`/cases/${r.public_no}`} target="_blank" rel="noreferrer">open</a>
          <form action={act} style={{ display: "inline" }}><input type="hidden" name="kind" value="takedown" /><input type="hidden" name="id" value={r.case_id} /><input type="hidden" name="reason" value={r.reason} /><button style={btn}>Take down case</button></form>
          {r.petition_id && <form action={act} style={{ display: "inline" }}><input type="hidden" name="kind" value="remove-petition" /><input type="hidden" name="id" value={r.petition_id} /><button style={btn}>Remove petition</button></form>}
          {r.taken_down_at && <form action={act} style={{ display: "inline" }}><input type="hidden" name="kind" value="restore" /><input type="hidden" name="id" value={r.case_id} /><button style={btn}>Restore</button></form>}
          <form action={act} style={{ display: "inline" }}><input type="hidden" name="kind" value="resolve" /><input type="hidden" name="id" value={r.id} /><button style={btn}>Resolve</button></form>
        </div>
      ))}
      <h2 className="label" style={{ marginTop: 22 }}>Refunds needing attention ({refunds.length})</h2>
      {refunds.map((o) => (
        <div key={o.id} className="callout" style={{ marginBottom: 8 }}>
          {o.id} · {o.kind} · US${(o.amount_cents / 100).toFixed(2)} · {o.note}
          <form action={act} style={{ display: "inline", marginLeft: 8 }}><input type="hidden" name="kind" value="refund" /><input type="hidden" name="id" value={o.id} /><button style={btn}>Retry refund</button></form>
        </div>
      ))}
    </main>
  );
}
