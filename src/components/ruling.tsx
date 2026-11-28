import { CourtSeal } from "./marks";
import { splitCharge, type VerdictResult } from "@/lib/catalog/generate";

/** Santa's ruling (PDF page 8): charge, finding, defense, sentence and signature, all together. */
export function RulingBody({ caseNo, verdict, photo }: { caseNo: string; verdict: VerdictResult; photo?: string }) {
  const [lead, tail] = splitCharge(verdict.charge);
  return (
    <article aria-label={`Santa's ruling in the case of ${verdict.dogName}`}>
      <div className="row between" style={{ alignItems: "flex-start" }}>
        <div>
          <p className="kicker">Santa&apos;s ruling · {caseNo}</p>
          <h1 className="guilty">Guilty.</h1>
        </div>
        {photo && (
          <figure className="polaroid" style={{ margin: "-6px 0 0" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo} alt={`${verdict.dogName}, the defendant`} />
            <figcaption>{verdict.dogName}</figcaption>
          </figure>
        )}
      </div>
      <hr className="double" style={{ margin: "16px 0 22px" }} />
      <h2 className="charge-title">
        {lead} <em>{tail}.</em>
      </h2>
      <p style={{ fontSize: 15.5, margin: "12px 0 0", lineHeight: 1.45 }}>{verdict.finding}</p>
      <div className="defense-box">
        <p className="kicker green" style={{ letterSpacing: ".14em", marginBottom: 4 }}>{verdict.dogName}&apos;s defense</p>
        <q>{verdict.defense}</q>
      </div>
      <p className="kicker">The Christmas sentence</p>
      <p style={{ fontWeight: 600, fontSize: 16, margin: 0, lineHeight: 1.4 }}>{verdict.sentence}</p>
      <div className="row between" style={{ marginTop: 14, alignItems: "flex-end" }}>
        <div>
          <p className="sig" aria-label="Signed, Santa Claus">Santa Claus</p>
          <p className="mono small" style={{ margin: 0, fontSize: 12 }}>PRESIDING JUDGE</p>
        </div>
        <CourtSeal size={76} />
      </div>
    </article>
  );
}
