"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { config } from "@/lib/config";
import { q, one } from "@/lib/db";
import { createDraft, ensureVerdict, getCase, setAnswer, updateStatement, currentRender, retryRender, type CaseRow } from "@/lib/cases";
import { createDemoDraft, reuseDemoRender } from "@/lib/seed";
import { ownedCase, setOwnerCookie, ownerCookieName } from "@/lib/session";
import { validateClue, validateDogName } from "@/lib/moderation";
import { QUESTION_KEYS, type Choice } from "@/lib/questions";
import { fulfilledFilmOrder } from "@/lib/orders";
import { isCountry } from "@/lib/countries";
import { queueShareKit } from "@/lib/worker";

export type FormState = { error?: string; fieldErrors?: Record<string, string> } | undefined;

/** "Put my dog on trial": resume this browser's unfinished draft, or open a new one. */
export async function startCase() {
  const jar = await cookies();
  const ids = jar
    .getAll()
    .filter((c) => c.name.startsWith("jbc_o_"))
    .map((c) => c.name.slice(6));
  if (ids.length) {
    const rows = await q<CaseRow>(
      `select * from cases where id = any($1::text[]) and not is_demo and published_at is null
       and not exists (select 1 from orders o where o.case_id=cases.id and o.status='fulfilled')
       order by updated_at desc limit 1`,
      [ids],
    );
    for (const r of rows) {
      if (await ownedCase(r.id)) redirect(`/c/${r.id}/statement`);
    }
  }
  const { id, token } = await createDraft();
  await setOwnerCookie(id, token);
  redirect(`/c/${id}/statement`);
}

/** Start a brand-new case even if one is in progress. */
export async function startFreshCase() {
  const { id, token } = await createDraft();
  await setOwnerCookie(id, token);
  redirect(`/c/${id}/statement`);
}

export async function startDemo() {
  const { id, token } = await createDemoDraft();
  await setOwnerCookie(id, token);
  redirect(`/c/${id}/statement`);
}

async function mustOwn(id: string) {
  const c = await ownedCase(id);
  if (!c) redirect(`/c/${id}/private`);
  return c;
}

export async function saveStatement(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const c = await mustOwn(id);
  const name = validateDogName(form.get("dogName"));
  const clue = validateClue(form.get("clue"));
  const fieldErrors: Record<string, string> = {};
  if (name.error) fieldErrors.dogName = name.error;
  if (clue.error) fieldErrors.clue = clue.error;
  // Save whatever is valid so going back never loses work.
  await updateStatement(id, name.value ?? c.dog_name, clue.value ?? c.clue);
  if (Object.keys(fieldErrors).length) return { fieldErrors };
  const fresh = (await getCase(id))!;
  const p = await one<{ status: string }>(`select status from media where id=$1`, [fresh.portrait_media_id]);
  const v = await one<{ status: string }>(`select status from media where id=$1`, [fresh.clip_media_id]);
  if (p?.status !== "ready" || v?.status !== "ready") return { error: "Attach one portrait and one quirky clip to continue." };
  redirect(`/c/${id}/q/1`);
}

/** Autosave name + clue as the owner types (no navigation). */
export async function autosaveStatement(id: string, dogName: string, clue: string) {
  const c = await ownedCase(id);
  if (!c) return;
  const n = validateDogName(dogName);
  const k = validateClue(clue);
  await updateStatement(id, n.value ?? (dogName.trim() ? c.dog_name : ""), k.value ?? (clue.trim() ? c.clue : ""));
}

export async function saveAnswer(id: string, n: number, form: FormData) {
  await mustOwn(id);
  const key = QUESTION_KEYS[n - 1];
  const choice = form.get("choice");
  const dir = form.get("dir");
  const valid = !!key && (choice === "A" || choice === "B" || choice === "C");
  if (valid) await setAnswer(id, key, choice as Choice);
  if (dir === "back") redirect(n === 1 ? `/c/${id}/statement` : `/c/${id}/q/${n - 1}`);
  if (!valid) redirect(`/c/${id}/q/${n}?missing=1`);
  if (n < 5) redirect(`/c/${id}/q/${n + 1}`);
  try {
    const { verdict, render } = await ensureVerdict(id);
    const c = (await getCase(id))!;
    await reuseDemoRender(c, render, verdict.result);
  } catch {
    redirect(`/c/${id}/statement?incomplete=1`);
  }
  redirect(`/c/${id}/verdict`);
}

export async function retryTrialRender(id: string) {
  const c = await mustOwn(id);
  const r = await currentRender(c);
  if (r) await retryRender(r.id);
  redirect(`/c/${id}/trial`);
}

export async function publishCase(id: string, _prev: FormState, form: FormData): Promise<FormState> {
  const c = await mustOwn(id);
  const country = form.get("country");
  const petitions = form.get("petitions") === "on";
  if (!isCountry(country)) return { error: "Choose a country court." };
  if (c.is_demo) {
    // Pickle's demo never creates a second public Pickle — it shows the approved example case.
    redirect(`/c/${id}/published?demo=1`);
  }
  if (!config.publishingEnabled) return { error: "Publishing is paused for a moment. Your film is safe — try again soon." };
  const render = await currentRender(c);
  const paid = await fulfilledFilmOrder(c.id);
  if (!paid) return { error: "Publishing unlocks with the trial film purchase." };
  if (!render || render.status !== "ready") return { error: "Your trial film is still rendering." };
  await q(
    `update cases set country=$2, petitions_enabled=$3, published_at=coalesce(published_at, now()), unpublished_at=null, updated_at=now()
     where id=$1 and taken_down_at is null`,
    [id, country, petitions],
  );
  await queueShareKit(id);
  redirect(`/c/${id}/published`);
}

export async function unpublishCase(id: string) {
  const c = await mustOwn(id);
  if (!c.is_demo) await q(`update cases set published_at=null, unpublished_at=now(), updated_at=now() where id=$1`, [id]);
  redirect(`/c/${id}/manage?unpublished=1`);
}

export async function setPetitionsAllowed(id: string, form: FormData) {
  const c = await mustOwn(id);
  if (!c.is_demo) await q(`update cases set petitions_enabled=$2, updated_at=now() where id=$1`, [id, form.get("petitions") === "on"]);
  redirect(`/c/${id}/manage?saved=1`);
}

export async function keepPrivate(id: string) {
  await mustOwn(id);
  redirect(`/c/${id}/manage?private=1`);
}

export async function forgetDraftCookie(id: string) {
  (await cookies()).delete(ownerCookieName(id));
  redirect("/");
}

export async function currentOrigin() {
  const h = await headers();
  return h.get("origin") ?? config.appUrl;
}

