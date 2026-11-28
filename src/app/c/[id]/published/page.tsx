import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { CopyButton, ShareButton } from "@/components/CopyButton";
import { ownedCase } from "@/lib/session";
import { DEMO_CASE_NO, getVerdict } from "@/lib/cases";
import { courtName } from "@/lib/countries";
import { displayCaseNo } from "@/lib/ids";
import { config } from "@/lib/config";
import { invitationLine, socialCaption } from "@/lib/copy";
import { ShareKit } from "@/components/ShareKit";
import { one } from "@/lib/db";

export const metadata = { title: "Court is in session", robots: { index: false } };

export default async function PublishedPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await ownedCase(id);
  if (!c) redirect(`/c/${id}/private`);
  const v = await getVerdict(c.current_verdict_id);
  if (!v) redirect(`/c/${id}/q/1`);
  const caseNo = c.is_demo ? DEMO_CASE_NO : c.public_no;
  const country = c.is_demo ? "Philippines" : c.country;
  if (!c.is_demo && (!c.published_at || !caseNo)) redirect(`/c/${id}/manage`);
  const publicUrl = `${config.appUrl}/cases/${caseNo}`;
  const photo = c.is_demo ? `/api/public/${DEMO_CASE_NO}/portrait` : `/api/public/${caseNo}/portrait`;
  const name = v.result.dogName;
  const share = c.is_demo ? undefined : await one<{ share_status: string | null }>(`select share_status from cases where id=$1`, [id]);

  return (
    <>
      <SiteHeader action={{ label: "Pet court", href: "/court", icon: "arrow-up-right" }} />
      <main className="screen">
        <div className="ok-line">
          <span className="ok-dot"><Icon name="check" size={14} /></span> Published · {courtName(country)}
        </div>
        <h1 className="display">
          Court is <span className="it block">in session.</span>
        </h1>
        {c.is_demo && <p className="hint">Demo: Pickle&apos;s public case is the approved example, so no duplicate was published.</p>}
        <article style={{ border: "1.5px solid var(--rule)", marginTop: 22, background: "var(--paper)" }}>
          <div style={{ position: "relative" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo} alt={`${name}'s portrait`} style={{ width: "100%", aspectRatio: "1.52", objectFit: "cover", objectPosition: "50% 28%" }} />
            <span className="tag-lime" style={{ top: 16, left: 16 }}>{displayCaseNo(caseNo)}</span>
          </div>
          <div style={{ padding: "14px 22px 18px" }}>
            <p className="kicker">Your invitation</p>
            <p className="display xs" style={{ textTransform: "none", fontSize: 38 }}>
              Help free <span className="it">{name}.</span>
            </p>
            <p style={{ margin: "6px 0 0" }}>{invitationLine(v.result)}</p>
          </div>
        </article>
        <p className="muted" style={{ marginTop: 18 }}>
          Invite the first juror. Anyone with your case link can watch {name}&apos;s trial and vote for free.
        </p>
        {!c.is_demo && caseNo && (
          <ShareKit caseId={id} dogName={name} caseNo={caseNo} publicUrl={publicUrl} caption={socialCaption(v.result, publicUrl)} initialStatus={share?.share_status ?? "queued"} />
        )}
        <div className="dock">
          <ShareButton url={publicUrl} title={`Help free ${name}`} text={invitationLine(v.result)} label="Share case" />
          <CopyButton text={publicUrl} label="Copy case link" />
          <Link className="textlink center" href={`/cases/${caseNo}`}>View public case <Icon name="arrow-up-right" size={20} /></Link>
          {!c.is_demo && <Link className="textlink center small" href={`/c/${id}/manage`}>Manage or unpublish (private)</Link>}
        </div>
      </main>
    </>
  );
}
