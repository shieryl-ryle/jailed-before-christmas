import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SiteHeader } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { PetitionDocView } from "@/components/PetitionDocView";
import { getPublicCase } from "@/lib/cases";
import { getPetition, petitionTokenOk } from "@/lib/petitions";
import { petitionToken } from "@/lib/session";
import { formatUsd, PRODUCTS } from "@/lib/payments";
import { buyPetition } from "@/app/pay-actions";
import { config } from "@/lib/config";

export const metadata = { title: "Petition preview", robots: { index: false } };

export default async function PetitionPreview({ params, searchParams }: { params: Promise<{ no: string; pid: string }>; searchParams: Promise<{ cancelled?: string; err?: string }> }) {
  const { no, pid } = await params;
  const sp = await searchParams;
  const p = await getPetition(pid);
  if (!p || !petitionTokenOk(p, await petitionToken(pid))) notFound();
  if (p.status === "published") redirect(`/petitions/${pid}/filed`);
  const pc = await getPublicCase(no);
  const open = !!pc && pc.id === p.case_id && pc.petitions_enabled;
  const price = formatUsd(PRODUCTS.petition.amountCents);

  return (
    <>
      <SiteHeader action={{ label: "Edit petition", href: `/cases/${no}/defend?edit=${pid}`, icon: "pencil" }} />
      <main className="screen">
        <p className="kicker">Private draft</p>
        <h1 className="display">Petition <span className="it">preview.</span></h1>
        {sp.cancelled && <div className="notice" role="status">Checkout cancelled — nothing was charged. Your draft is safe.</div>}
        {sp.err && <div className="notice warn" role="alert">{sp.err}</div>}
        {(p.status === "refunded" || p.status === "refund_required") && (
          <div className="notice warn" role="status">This petition couldn&apos;t be filed, so its payment was refunded.</div>
        )}
        <div style={{ marginTop: 22 }}>
          <PetitionDocView doc={p.document} stamp="DRAFT" />
        </div>
        <div className="row between" style={{ borderBottom: "1px solid var(--rule)", paddingBottom: 12 }}>
          <b style={{ fontSize: 15.5 }}>Publish + download PDF</b>
          <span className="price-big">{price}</span>
        </div>
        <p className="muted" style={{ margin: "14px 0 0" }}>
          One payment posts your signed defense on {p.document.dogName}&apos;s case and gives you a copy. The jury tally counts free votes only.
        </p>
        <p className="hint" style={{ marginTop: 8 }}>
            <Link href="/refunds">Refund policy</Link>
            {config.supportEmail && <> · Questions? <a href={`mailto:${config.supportEmail}`}>{config.supportEmail}</a></>}
          </p>
        {!open && <p className="form-error">This case isn&apos;t accepting petitions right now, so payment is disabled.</p>}
        <div className="dock">
          <form action={buyPetition.bind(null, pid, no)}>
            <button className="btn" type="submit" disabled={!open || p.status === "refunded"}>
              Pay {price} &amp; publish <Icon name="lock" size={22} />
            </button>
          </form>
          <Link className="textlink center" href={`/cases/${no}/defend?edit=${pid}`}>Edit my petition <Icon name="pencil" size={18} /></Link>
        </div>
      </main>
    </>
  );
}
