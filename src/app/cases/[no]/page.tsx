import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { ShareButton } from "@/components/CopyButton";
import { RulingBody } from "@/components/ruling";
import { getPublicCase, myVote, tally } from "@/lib/cases";
import { juryClosed } from "@/lib/final";
import { FinalRuling } from "@/components/FinalRuling";
import { publishedPetitions } from "@/lib/petitions";
import { courtName } from "@/lib/countries";
import { displayCaseNo } from "@/lib/ids";
import { getVoterId } from "@/lib/session";
import { config } from "@/lib/config";
import { invitationLine } from "@/lib/copy";
import { vote } from "@/app/public-actions";
import { CaseFilm } from "./CaseFilm";
import { VoteButtons } from "./VoteButtons";
import { JiggleArt } from "@/components/JiggleArt";

export async function generateMetadata({ params }: { params: Promise<{ no: string }> }): Promise<Metadata> {
  const { no } = await params;
  const pc = await getPublicCase(no);
  if (!pc) return { title: "Case not found", robots: { index: false } };
  const title = `Free ${pc.dog_name}? · ${displayCaseNo(pc.public_no)}`;
  const description = invitationLine(pc.verdict);
  const image = `${config.appUrl}/api/public/${pc.public_no}/og.jpg`;
  return { title, description, openGraph: { title, description, images: [image] }, twitter: { card: "summary_large_image", title, description, images: [image] } };
}

export default async function PublicCasePage({ params }: { params: Promise<{ no: string }> }) {
  const { no } = await params;
  const pc = await getPublicCase(no);
  if (!pc) notFound();
  const v = pc.verdict;
  const mine = await myVote(pc.id, await getVoterId());
  const closed = juryClosed();
  const t = closed ? await tally(pc.id) : null;
  const petitions = await publishedPetitions(pc.id);
  const url = `${config.appUrl}/cases/${pc.public_no}`;
  const chargeLower = v.charge.charAt(0).toLowerCase() + v.charge.slice(1);

  return (
    <>
      <SiteHeader action={{ label: "All cases", href: "/court", icon: "arrow-left" }} />
      <main className="screen case-page">
        <div className="case-grid">
          <div className="case-left">
        <p className="kicker">{courtName(pc.country)} · {displayCaseNo(pc.public_no)}{pc.is_example && <span className="example-badge">EXAMPLE</span>}</p>
        <h1 className="display">
          Free <span className="it">{pc.dog_name}?</span>
        </h1>
        <p style={{ fontSize: 15.5, margin: "12px 0 0" }}>
          Santa found {pc.dog_name} guilty of <b>{chargeLower}.</b> You&apos;re the Christmas jury.
        </p>
        <div className="case-split">
          <div className="vid">
            <CaseFilm no={pc.public_no} name={pc.dog_name} ready={pc.render_ready} />
          </div>
          <div className="txt">
            <JiggleArt className="gavel" src="/art/gavel.png" />
            <p className="kicker" style={{ fontSize: 11.5 }}>Santa&apos;s sentence</p>
            <p className="sentence">{v.sentence}</p>
            <a href="#verdict" className="textlink" style={{ marginTop: "auto", fontSize: 16 }}>Full verdict <Icon name="arrow-up-right" size={18} /></a>
          </div>
        </div>

          </div>
          <div className="case-right">
        {t ? (
          <FinalRuling no={pc.public_no} name={pc.dog_name} clemency={t.clemency} uphold={t.uphold} />
        ) : (
          <>
        <p className="kicker">Your free vote</p>
        <h2 className="display xs" style={{ textTransform: "none", fontSize: 34, marginBottom: 14 }}>
          What&apos;s your <span className="it">ruling?</span>
        </h2>
        {mine ? (
          <div className="stack-sm">
            <div className="notice" style={{ margin: 0 }}><Icon name="check" size={18} /> You voted to {mine === "clemency" ? "grant clemency" : "uphold the sentence"}.</div>
            <Link className="btn dark" href={`/cases/${pc.public_no}/jury`}>See the jury so far <Icon name="arrow-right" size={22} /></Link>
          </div>
        ) : (
          <VoteButtons clemencyAction={vote.bind(null, pc.public_no, "clemency")} upholdAction={vote.bind(null, pc.public_no, "uphold")} />
        )}
        <FinalRuling no={pc.public_no} name={pc.dog_name} clemency={0} uphold={0} />
          </>
        )}
        <div className="split-links" style={{ marginTop: 30 }}>
          <ShareButton className="textlink" url={url} title={`Free ${pc.dog_name}?`} text={invitationLine(v)} label="Share case" />
          <Link href="/" className="textlink">Try my dog <Icon name="plus" size={20} /></Link>
        </div>
          </div>
        </div>

        <hr className="double" style={{ marginTop: 34 }} />
        <section id="verdict" aria-label="Full verdict" style={{ scrollMarginTop: 20 }}>
          <RulingBody caseNo={displayCaseNo(pc.public_no)} verdict={v} photo={`/api/public/${pc.public_no}/thumb`} />
        </section>

        {petitions.length > 0 && (
          <section aria-labelledby="pet-h" style={{ marginTop: 30 }}>
            <hr className="double" />
            <p className="kicker">On record</p>
            <h2 id="pet-h" className="display xs" style={{ textTransform: "none" }}>Defense <span className="it">petitions</span></h2>
            <p className="hint">Petitions are signed opinions. They add 0 votes.</p>
            {petitions.map((p) => (
              <article key={p.id} id={`petition-${p.id}`} className="filed-card" style={{ scrollMarginTop: 20 }}>
                <div className="body">
                  <p className="kicker" style={{ fontSize: 11.5 }}>{p.document.argumentTitle}</p>
                  <blockquote style={{ fontSize: 23, margin: "4px 0 10px" }}>“{p.document.quote}”</blockquote>
                  <div className="row" style={{ gap: 10 }}>
                    <span className="avatar" aria-hidden="true">{p.display_name.charAt(0).toUpperCase()}</span>
                    <b>Filed by {p.display_name}</b>
                  </div>
                </div>
              </article>
            ))}
          </section>
        )}
        {pc.is_example && <p className="hint center">Example case: a sample for demonstration with an illustrative starting tally. Real cases start at zero votes.</p>}
        <p className="center small" style={{ marginTop: 28 }}>
          <Link href={`/cases/${pc.public_no}/report`} className="muted">Report this case</Link>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
