import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { OrderWaiter } from "@/components/OrderWaiter";
import { CopyButton } from "@/components/CopyButton";
import { ownedCase, ownerToken } from "@/lib/session";
import { getVerdict } from "@/lib/cases";
import { fulfilledFilmOrder, getOrder, reconcileOrder } from "@/lib/orders";
import { formatUsd } from "@/lib/payments";
import { config } from "@/lib/config";
import { COUNTRY_NAMES, guessCountry } from "@/lib/countries";
import { PublishForm } from "./PublishForm";

export const metadata = { title: "The film is yours", robots: { index: false } };

export default async function DeliveredPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ order?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const c = await ownedCase(id);
  if (!c) redirect(`/c/${id}/private`);
  const v = await getVerdict(c.current_verdict_id);
  if (!v) redirect(`/c/${id}/q/1`);

  let order = sp.order ? await getOrder(sp.order) : await fulfilledFilmOrder(c.id);
  if (order && order.case_id !== c.id) order = undefined;
  if (!order) redirect(`/c/${id}/checkout`);
  if (order.status === "pending" || order.status === "created" || order.status === "paid") {
    await reconcileOrder(order.id).catch(() => {});
    order = (await getOrder(order.id))!;
  }

  const header = <SiteHeader action={{ label: "My verdict", href: `/c/${id}/verdict`, icon: "doc" }} />;

  if (order.status === "cancelled" || order.status === "failed") redirect(`/c/${id}/trial?cancelled=1`);
  if (order.status === "refund_required" || order.status === "refunded") {
    return (
      <>
        {header}
        <main className="screen">
          <p className="kicker">Payment refunded</p>
          <h1 className="display">Already <span className="it">yours.</span></h1>
          <p className="lead">This film was already purchased, so the duplicate payment {order.status === "refunded" ? "has been refunded" : "is being refunded"}.</p>
          <div className="dock"><Link className="btn" href={`/c/${id}/delivered`}>Go to my film <Icon name="arrow-right" size={22} /></Link></div>
        </main>
      </>
    );
  }
  if (order.status !== "fulfilled") {
    return (
      <>
        {header}
        <main className="screen">
          <p className="kicker">Checkout complete</p>
          <h1 className="display">Almost <span className="it">yours.</span></h1>
          <div style={{ marginTop: 22 }}>
            <OrderWaiter orderId={order.id} />
          </div>
        </main>
      </>
    );
  }

  const token = await ownerToken(id);
  const privateLink = token && !token.startsWith("sig:") ? `${config.appUrl}/c/${id}/unlock?k=${token}` : `${config.appUrl}/recover`;
  const fileName = `${v.result.dogName.replace(/[^A-Za-z0-9]+/g, "-")}-trial.mp4`;
  const country = c.country ?? guessCountry(await headers());

  return (
    <>
      {header}
      <main className="screen">
        <div className="ok-line">
          <span className="ok-dot"><Icon name="check" size={14} /></span> Payment received · {formatUsd(order.amount_cents)}
        </div>
        <h1 className="display">
          The film is <span className="it">yours.</span>
        </h1>
        <div className="file-row">
          <span className="file-ico"><Icon name="film" size={26} /></span>
          <span>
            <b style={{ display: "block", fontSize: 16.5 }}>{fileName}</b>
            <span className="muted" style={{ fontSize: 15 }}>10 seconds · Vertical MP4</span>
          </span>
        </div>
        <a className="btn" href={`/api/download/film/${order.id}`} download={fileName}>
          Download MP4 <Icon name="download" size={24} />
        </a>
        <details style={{ marginTop: 12 }}>
          <summary className="small muted" style={{ cursor: "pointer" }}>Save your private link (re-download on any device)</summary>
          <div className="callout" style={{ marginTop: 8 }}>
            <p style={{ margin: "0 0 8px", wordBreak: "break-all", fontSize: 13.5 }}>{privateLink}</p>
            <CopyButton text={privateLink} label="Copy private link" />
            <p className="hint">Anyone with this link can manage this case. Don&apos;t share it — share the public case link instead.</p>
          </div>
        </details>
        <hr className="double" />
        {c.published_at ? (
          <div className="stack">
            <p className="ok-line"><span className="ok-dot"><Icon name="check" size={14} /></span> {v.result.dogName}&apos;s case is public.</p>
            <Link className="btn dark" href={`/c/${id}/published`}>Share {v.result.dogName}&apos;s case <Icon name="share" size={22} /></Link>
            <Link className="textlink center" href={`/c/${id}/manage`}>Manage or unpublish</Link>
          </div>
        ) : (
          <PublishForm caseId={id} dogName={v.result.dogName} countries={COUNTRY_NAMES} defaultCountry={country} defaultPetitions={c.petitions_enabled || true} />
        )}
      </main>
    </>
  );
}
