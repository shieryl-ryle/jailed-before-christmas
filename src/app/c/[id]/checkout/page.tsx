import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { ownedCase } from "@/lib/session";
import { currentRender, getVerdict } from "@/lib/cases";
import { fulfilledFilmOrder } from "@/lib/orders";
import { formatUsd, isSandbox, paymentProvider, PRODUCTS } from "@/lib/payments";
import { buyFilm } from "@/app/pay-actions";
import { config } from "@/lib/config";

export const metadata = { title: "Keep the evidence", robots: { index: false } };

export default async function CheckoutPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ cancelled?: string; err?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  // Returning from a cancelled hosted checkout restores the free preview.
  if (sp.cancelled) redirect(`/c/${id}/trial?cancelled=1`);
  const c = await ownedCase(id);
  if (!c) redirect(`/c/${id}/private`);
  const v = await getVerdict(c.current_verdict_id);
  if (!v) redirect(`/c/${id}/q/1`);
  const r = await currentRender(c);
  if (await fulfilledFilmOrder(c.id, r?.id)) redirect(`/c/${id}/delivered`);
  const p = PRODUCTS.film;
  const methods = paymentProvider().methods();
  const demoBlocked = c.is_demo && !isSandbox();
  const ready = r?.status === "ready";

  return (
    <>
      <SiteHeader action={{ label: "Preview", href: `/c/${id}/trial`, icon: "arrow-left" }} />
      <main className="screen">
        <p className="kicker">One-time purchase</p>
        <h1 className="display">
          Keep the <span className="it block">evidence.</span>
        </h1>
        <div className="product">
          <div className="thumb">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {ready && <img src={`/api/own/${id}/r/${r!.id}/poster`} alt={`Still from ${v.result.dogName}'s trial film`} />}
            <span className="play"><Icon name="play" size={14} /></span>
          </div>
          <div className="body">
            <p className="kicker green" style={{ fontSize: 11.5, color: "var(--muted)" }}>Digital download</p>
            <p className="display xs" style={{ fontSize: 34, textTransform: "none" }}>
              {v.result.dogName}&apos;s
              <span className="it block" style={{ fontSize: "1.05em" }}>trial film.</span>
            </p>
            <p style={{ margin: "6px 0 0", fontSize: 15, fontWeight: 500 }}>10 seconds · 9:16 MP4</p>
          </div>
        </div>
        <div className="price-row">
          <span>Trial video download</span>
          <b>{formatUsd(p.amountCents)}</b>
        </div>
        <div className="price-row total">
          <b style={{ fontSize: 16.5 }}>One-time total</b>
          <span className="price-big">{formatUsd(p.amountCents)}</span>
        </div>
        <form action={buyFilm.bind(null, id)} style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <fieldset style={{ border: 0, padding: 0, margin: "18px 0 0" }} className="stack-sm">
            <legend className="label">Payment method</legend>
            {methods.includes("wallet") && (
              <label className="pay-opt">
                <input type="radio" name="method" value="wallet" defaultChecked />
                <Icon name="wallet" size={24} /> Digital wallet
                <span className="r" />
              </label>
            )}
            {methods.includes("card") && (
              <label className="pay-opt">
                <input type="radio" name="method" value="card" defaultChecked={!methods.includes("wallet")} />
                <Icon name="card" size={24} /> Credit or debit card
                <span className="r" />
              </label>
            )}
          </fieldset>
          <p className="muted" style={{ margin: "14px 0 0" }}>
            Your download unlocks after checkout. You choose whether the case goes public.
          </p>
          <p className="hint" style={{ marginTop: 8 }}>
            <Link href="/refunds">Refund policy</Link>
            {config.supportEmail && <> · Questions? <a href={`mailto:${config.supportEmail}`}>{config.supportEmail}</a></>}
          </p>
          {sp.err && <p className="form-error" role="alert">{sp.err}</p>}
          {demoBlocked && <p className="form-error">Pickle&apos;s demo film isn&apos;t for sale. Start a case for your own dog.</p>}
          {!ready && <p className="form-error">Your trial film is still rendering — the button unlocks when it&apos;s ready.</p>}
          <div className="dock">
            <button className="btn" type="submit" disabled={demoBlocked || !ready}>
              Pay {formatUsd(p.amountCents)} <Icon name="lock" size={22} />
            </button>
            <Link href={`/c/${id}/trial`} className="textlink center">
              Return to free preview <Icon name="arrow-left" size={20} />
            </Link>
          </div>
        </form>
      </main>
    </>
  );
}
