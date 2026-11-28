import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { ShareButton } from "@/components/CopyButton";
import { AutoRefresh } from "@/components/AutoRefresh";
import { getPublicCase, myVote, tally } from "@/lib/cases";
import { displayCaseNo } from "@/lib/ids";
import { getVoterId } from "@/lib/session";
import { config } from "@/lib/config";
import { invitationLine } from "@/lib/copy";

export const metadata = { title: "The jury so far" };

export default async function JuryPage({ params }: { params: Promise<{ no: string }> }) {
  const { no } = await params;
  const pc = await getPublicCase(no);
  if (!pc) notFound();
  const mine = await myVote(pc.id, await getVoterId());
  if (!mine) redirect(`/cases/${pc.public_no}`);
  const t = await tally(pc.id);
  const name = pc.dog_name;
  const leadingClemency = t.clemency >= t.uphold;
  return (
    <>
      <SiteHeader action={{ label: `${name}’s case`, href: `/cases/${pc.public_no}`, icon: "arrow-left" }} />
      <AutoRefresh ms={10000} />
      <main className="screen">
        <p className="kicker">{name}&apos;s jury · {displayCaseNo(pc.public_no)}</p>
        <h1 className="display">The jury <span className="it">so far.</span></h1>
        <div className="notice" role="status">
          <span className="ok-dot"><Icon name="check" size={14} /></span> Your vote {mine === "clemency" ? "for clemency" : "to uphold"} is in.
        </div>
        <p className="big-pct" aria-label={`${leadingClemency ? t.clemencyPct : t.upholdPct} percent ${leadingClemency ? "for clemency" : "to uphold"}`}>
          {leadingClemency ? t.clemencyPct : t.upholdPct}<small>%</small>
        </p>
        <p className="it-serif" style={{ fontSize: 34, margin: "2px 0 0", lineHeight: 1 }}>{leadingClemency ? "for clemency" : "to uphold"}</p>
        <div className="tallybar" aria-hidden="true">
          <span className="c" style={{ width: `${t.clemencyPct}%` }} />
          <span className="u" style={{ width: `${t.upholdPct}%` }} />
        </div>
        <div className="legend">
          <span><i style={{ background: "var(--green)" }} />Clemency</span>
          <span><b>{t.clemency}</b> <span className="muted">· {t.clemencyPct}%</span></span>
        </div>
        <div className="legend">
          <span><i style={{ background: "var(--red-bright)" }} />Uphold</span>
          <span><b>{t.uphold}</b> <span className="muted">· {t.upholdPct}%</span></span>
        </div>
        <div className="legend" style={{ borderTop: "1px solid var(--rule)", marginTop: 6, paddingTop: 14 }}>
          <b>Total jury votes</b>
          <b>{t.total}</b>
        </div>
        {pc.is_example && <p className="hint">Example case: includes an illustrative starting tally.</p>}
        <div style={{ marginTop: 16 }}>
          <ShareButton className="btn dark" url={`${config.appUrl}/cases/${pc.public_no}`} title={`Free ${name}?`} text={invitationLine(pc.verdict)} label={`Share ${name}’s case`} />
        </div>
        {pc.petitions_enabled && (
          <section style={{ marginTop: 26, borderTop: "3px double var(--rule)", paddingTop: 18 }}>
            <p className="kicker">Petitions open</p>
            <h2 className="display xs" style={{ textTransform: "none", fontSize: 34 }}>Got a <span className="it">defense?</span></h2>
            <p className="muted" style={{ margin: "4px 0 6px" }}>{name}&apos;s owner welcomes petitions.</p>
            <Link className="textlink" href={`/cases/${pc.public_no}/defend`}>Write a defense <Icon name="arrow-right" size={20} /></Link>
          </section>
        )}
        <div className="dock">
          <Link className="textlink center" href="/">Start a case for my dog <Icon name="plus" size={20} /></Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
