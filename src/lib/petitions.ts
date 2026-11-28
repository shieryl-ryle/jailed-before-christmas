import { q, one } from "./db";
import { newId, newToken, sha256 } from "./ids";
import { petitionDocument, type VerdictResult } from "./catalog/generate";
import { courtName } from "./countries";

export interface PetitionDoc {
  caseNo: string;
  court: string;
  dogName: string;
  charge: string;
  argumentId: string;
  argumentTitle: string;
  salutation: string;
  body: string;
  request: string;
  quote: string;
  signer: string;
}

export interface PetitionRow {
  id: string;
  case_id: string;
  draft_token_hash: string;
  argument_id: string;
  display_name: string;
  document: PetitionDoc;
  status: "draft" | "pending_payment" | "published" | "refund_required" | "refunded" | "removed";
  order_id: string | null;
  published_at: string | null;
  created_at: string;
}

export function buildPetitionDoc(v: VerdictResult, caseNo: string, country: string | null, argId: string, signer: string): PetitionDoc {
  const arg = v.petitionArgs.find((a) => a.id === argId) ?? v.petitionArgs[0];
  const d = petitionDocument(v, arg, signer);
  return {
    caseNo,
    court: courtName(country),
    dogName: v.dogName,
    charge: v.charge,
    argumentId: arg.id,
    argumentTitle: arg.title,
    salutation: d.salutation,
    body: d.body,
    request: d.request,
    quote: d.quote,
    signer,
  };
}

export async function createPetitionDraft(caseId: string, doc: PetitionDoc) {
  const id = `pt_${newId(9)}`;
  const token = newToken();
  await q(
    `insert into petitions (id, case_id, draft_token_hash, argument_id, display_name, document) values ($1,$2,$3,$4,$5,$6)`,
    [id, caseId, sha256(token), doc.argumentId, doc.signer, JSON.stringify(doc)],
  );
  return { id, token };
}

/** Editing is only possible before payment starts; the paid PDF always matches the approved draft. */
export async function updatePetitionDraft(id: string, doc: PetitionDoc) {
  const r = await q(
    `update petitions set argument_id=$2, display_name=$3, document=$4, updated_at=now()
     where id=$1 and status in ('draft','pending_payment') returning id`,
    [id, doc.argumentId, doc.signer, JSON.stringify(doc)],
  );
  // A pending checkout is abandoned when the visitor edits: the next payment uses the new text.
  if (r.length) await q(`update petitions set status='draft' where id=$1 and status='pending_payment'`, [id]);
  return r.length > 0;
}

export async function getPetition(id: string) {
  return one<PetitionRow>(`select * from petitions where id=$1`, [id]);
}

export function petitionTokenOk(p: PetitionRow, token: string | undefined) {
  return !!token && p.draft_token_hash === sha256(token);
}

export async function publishedPetitions(caseId: string) {
  return q<PetitionRow>(
    `select * from petitions where case_id=$1 and status='published' order by published_at desc limit 50`,
    [caseId],
  );
}
