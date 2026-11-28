import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { getPublicCase } from "@/lib/cases";
import { displayCaseNo } from "@/lib/ids";
import { report } from "@/app/public-actions";

export const metadata = { title: "Report a case", robots: { index: false } };

const REASONS = [
  ["not-a-dog", "Not a dog / not the owner's dog"],
  ["person", "Shows a person who didn't agree to it"],
  ["offensive", "Offensive or hateful"],
  ["cruelty", "Animal welfare concern"],
  ["other", "Something else"],
];

export default async function ReportPage({ params, searchParams }: { params: Promise<{ no: string }>; searchParams: Promise<{ sent?: string }> }) {
  const { no } = await params;
  const sp = await searchParams;
  const pc = await getPublicCase(no);
  if (!pc) notFound();
  return (
    <>
      <SiteHeader action={{ label: "Back to case", href: `/cases/${pc.public_no}`, icon: "arrow-left" }} />
      <main className="screen">
        <p className="kicker">Report · {displayCaseNo(pc.public_no)}</p>
        <h1 className="display sm">Report this <span className="it">case.</span></h1>
        {sp.sent ? (
          <>
            <div className="notice" role="status">Thanks — the court clerk will review it. Serious reports are taken down quickly.</div>
            <Link className="btn dark" href="/court">Back to the court <Icon name="arrow-right" size={22} /></Link>
          </>
        ) : (
          <form action={report.bind(null, pc.public_no)} className="stack" style={{ marginTop: 20 }}>
            <fieldset className="choices">
              <legend className="label">What&apos;s wrong?</legend>
              {REASONS.map(([v, l], i) => (
                <label key={v} className="choice radio-left">
                  <input type="radio" name="reason" value={v} defaultChecked={i === 0} />
                  <span className="dot" aria-hidden="true" />
                  <span className="txt">{l}</span>
                </label>
              ))}
            </fieldset>
            <label className="label" htmlFor="details">Details (optional)</label>
            <textarea id="details" name="details" className="field" rows={3} maxLength={1000} />
            <button className="btn" type="submit">Send report <Icon name="flag" size={20} /></button>
          </form>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
