import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { ShareButton } from "@/components/CopyButton";
import { AutoRefresh } from "@/components/AutoRefresh";
import { getPublicCase, myVote, nextCaseFor, tally, votesBy } from "@/lib/cases";
import { displayCaseNo } from "@/lib/ids";
import { getVoterId } from "@/lib/session";
import { config } from "@/lib/config";
import { invitationLine } from "@/lib/copy";
import { JuryTally } from "@/components/JuryTally";
import { FinalRuling } from "@/components/FinalRuling";
import { juryClosed, petitionsOpen } from "@/lib/final";

export const metadata = { title: "The jury so far" };

export default async function JuryPage({ params }: { params: Promise<{ no: string }> }) {
  const { no } = await params;
  const pc = await getPublicCase(no);
  if (!pc) notFound();
  const voter = await getVoterId();
  const mine = await myVote(pc.id, voter);
  if (!mine) redirect(`/cases/${pc.public_no}`);
  const [t, next, judged] = await Promise.all([tally(pc.id), nextCaseFor(voter, pc.id), votesBy(voter)]);
  const name = pc.dog_name;
  return (
    <>
      <SiteHeader action={{ label: `${name}’s case`, href: `/cases/${pc.public_no}`, icon: "arrow-left" }} />
      {!juryClosed() && <AutoRefresh ms={10000} />}
      <main className="screen">
        <p className="kicker">{name}&apos;s jury · {displayCaseNo(pc.public_no)}</p>
        <h1 className="display">The jury <span className="it">so far.</span></h1>
        <div className="notice" role="status">
          <span className="ok-dot"><Icon name="check" size={14} /></span> Your vote {mine === "clemency" ? "for clemency" : "to uphold"} is in.
        </div>
        <JuryTally clemency={t.clemency} uphold={t.uphold} total={t.total} clemencyPct={t.clemencyPct} upholdPct={t.upholdPct} mine={mine} caseNo={pc.public_no} />
        {pc.is_example && <p className="hint">Example case: includes an illustrative starting tally.</p>}
        <FinalRuling no={pc.public_no} name={name} clemency={t.clemency} uphold={t.uphold} />
        <section className="next-case" aria-labelledby="next-h">
          <div className="row between">
            <p className="kicker" id="next-h" style={{ margin: 0 }}>{next ? "Next on the docket" : "Docket cleared"}</p>
            <span className="judged-chip">{judged} {judged === 1 ? "case" : "cases"} judged</span>
          </div>
          {next ? (
            <Link href={`/cases/${next.public_no}`} className="next-card">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/public/${next.public_no}/thumb`} alt="" />
              <span className="next-body">
                <small>{displayCaseNo(next.public_no)} · {next.dog_name.toUpperCase()}</small>
                <b>{next.verdict.charge}</b>
                <span className="next-cta">Judge {next.dog_name} <Icon name="arrow-right" size={18} /></span>
              </span>
            </Link>
          ) : (
            <p className="muted" style={{ margin: "8px 0 0" }}>You&apos;ve judged every dog on the docket. Put your own in the dock?</p>
          )}
        </section>
        <div style={{ marginTop: 16 }}>
          <ShareButton className="btn dark" url={`${config.appUrl}/cases/${pc.public_no}`} title={`Free ${name}?`} text={invitationLine(pc.verdict)} label={`Share ${name}’s case`} />
        </div>
        {petitionsOpen(pc) && (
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
