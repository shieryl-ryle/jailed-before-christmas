import { redirect } from "next/navigation";
import { Headline, SiteFooter, SiteHeader } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { config } from "@/lib/config";
import { q } from "@/lib/db";
import { signLink } from "@/lib/ids";
import { sendEmail } from "@/lib/email";

export const metadata = { title: "Find my film", robots: { index: false } };

async function requestLinks(form: FormData) {
  "use server";
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 160);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) redirect("/recover?bad=1");
  const rows = await q<{ order_id: string; kind: string; case_id: string; petition_id: string | null; dog_name: string }>(
    `select o.id as order_id, o.kind, o.case_id, o.petition_id, c.dog_name from orders o join cases c on c.id=o.case_id
     where lower(o.customer_email)=$1 and o.status='fulfilled' order by o.fulfilled_at desc limit 10`,
    [email],
  );
  if (rows.length) {
    const lines = rows.map((r) =>
      r.kind === "film"
        ? `${r.dog_name}'s trial film: ${config.appUrl}/api/download/film/${r.order_id}?sig=${signLink(`film:${r.order_id}`, 7 * 86400)}\nManage ${r.dog_name}'s case: ${config.appUrl}/c/${r.case_id}/recover?sig=${signLink(`owner:${r.case_id}`, 7 * 86400)}`
        : `Your petition PDF for ${r.dog_name}: ${config.appUrl}/api/download/petition/${r.petition_id}?sig=${signLink(`petition:${r.petition_id}`, 7 * 86400)}`,
    );
    await sendEmail(email, "Your Jailed before Christmas downloads", `Here are your private links (valid for 7 days):\n\n${lines.join("\n\n")}\n\nIf you didn't ask for this, ignore this email.`);
  }
  // Same response either way, so the form can't be used to discover who bought what.
  redirect("/recover?sent=1");
}

export default async function RecoverPage({ searchParams }: { searchParams: Promise<{ sent?: string; bad?: string }> }) {
  const sp = await searchParams;
  const emailOn = !!(config.resendApiKey && config.emailFrom);
  return (
    <>
      <SiteHeader action={{ label: "Home", href: "/", icon: "arrow-left" }} />
      <main className="screen">
        <p className="kicker">Recover a purchase</p>
        <Headline upper="Find my" italic="film." />
        <p className="lead">Enter the email you used at checkout. We&apos;ll send private download links for your trial films and petitions.</p>
        {sp.sent ? (
          <div className="notice" role="status" style={{ marginTop: 22 }}>If that email has purchases, the links are on their way.</div>
        ) : (
          <form action={requestLinks} className="stack" style={{ marginTop: 22 }}>
            <label className="label" htmlFor="email">Checkout email</label>
            <input id="email" name="email" type="email" className="field" required autoComplete="email" />
            {sp.bad && <p className="form-error">Enter a valid email.</p>}
            <button className="btn" type="submit" disabled={!emailOn}>Email my links <Icon name="arrow-right" size={22} /></button>
            {!emailOn && <p className="hint">Email recovery isn&apos;t switched on yet. Use the private link shown after checkout, or contact support.</p>}
          </form>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
