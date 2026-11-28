import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { ownedCase } from "@/lib/session";
import { getVerdict, tally } from "@/lib/cases";
import { fulfilledFilmOrder } from "@/lib/orders";
import { courtName } from "@/lib/countries";
import { displayCaseNo } from "@/lib/ids";
import { setPetitionsAllowed, unpublishCase } from "@/app/actions";
import { formatUsd, PRODUCTS } from "@/lib/payments/provider";
import { ShareKit } from "@/components/ShareKit";
import { socialCaption } from "@/lib/copy";
import { config } from "@/lib/config";
import { one } from "@/lib/db";

export const metadata = { title: "Manage my case", robots: { index: false } };

export default async function ManagePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const { id } = await params;
  const sp = await searchParams;
  const c = await ownedCase(id);
  if (!c) redirect(`/c/${id}/private`);
  const v = await getVerdict(c.current_verdict_id);
  const paid = await fulfilledFilmOrder(c.id);
  const t = c.published_at ? await tally(c.id) : undefined;
  const name = v?.result.dogName ?? (c.dog_name || "Your dog");
  const share = await one<{ share_status: string | null }>(`select share_status from cases where id=$1`, [id]);

  return (
    <>
      <SiteHeader action={{ label: "My verdict", href: v ? `/c/${id}/verdict` : `/c/${id}/statement`, icon: "doc" }} />
      <main className="screen">
        <p className="kicker">Private · owner only</p>
        <h1 className="display sm">{name}&apos;s <span className="it">case file.</span></h1>
        {sp.private && <div className="notice" role="status">Kept private. Only you can see {name}&apos;s case.</div>}
        {sp.unpublished && <div className="notice" role="status">Unpublished. The public page and jury are now closed.</div>}
        {sp.saved && <div className="notice" role="status">Saved.</div>}
        {c.taken_down_at && <div className="notice warn" role="status">This case was removed from the public court after a report.</div>}

        <section className="stack" style={{ marginTop: 22 }}>
          <div className="callout">
            <b>Trial film</b>
            <p className="muted" style={{ margin: "4px 0 10px" }}>{paid ? "Purchased — download any time." : `Free to watch. Download for ${formatUsd(PRODUCTS.film.amountCents)}.`}</p>
            {paid ? (
              <a className="btn compact" href={`/api/download/film/${paid.id}`}>Download MP4 <Icon name="download" size={22} /></a>
            ) : v ? (
              <Link className="btn compact" href={`/c/${id}/trial`}>Watch the trial <Icon name="play" size={20} /></Link>
            ) : (
              <Link className="btn compact" href={`/c/${id}/statement`}>Finish the statement <Icon name="arrow-right" size={20} /></Link>
            )}
          </div>

          <div className="callout">
            <b>Public court</b>
            {c.published_at && c.public_no ? (
              <>
                <p className="muted" style={{ margin: "4px 0 10px" }}>
                  Public as {displayCaseNo(c.public_no)} in the {courtName(c.country)} · {t?.total ?? 0} jury votes.
                </p>
                <div className="stack-sm">
                  <Link className="btn outline compact" href={`/cases/${c.public_no}`}>View public case <Icon name="arrow-up-right" size={20} /></Link>
                  <form action={setPetitionsAllowed.bind(null, id)} className="row between" style={{ padding: "6px 0" }}>
                    <label htmlFor="pet" style={{ fontWeight: 600 }}>Allow defense petitions</label>
                    <span className="row">
                      <span className="toggle">
                        <input id="pet" name="petitions" type="checkbox" role="switch" defaultChecked={c.petitions_enabled} />
                        <span />
                      </span>
                      <button className="textlink small" type="submit">Save</button>
                    </span>
                  </form>
                  <form action={unpublishCase.bind(null, id)}>
                    <button className="btn outline compact" type="submit">Unpublish {name}&apos;s case <Icon name="lock" size={20} /></button>
                  </form>
                </div>
              </>
            ) : (
              <>
                <p className="muted" style={{ margin: "4px 0 10px" }}>Private. Nobody else can see this case.</p>
                {paid && !c.taken_down_at && (
                  <Link className="btn dark compact" href={`/c/${id}/delivered`}>Invite a jury <Icon name="building" size={20} /></Link>
                )}
              </>
            )}
          </div>
        </section>
        {c.published_at && c.public_no && v && (
          <ShareKit caseId={id} dogName={name} caseNo={c.public_no} publicUrl={`${config.appUrl}/cases/${c.public_no}`} caption={socialCaption(v.result, `${config.appUrl}/cases/${c.public_no}`)} initialStatus={share?.share_status ?? "queued"} />
        )}
        <div className="dock">
          <Link className="textlink center" href="/">Start a case for another dog <Icon name="plus" size={20} /></Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
