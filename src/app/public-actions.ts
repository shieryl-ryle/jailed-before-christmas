"use server";

import { redirect } from "next/navigation";
import { q } from "@/lib/db";
import { castVote, getPublicCase } from "@/lib/cases";
import { ensureVoterId, petitionToken, setPetitionCookie } from "@/lib/session";
import { validateDisplayName } from "@/lib/moderation";
import { buildPetitionDoc, createPetitionDraft, getPetition, petitionTokenOk, updatePetitionDraft } from "@/lib/petitions";
import { newId } from "@/lib/ids";
import { juryClosed, petitionsOpen } from "@/lib/final";

export async function vote(no: string, choice: "clemency" | "uphold") {
  const pc = await getPublicCase(no);
  if (!pc) redirect("/court");
  const voter = await ensureVoterId();
  await castVote(pc.id, voter, choice);
  redirect(`/cases/${pc.public_no}/jury`);
}

export type PetitionState = { error?: string } | undefined;

export async function savePetition(no: string, editId: string | null, _prev: PetitionState, form: FormData): Promise<PetitionState> {
  const pc = await getPublicCase(no);
  if (!pc) redirect("/court");
  if (!petitionsOpen(pc)) return { error: juryClosed() ? "Santa has made his final ruling. Petitions are closed." : "This case isn't accepting petitions." };
  const name = validateDisplayName(form.get("displayName"));
  if (name.error) return { error: name.error };
  const argId = String(form.get("argument") ?? "");
  if (!pc.verdict.petitionArgs.some((a) => a.id === argId)) return { error: "Choose a defense." };
  const doc = buildPetitionDoc(pc.verdict, pc.public_no, pc.country, argId, name.value!);
  if (editId) {
    const p = await getPetition(editId);
    if (p && p.case_id === pc.id && petitionTokenOk(p, await petitionToken(editId)) && (await updatePetitionDraft(editId, doc))) {
      redirect(`/cases/${pc.public_no}/petition/${editId}`);
    }
  }
  const { id, token } = await createPetitionDraft(pc.id, doc);
  await setPetitionCookie(id, token);
  redirect(`/cases/${pc.public_no}/petition/${id}`);
}

export async function report(no: string, form: FormData) {
  const pc = await getPublicCase(no);
  if (!pc) redirect("/court");
  const reason = String(form.get("reason") ?? "other").slice(0, 40);
  const details = String(form.get("details") ?? "").slice(0, 1000);
  const petitionId = String(form.get("petitionId") ?? "") || null;
  const reporter = await ensureVoterId();
  await q(`insert into reports (id, case_id, petition_id, reason, details, reporter_id) values ($1,$2,$3,$4,$5,$6)`, [
    `rp_${newId(8)}`, pc.id, petitionId, reason, details, reporter,
  ]);
  redirect(`/cases/${pc.public_no}/report?sent=1`);
}
