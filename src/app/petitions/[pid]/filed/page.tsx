import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { OrderWaiter } from "@/components/OrderWaiter";
import { getPetition, petitionTokenOk } from "@/lib/petitions";
import { petitionToken } from "@/lib/session";
import { getOrder, reconcileOrder } from "@/lib/orders";
import { tally } from "@/lib/cases";
import { one } from "@/lib/db";
import { formatUsd, PRODUCTS } from "@/lib/payments";

export const metadata = { title: "Defense on record", robots: { index: false } };

export default async function FiledPage({ params, searchParams }: { params: Promise<{ pid: string }>; searchParams: Promise<{ order?: string }> }) {
  const { pid } = await params;
  const sp = await searchParams;
  let p = await getPetition(pid);
  if (!p || !petitionTokenOk(p, await petitionToken(pid))) notFound();
  const c = await one<{ id: string; public_no: string; country: string }>(`select id, public_no, country from cases where id=$1`, [p.case_id]);
  const no = c?.public_no ?? p.document.caseNo;

  let order = sp.order ? await getOrder(sp.order) : p.order_id ? await getOrder(p.order_id) : undefined;
  if (order && order.petition_id !== p.id) order = undefined;
  if (order && ["created", "pending", "paid"].includes(order.status)) {
    await reconcileOrder(order.id).catch(() => {});
    order = await getOrder(order.id);
    p = (await getPetition(pid))!;
  }
  const header = <SiteHeader action={{ label: `${p.document.dogName}’s case`, href: `/cases/${no}`, icon: "arrow-up-right" }} />;

  if (p.status !== "published") {
    const refunded = order && (order.status === "refunded" || order.status === "refund_required");
    return (
      <>
        {header}
        <main className="screen">
          {refunded ? (
            <>
              <p className="kicker">Not filed · refunded</p>
              <h1 className="display">Court <span className="it">closed.</span></h1>
              <p className="lead">
                {p.document.dogName}&apos;s case stopped accepting petitions before your payment completed, so nothing was filed and your {formatUsd(order!.amount_cents)} {order!.status === "refunded" ? "has been refunded" : "is being refunded"}.
              </p>
            </>
          ) : order && ["created", "pending", "paid"].includes(order.status) ? (
            <>
              <p className="kicker">Checkout complete</p>
              <h1 className="display">Filing <span className="it">now…</span></h1>
              <div style={{ marginTop: 22 }}><OrderWaiter orderId={order.id} /></div>
            </>
          ) : (
            <>
              <p className="kicker">Not filed</p>
              <h1 className="display">Still a <span className="it">draft.</span></h1>
              <p className="lead">No payment was taken.</p>
              <div className="dock"><Link className="btn" href={`/cases/${no}/petition/${pid}`}>Back to my petition <Icon name="arrow-right" size={22} /></Link></div>
            </>
          )}
        </main>
      </>
    );
  }

  const t = await tally(p.case_id);
  const [first, ...restWords] = p.document.argumentTitle.split(" ");
  return (
    <>
      {header}
      <main className="screen">
        <div className="ok-line">
          <span className="ok-dot"><Icon name="check" size={14} /></span> Petition published · {formatUsd(order?.amount_cents ?? PRODUCTS.petition.amountCents)} paid
        </div>
        <h1 className="display">Defense <span className="it block">on record.</span></h1>
        <article className="filed-card">
          <div className="top">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/public/${no}/thumb`} alt="" />
            <span>
              <b style={{ display: "block", fontSize: 16.5 }}>{p.document.dogName}&apos;s public case</b>
              <span className="muted small">{p.document.caseNo.replace("-", "–")} · {p.document.court}</span>
            </span>
          </div>
          <div className="body">
            <p className="kicker" style={{ fontSize: 12 }}>Published petition</p>
            <p className="display xs" style={{ textTransform: "none", fontSize: 30 }}>
              {first} <span className="it">{restWords.join(" ")}</span>
            </p>
            <blockquote>“{p.document.quote}”</blockquote>
            <div className="row" style={{ gap: 10 }}>
              <span className="avatar" aria-hidden="true">{p.display_name.charAt(0).toUpperCase()}</span>
              <b>Filed by {p.display_name}</b>
            </div>
            <span className="stamp-filed">FILED</span>
          </div>
        </article>
        <div className="row between" style={{ marginTop: 10 }}>
          <span className="row" style={{ gap: 10 }}><Icon name="scales" size={22} /> Jury tally</span>
          <b>{t.total} votes</b>
        </div>
        <p className="muted" style={{ margin: "10px 0 0" }}>
          {t.clemency} for clemency · {t.uphold} to uphold
          <br />
          Your petition added 0 votes.
        </p>
        <div className="dock">
          <a className="btn" href={`/api/download/petition/${pid}`}>Download petition PDF <Icon name="download" size={24} /></a>
          <Link className="btn outline" href={`/cases/${no}#petition-${pid}`}>View on {p.document.dogName}&apos;s case <Icon name="arrow-up-right" size={22} /></Link>
          <Link className="textlink center" href="/">Start a case for my dog <Icon name="plus" size={20} /></Link>
        </div>
      </main>
    </>
  );
}
