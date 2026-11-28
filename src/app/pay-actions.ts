"use server";

import { redirect } from "next/navigation";
import { ownedCase, petitionToken } from "@/lib/session";
import { currentRender } from "@/lib/cases";
import { createFilmCheckout, createPetitionCheckout, OrderError } from "@/lib/orders";
import { getPetition, petitionTokenOk } from "@/lib/petitions";
import { isSandbox } from "@/lib/payments";

export async function buyFilm(id: string, form: FormData) {
  const c = await ownedCase(id);
  if (!c) redirect(`/c/${id}/private`);
  if (c.is_demo && !isSandbox()) redirect(`/c/${id}/checkout?err=${encodeURIComponent("Pickle's demo film isn't for sale.")}`);
  const r = await currentRender(c);
  if (!r) redirect(`/c/${id}/trial`);
  const method = form.get("method") === "card" ? "card" : "wallet";
  let url: string;
  try {
    const res = await createFilmCheckout(c, r, method);
    if ("alreadyPaid" in res) redirect(`/c/${id}/delivered`);
    url = res.url!;
  } catch (e) {
    if (e instanceof OrderError) redirect(`/c/${id}/checkout?err=${encodeURIComponent(e.message)}`);
    throw e;
  }
  redirect(url);
}

export async function buyPetition(petitionId: string, caseNo: string) {
  const p = await getPetition(petitionId);
  if (!p || !petitionTokenOk(p, await petitionToken(petitionId))) redirect(`/cases/${caseNo}`);
  let url: string;
  try {
    const res = await createPetitionCheckout(petitionId, caseNo);
    if ("alreadyPublished" in res) redirect(`/petitions/${petitionId}/filed`);
    url = res.url!;
  } catch (e) {
    if (e instanceof OrderError) redirect(`/cases/${caseNo}/petition/${petitionId}?err=${encodeURIComponent(e.message)}`);
    throw e;
  }
  redirect(url);
}
