import Link from "next/link";
import type { Metadata } from "next";
import { Headline, SiteFooter, SiteHeader } from "@/components/chrome";
import { Icon } from "@/components/marks";
import { AutoSubmit } from "@/components/AutoSubmit";
import { listPublicCases, publicCountries } from "@/lib/cases";
import { FAMILIES } from "@/lib/catalog";
import { displayCaseNo } from "@/lib/ids";
import { ensureSeeded } from "@/lib/seed";
import { Leaderboards } from "@/components/Leaderboards";

export const metadata: Metadata = {
  title: "The pet court — public cases",
  description: "Watch a trial. Sit on Santa's jury.",
};

export default async function CourtPage({ searchParams }: { searchParams: Promise<{ country?: string; crime?: string }> }) {
  await ensureSeeded();
  const sp = await searchParams;
  const countries = await publicCountries();
  const country = sp.country && countries.includes(sp.country) ? sp.country : sp.country === "" ? "" : countries.includes("Philippines") ? "Philippines" : "";
  const family = FAMILIES.some((f) => f.id === sp.crime) ? sp.crime! : "";
  const cases = await listPublicCases({ country: country || undefined, family: family || undefined });
  const [featured, ...rest] = cases;

  return (
    <>
      <SiteHeader action={{ label: "My dog", href: "/", icon: "plus" }} />
      <main className="screen wide">
        <div className="court-grid">
          <div>
            <p className="kicker">Public cases</p>
            <Headline upper="The pet" italic="court." />
            <p className="lead">Watch a trial. Sit on Santa&apos;s jury.</p>
            <form method="get" className="tiles" style={{ marginTop: 20 }} id="filters">
              <label className="filter">
                <span>Country</span>
                <select name="country" defaultValue={country}>
                  <option value="">All countries</option>
                  {countries.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <span className="chev"><Icon name="chevron-down" size={18} /></span>
              </label>
              <label className="filter">
                <span>Crime</span>
                <select name="crime" defaultValue={family}>
                  <option value="">All crimes</option>
                  {FAMILIES.map((f) => (
                    <option key={f.id} value={f.id}>{f.label}</option>
                  ))}
                </select>
                <span className="chev"><Icon name="chevron-down" size={18} /></span>
              </label>
              <noscript><button className="btn compact" type="submit">Filter</button></noscript>
              <AutoSubmit formId="filters" />
            </form>
          </div>
          <section aria-labelledby="docket-h" style={{ marginTop: 22 }}>
            <div className="row between" style={{ marginBottom: 10 }}>
              <h2 id="docket-h" style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>On the docket</h2>
              <span className="mono small">{cases.length} {cases.length === 1 ? "CASE" : "CASES"}</span>
            </div>
            {!featured ? (
              <div className="callout center" style={{ padding: "28px 18px" }}>
                <p className="display xs" style={{ textTransform: "none" }}>No cases <span className="it">yet.</span></p>
                <p className="muted">Nobody has published a case here. Be the first dog in the dock.</p>
                <Link className="btn" href="/">Put my dog on trial <Icon name="arrow-right" size={22} /></Link>
              </div>
            ) : (
              <>
                <Link href={`/cases/${featured.public_no}`} className="case-card">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/public/${featured.public_no}/portrait`} alt={`${featured.dog_name}'s portrait`} />
                  <span className="tag-lime">CASE {displayCaseNo(featured.public_no)}</span>
                  <span className="bar">
                    <span>
                      <b>{featured.dog_name}</b>
                      <i>{featured.verdict.charge}</i>
                      {featured.is_example && <span className="example-badge" style={{ marginLeft: 0, display: "inline-block", marginTop: 6 }}>EXAMPLE CASE</span>}
                    </span>
                    <span className="circle-arrow"><Icon name="arrow-up-right" size={24} /></span>
                  </span>
                </Link>
                {rest.map((c) => (
                  <Link key={c.public_no} href={`/cases/${c.public_no}`} className="docket-row">
                    <span>
                      <small>{displayCaseNo(c.public_no)} · {c.dog_name.toUpperCase()}</small>
                      {c.is_example && <span className="example-badge">EXAMPLE</span>}
                      <b>{c.verdict.charge}</b>
                    </span>
                    <Icon name="arrow-up-right" size={22} />
                  </Link>
                ))}
              </>
            )}
          </section>
          <Leaderboards />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
