import { CourtSeal } from "./marks";
import { splitCharge, type VerdictResult } from "@/lib/catalog/generate";

/** Santa's ruling (PDF page 8): charge, finding, defense, sentence and signature, all together. */
export function RulingBody({ caseNo, verdict, photo }: { caseNo: string; verdict: VerdictResult; photo?: string }) {
  const [lead, tail] = splitCharge(verdict.charge);
  return (
    <article aria-label={`Santa's ruling in the case of ${verdict.dogName}`}>
      <div className="row between" style={{ alignItems: "flex-start" }}>
        <div>
          <p className="kicker">Santa&apos;s ruling{verdict.appeal ? " on appeal" : ""} · {caseNo}</p>
          <h1 className="guilty">Guilty.</h1>
        </div>
        {photo && (
          <figure className="polaroid rv-photo" style={{ margin: "-6px 0 0" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo} alt={`${verdict.dogName}, the defendant`} />
            <figcaption>{verdict.dogName}</figcaption>
          </figure>
        )}
      </div>
      <hr className="double rv-rule" style={{ margin: "16px 0 22px" }} />
      <h2 className="charge-title rv-charge">
        {lead} <em>{tail}.</em>
      </h2>
      <p className="rv-finding" style={{ fontSize: 15.5, margin: "12px 0 0", lineHeight: 1.45 }}>{verdict.finding}</p>
      <div className="defense-box rv-defense">
        <p className="kicker green" style={{ letterSpacing: ".14em", marginBottom: 4 }}>{verdict.dogName}&apos;s defense</p>
        <q>{verdict.defense}</q>
      </div>
      <div className="rv-sentence">
        <p className="kicker">The Christmas sentence</p>
        <p style={{ fontWeight: 600, fontSize: 16, margin: 0, lineHeight: 1.4 }}>{verdict.sentence}</p>
      </div>
      <div className="row between rv-sign" style={{ marginTop: 14, alignItems: "flex-end" }}>
        <div>
          <p className="sig" aria-label="Signed, Santa Claus">Santa Claus</p>
          <p className="mono small" style={{ margin: 0, fontSize: 12 }}>PRESIDING JUDGE</p>
        </div>
        <CourtSeal size={76} className="rv-seal" />
      </div>
    </article>
  );
}
