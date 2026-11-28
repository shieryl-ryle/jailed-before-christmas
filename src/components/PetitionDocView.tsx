import { CourtSeal, Icon } from "./marks";
import type { PetitionDoc } from "@/lib/petitions";

/** On-screen petition — same wording and structure as the generated PDF. */
export function PetitionDocView({ doc, stamp }: { doc: PetitionDoc; stamp: "DRAFT" | "FILED" }) {
  return (
    <article className="doc" aria-label={`Petition in defense of ${doc.dogName}`}>
      <div className="head"><Icon name="building" size={22} /> NORTH POLE PET COURT</div>
      <span className="stamp">{stamp}</span>
      <h2>In defense <em>of {doc.dogName}</em></h2>
      <div className="caseline">Case {doc.caseNo.replace("-", "–")} · {doc.argumentTitle}</div>
      <p>{doc.salutation}</p>
      <p>{doc.body}</p>
      <p>{doc.request}</p>
      <div className="docsig">{doc.signer}</div>
      <CourtSeal size={64} className="seal" />
    </article>
  );
}
