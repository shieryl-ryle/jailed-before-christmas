import { Icon } from "@/components/marks";
import { daysUntilRuling, finalOutcome, juryClosed } from "@/lib/final";

/** Before Christmas Eve: when the jury closes. After: Santa's last word plus the free certificate. */
export function FinalRuling({ no, name, clemency, uphold }: { no: string; name: string; clemency: number; uphold: number }) {
  if (!juryClosed()) {
    const d = daysUntilRuling();
    return (
      <p className="ruling-due">
        <Icon name="clock" size={16} /> Santa&apos;s final ruling: <b>Christmas Eve</b>
        {d > 1 ? <> · {d} days of voting left</> : <> · voting closes today</>}
      </p>
    );
  }
  const pardoned = finalOutcome({ clemency, uphold }) === "pardoned";
  const total = clemency + uphold;
  return (
    <div className={`final-ruling ${pardoned ? "pardoned" : "upheld"}`} role="status">
      <p className="kicker" style={{ margin: 0 }}>Santa&apos;s final ruling · Christmas Eve</p>
      <span className="final-stamp">{pardoned ? "Pardoned" : "Sentence upheld"}</span>
      <p style={{ margin: "6px 0 0" }}>
        {pardoned ? <>The jury granted {name} clemency. Home for Christmas.</> : <>The jury has spoken. {name} serves the sentence.</>}
      </p>
      <p className="hint" style={{ margin: "4px 0 12px" }}>
        {total ? `Final jury: ${clemency} clemency · ${uphold} uphold.` : "No jury votes were cast."} The court is closed.
      </p>
      <a className="btn dark" href={`/api/public/${no}/final-ruling.pdf`} target="_blank" rel="noopener">
        Final ruling certificate <Icon name="arrow-up-right" size={22} />
      </a>
    </div>
  );
}
