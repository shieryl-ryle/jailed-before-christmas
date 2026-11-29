import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/chrome";
import { GavelGlyph, Icon } from "@/components/marks";
import { OrderWaiter } from "@/components/OrderWaiter";
import { JiggleArt } from "@/components/JiggleArt";
import { ownedCase } from "@/lib/session";
import { getVerdict } from "@/lib/cases";
import { getOrder, reconcileOrder } from "@/lib/orders";
import { appealAvailable, formatUsd, isSandbox, PRODUCTS } from "@/lib/payments";
import { config } from "@/lib/config";
import { buyAppeal } from "@/app/pay-actions";

export const metadata = { title: "Appeal to Santa", robots: { index: false } };

export default async function AppealPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ order?: string; cancelled?: string; err?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const c = await ownedCase(id);
  if (!c) redirect(`/c/${id}/private`);
  const v = await getVerdict(c.current_verdict_id);
  if (!v) redirect(`/c/${id}/q/1`);
  const name = v.result.dogName;
  const price = formatUsd(PRODUCTS.appeal.amountCents);
  const header = <SiteHeader action={{ label: "Verdict", href: `/c/${id}/verdict`, icon: "arrow-left" }} />;

  // Returning from checkout: wait for the verified payment, then announce the new ruling.
  if (sp.order) {
    let order = await getOrder(sp.order);
    if (order && order.case_id !== c.id) order = undefined;
    if (order && ["created", "pending", "paid"].includes(order.status)) {
      await reconcileOrder(order.id).catch(() => {});
      order = await getOrder(order.id);
    }
    if (order?.status === "fulfilled") {
      return (
        <>
          {header}
          <main className="screen">
            <p className="kicker">Appeal granted · {price} paid</p>
            <h1 className="display">Santa has <span className="it block">reconsidered.</span></h1>
            <div className="illus" style={{ marginTop: 20 }}>
              <JiggleArt src="/art/gavel.png" />
            </div>
            <p className="lead">The court has a new ruling for {name}, with a fresh 10-second trial film to keep.</p>
            <div className="dock">
              <Link className="btn" href={`/c/${id}/verdict`}>Hear the new verdict <GavelGlyph width={24} height={24} /></Link>
            </div>
          </main>
        </>
      );
    }
    if (order && ["created", "pending", "paid"].includes(order.status)) {
      return (
        <>
          {header}
          <main className="screen">
            <p className="kicker">Appeal filed</p>
            <h1 className="display">Santa is <span className="it block">deliberating…</span></h1>
            <div style={{ marginTop: 22 }}><OrderWaiter orderId={order.id} /></div>
          </main>
        </>
      );
    }
  }

  return (
    <>
      {header}
      <main className="screen">
        <p className="kicker">Appeal to Santa</p>
        <h1 className="display">Objection, <span className="it block">your honor.</span></h1>
        {sp.cancelled && <div className="notice" role="status">Appeal withdrawn. Nothing was charged.</div>}
        {sp.err && <div className="notice warn" role="alert">{sp.err}</div>}
        <p className="lead">
          Think {name} was framed for <b>{v.result.charge.charAt(0).toLowerCase() + v.result.charge.slice(1)}</b>? Santa will look at the
          same evidence again and issue a brand-new ruling.
        </p>
        <ul className="appeal-list">
          <li><Icon name="check" size={18} /> A new charge {name} has never had before</li>
          <li><Icon name="check" size={18} /> A new finding, defense in {name}&apos;s own words, and sentence</li>
          <li><Icon name="check" size={18} /> A new 10-second trial film, MP4 download included</li>
        </ul>
        <p className="hint">
          The new ruling replaces the current one on {name}&apos;s case{c.published_at ? ", including the public court page (votes stay)" : ""}. Your current film stays downloadable.
        </p>
        <div className="price-row total" style={{ marginTop: 10 }}>
          <b style={{ fontSize: 16.5 }}>Appeal fee</b>
          <span className="price-big">{price}</span>
        </div>
        <div className="dock">
          {appealAvailable() && !(c.is_demo && !isSandbox()) ? (
            <form action={buyAppeal.bind(null, id)}>
              <button className="btn" type="submit">
                File the appeal · {price} <Icon name="lock" size={22} />
              </button>
            </form>
          ) : (
            <p className="form-error">{c.is_demo ? "Pickle's demo can't be appealed. Start a case for your own dog." : "Appeals open soon."}</p>
          )}
          <p className="hint center" style={{ margin: 0 }}>
            <Link href="/refunds">Refund policy</Link>
            {config.supportEmail && <> · Questions? <a href={`mailto:${config.supportEmail}`}>{config.supportEmail}</a></>}
          </p>
          <Link className="textlink center" href={`/c/${id}/verdict`}>Keep the current verdict <Icon name="arrow-left" size={18} /></Link>
        </div>
      </main>
    </>
  );
}
