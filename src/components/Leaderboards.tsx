import Link from "next/link";
import { leaderboards } from "@/lib/cases";
import { courtName } from "@/lib/countries";
import { displayCaseNo } from "@/lib/ids";

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);

/** Live leaderboards from real votes (example cases excluded). Hidden until there's data. */
export async function Leaderboards() {
  const { mostWanted, mostPardoned, toughest } = await leaderboards();
  if (!mostWanted.length) return null;
  return (
    <section className="boards" aria-labelledby="boards-h">
      <p className="kicker">Leaderboards</p>
      <h2 id="boards-h" className="display xs" style={{ textTransform: "none", fontSize: 34 }}>
        The court <span className="it">record.</span>
      </h2>
      <div className="board-grid">
        <div className="board">
          <h3>Most Wanted</h3>
          <p className="board-sub">Most jury votes</p>
          <ol>
            {mostWanted.map((r, i) => (
              <li key={r.public_no}>
                <span className="rank">{i + 1}</span>
                <Link href={`/cases/${r.public_no}`}>
                  <b>{r.dog_name}</b>
                  <small>{displayCaseNo(r.public_no)} · {r.charge}</small>
                </Link>
                <span className="stat">{r.total}</span>
              </li>
            ))}
          </ol>
        </div>
        {mostPardoned.length > 0 && (
          <div className="board">
            <h3>Most Pardoned</h3>
            <p className="board-sub">Highest clemency (3+ votes)</p>
            <ol>
              {mostPardoned.map((r, i) => (
                <li key={r.public_no}>
                  <span className="rank">{i + 1}</span>
                  <Link href={`/cases/${r.public_no}`}>
                    <b>{r.dog_name}</b>
                    <small>{displayCaseNo(r.public_no)} · {r.total} votes</small>
                  </Link>
                  <span className="stat">{pct(r.clemency, r.total)}%</span>
                </li>
              ))}
            </ol>
          </div>
        )}
        {toughest.length > 0 && (
          <div className="board">
            <h3>Toughest Juries</h3>
            <p className="board-sub">Countries upholding most sentences</p>
            <ol>
              {toughest.map((c, i) => (
                <li key={c.country}>
                  <span className="rank">{i + 1}</span>
                  <span className="board-name">
                    <b>{courtName(c.country)}</b>
                    <small>{c.total} votes</small>
                  </span>
                  <span className="stat">{pct(c.uphold, c.total)}%</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
      <p className="hint">Live from real jury votes. Example cases aren&apos;t ranked.</p>
    </section>
  );
}
