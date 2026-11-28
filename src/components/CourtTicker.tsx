import Link from "next/link";
import { listPublicCases } from "@/lib/cases";
import { displayCaseNo } from "@/lib/ids";

/** "Court news" band: the latest public verdicts, scrolling. Links go to each case. */
export async function CourtTicker() {
  const cases = (await listPublicCases({})).slice(0, 8);
  if (!cases.length) return null;
  const items = cases.map((c) => (
    <Link key={c.public_no} href={`/cases/${c.public_no}`} className="ticker-item">
      <b>{displayCaseNo(c.public_no)}</b> {c.dog_name.toUpperCase()} · GUILTY of {c.verdict.charge.toLowerCase()}
      <span aria-hidden="true" className="ticker-gavel">§</span>
    </Link>
  ));
  return (
    <div className="ticker" aria-label="Latest verdicts from the pet court">
      <span className="ticker-label">ON THE DOCKET</span>
      <div className="ticker-track">
        <div className="ticker-run">{items}</div>
        <div className="ticker-run" aria-hidden="true">{items}</div>
      </div>
    </div>
  );
}
