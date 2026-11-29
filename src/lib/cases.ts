import { q, one, tx, type Db } from "./db";
import { juryClosed } from "./final";
import { newId, newToken, sha256 } from "./ids";
import { generateVerdict, type VerdictInputs, type VerdictResult } from "./catalog/generate";
import { isComplete, type Answers, type Choice, type QuestionKey } from "./questions";

export interface CaseRow {
  id: string;
  owner_token_hash: string;
  is_demo: boolean;
  is_example: boolean;
  dog_name: string;
  clue: string;
  answers: Answers;
  portrait_media_id: string | null;
  clip_media_id: string | null;
  current_verdict_id: string | null;
  public_no: string | null;
  country: string | null;
  petitions_enabled: boolean;
  published_at: string | null;
  unpublished_at: string | null;
  taken_down_at: string | null;
  owner_email: string | null;
  example_votes: { clemency: number; uphold: number } | null;
  created_at: string;
}

export interface MediaRow {
  id: string;
  case_id: string;
  kind: "portrait" | "clip";
  status: "processing" | "ready" | "failed";
  normalized_key: string | null;
  thumb_key: string | null;
  width: number | null;
  height: number | null;
  duration_ms: number | null;
  has_audio: boolean | null;
  error: string | null;
}

export interface VerdictRow {
  id: string;
  case_id: string;
  version: number;
  premise_id: string;
  family: string;
  inputs: VerdictInputs;
  result: VerdictResult;
}

export interface RenderRow {
  id: string;
  case_id: string;
  verdict_id: string;
  portrait_media_id: string;
  clip_media_id: string;
  status: "queued" | "running" | "ready" | "failed";
  progress: number;
  attempts: number;
  preview_key: string | null;
  final_key: string | null;
  poster_key: string | null;
  error: string | null;
}

/** JSON with object keys sorted, so jsonb round-trips compare equal. */
export function stableJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableJson).join(",")}]`;
  if (v && typeof v === "object") {
    return `{${Object.keys(v as Record<string, unknown>)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableJson((v as Record<string, unknown>)[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v);
}

/** Pickle's demo always presents as the approved public case number. */
export const DEMO_CASE_NO = "NP-024";

export function caseLabel(c: Pick<CaseRow, "is_demo" | "public_no">) {
  return c.is_demo ? DEMO_CASE_NO : c.public_no ?? "NP-DRAFT";
}

export async function createDraft(opts: { demo?: boolean } = {}) {
  const id = newId(9);
  const token = newToken();
  await q(`insert into cases (id, owner_token_hash, is_demo) values ($1,$2,$3)`, [id, sha256(token), !!opts.demo]);
  return { id, token };
}

export async function getCase(id: string) {
  return one<CaseRow>(`select * from cases where id=$1`, [id]);
}

export async function verifyOwner(id: string, token: string | undefined | null) {
  if (!token) return null;
  const c = await getCase(id);
  if (!c || c.owner_token_hash !== sha256(token)) return null;
  return c;
}

export async function updateStatement(id: string, dogName: string, clue: string) {
  await q(`update cases set dog_name=$2, clue=$3, updated_at=now() where id=$1`, [id, dogName, clue]);
}

export async function setAnswer(id: string, key: QuestionKey, choice: Choice) {
  await q(`update cases set answers = answers || jsonb_build_object($2::text, $3::text), updated_at=now() where id=$1`, [
    id, key, choice,
  ]);
}

export async function getMedia(id: string | null | undefined) {
  if (!id) return undefined;
  return one<MediaRow>(`select * from media where id=$1`, [id]);
}

export async function getVerdict(id: string | null | undefined) {
  if (!id) return undefined;
  return one<VerdictRow>(`select * from verdicts where id=$1`, [id]);
}

export async function getRender(id: string | null | undefined) {
  if (!id) return undefined;
  return one<RenderRow>(`select * from renders where id=$1`, [id]);
}

/** What is missing before Santa can rule. */
export function readiness(c: CaseRow, portrait?: MediaRow, clip?: MediaRow) {
  return {
    statement: !!c.dog_name.trim() && !!c.clue.trim(),
    portrait: portrait?.status === "ready",
    clip: clip?.status === "ready",
    answers: isComplete(c.answers),
  };
}

function inputsOf(c: CaseRow): VerdictInputs {
  return { dogName: c.dog_name, clue: c.clue, answers: c.answers as Required<Answers> };
}

/**
 * Freeze an immutable verdict version for the case's current inputs (re-using the latest one
 * if nothing changed), assign the permanent case number, and queue the matching render.
 */
export async function ensureVerdict(caseId: string) {
  return tx(async (query) => {
    const [c] = await query<CaseRow>(`select * from cases where id=$1 for update`, [caseId]);
    if (!c) throw new Error("case not found");
    if (!c.dog_name.trim() || !c.clue.trim() || !isComplete(c.answers)) throw new Error("case incomplete");
    if (!c.portrait_media_id || !c.clip_media_id) throw new Error("media missing");
    const inputs = inputsOf(c);
    let verdict: VerdictRow | undefined;
    if (c.current_verdict_id) {
      [verdict] = await query<VerdictRow>(`select * from verdicts where id=$1`, [c.current_verdict_id]);
      // jsonb reorders object keys, so compare canonically.
      if (verdict && stableJson(verdict.inputs) !== stableJson(inputs)) verdict = undefined;
    }
    if (!verdict) {
      const result = generateVerdict(inputs);
      const [{ v }] = await query<{ v: number }>(`select coalesce(max(version),0)+1 as v from verdicts where case_id=$1`, [caseId]);
      const id = newId(9);
      [verdict] = await query<VerdictRow>(
        `insert into verdicts (id, case_id, version, catalog_version, premise_id, family, inputs, result)
         values ($1,$2,$3,$4,$5,$6,$7,$8) returning *`,
        [id, caseId, v, result.catalogVersion, result.premiseId, result.family, JSON.stringify(inputs), JSON.stringify(result)],
      );
      await query(`update cases set current_verdict_id=$2, updated_at=now() where id=$1`, [caseId, id]);
    }
    if (!c.public_no && !c.is_demo) {
      const [{ n }] = await query<{ n: string }>(`select nextval('case_no_seq') as n`);
      await query(`update cases set public_no=$2 where id=$1 and public_no is null`, [caseId, `NP-${String(n).padStart(3, "0")}`]);
    }
    await query(
      `insert into renders (id, case_id, verdict_id, portrait_media_id, clip_media_id)
       values ($1,$2,$3,$4,$5) on conflict (verdict_id, portrait_media_id, clip_media_id) do nothing`,
      [newId(9), caseId, verdict.id, c.portrait_media_id, c.clip_media_id],
    );
    const [render] = await query<RenderRow>(
      `select * from renders where verdict_id=$1 and portrait_media_id=$2 and clip_media_id=$3`,
      [verdict.id, c.portrait_media_id, c.clip_media_id],
    );
    return { verdict, render };
  });
}

/** The render that belongs to the case's current verdict + current media (if any). */
export async function currentRender(c: CaseRow) {
  if (!c.current_verdict_id || !c.portrait_media_id || !c.clip_media_id) return undefined;
  return one<RenderRow>(`select * from renders where verdict_id=$1 and portrait_media_id=$2 and clip_media_id=$3`, [
    c.current_verdict_id, c.portrait_media_id, c.clip_media_id,
  ]);
}

export async function retryRender(renderId: string) {
  await q(`update renders set status='queued', attempts=0, error=null, progress=0 where id=$1 and status='failed'`, [renderId]);
}

/* ----------------------------- public ------------------------------ */

export interface PublicCase {
  id: string;
  public_no: string;
  is_example: boolean;
  dog_name: string;
  country: string;
  petitions_enabled: boolean;
  published_at: string;
  verdict: VerdictResult;
  family: string;
  render_id: string | null;
  render_ready: boolean;
}

const PUBLIC_WHERE = `c.public_no is not null and c.published_at is not null and c.taken_down_at is null`;

function toPublic(r: Record<string, unknown>): PublicCase {
  return {
    id: r.id as string,
    public_no: r.public_no as string,
    is_example: r.is_example as boolean,
    dog_name: r.dog_name as string,
    country: r.country as string,
    petitions_enabled: r.petitions_enabled as boolean,
    published_at: String(r.published_at),
    verdict: r.result as VerdictResult,
    family: r.family as string,
    render_id: (r.render_id as string) ?? null,
    render_ready: r.render_status === "ready",
  };
}

const PUBLIC_SELECT = `
  select c.id, c.public_no, c.is_example, c.dog_name, c.country, c.petitions_enabled, c.published_at,
         v.result, v.family, r.id as render_id, r.status as render_status
  from cases c
  join verdicts v on v.id = c.current_verdict_id
  left join renders r on r.verdict_id = v.id and r.portrait_media_id = c.portrait_media_id and r.clip_media_id = c.clip_media_id`;

export async function getPublicCase(no: string) {
  const r = await one(`${PUBLIC_SELECT} where c.public_no=$1 and ${PUBLIC_WHERE}`, [no.toUpperCase().replace("–", "-")]);
  return r ? toPublic(r) : undefined;
}

export async function listPublicCases(filter: { country?: string; family?: string }) {
  const params: unknown[] = [];
  let where = PUBLIC_WHERE;
  if (filter.country) {
    params.push(filter.country);
    where += ` and c.country=$${params.length}`;
  }
  if (filter.family) {
    params.push(filter.family);
    where += ` and v.family=$${params.length}`;
  }
  const rows = await q(`${PUBLIC_SELECT} where ${where} order by c.is_example asc, c.published_at desc, c.public_no desc limit 60`, params);
  return rows.map(toPublic);
}

export async function publicCountries() {
  const rows = await q<{ country: string }>(
    `select distinct c.country from cases c where ${PUBLIC_WHERE} and c.country is not null order by 1`,
  );
  return rows.map((r) => r.country);
}

/* ------------------------------ votes ------------------------------ */

export interface Tally {
  clemency: number;
  uphold: number;
  total: number;
  clemencyPct: number;
  upholdPct: number;
}

export async function tally(caseId: string): Promise<Tally> {
  const [row] = await q<{ clemency: number; uphold: number; ex: { clemency: number; uphold: number } | null }>(
    `select
       (select count(*)::int from votes where case_id=$1 and choice='clemency') as clemency,
       (select count(*)::int from votes where case_id=$1 and choice='uphold') as uphold,
       (select example_votes from cases where id=$1) as ex`,
    [caseId],
  );
  const clemency = row.clemency + (row.ex?.clemency ?? 0);
  const uphold = row.uphold + (row.ex?.uphold ?? 0);
  const total = clemency + uphold;
  const clemencyPct = total ? Math.round((clemency / total) * 100) : 0;
  return { clemency, uphold, total, clemencyPct, upholdPct: total ? 100 - clemencyPct : 0 };
}

export async function castVote(caseId: string, voterId: string, choice: "clemency" | "uphold") {
  // The jury closes for good at the Christmas Eve final ruling.
  if (juryClosed()) return myVote(caseId, voterId);
  // Primary key (case_id, voter_id) makes repeat taps, refreshes and races collapse to one vote.
  await q(`insert into votes (case_id, voter_id, choice) values ($1,$2,$3) on conflict (case_id, voter_id) do nothing`, [
    caseId, voterId, choice,
  ]);
  return myVote(caseId, voterId);
}

export async function myVote(caseId: string, voterId: string | undefined) {
  if (!voterId) return undefined;
  const r = await one<{ choice: "clemency" | "uphold" }>(`select choice from votes where case_id=$1 and voter_id=$2`, [caseId, voterId]);
  return r?.choice;
}

/* ------------------------------ stats ------------------------------ */

/** Real activity for social proof: dogs that received a verdict (demo + example cases excluded). */
export async function courtStats() {
  const [r] = await q<{ n: number; latest: string | null }>(
    `select count(distinct v.case_id)::int as n, max(v.created_at) as latest
     from verdicts v join cases c on c.id = v.case_id
     where not c.is_demo and not c.is_example`,
  );
  return { sentenced: r?.n ?? 0, latest: r?.latest ? new Date(r.latest) : null };
}

export function timeAgo(d: Date, now = new Date()) {
  const s = Math.max(0, Math.round((now.getTime() - d.getTime()) / 1000));
  if (s < 90) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 36) return `${h} hr${h === 1 ? "" : "s"} ago`;
  const days = Math.round(h / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

/** The next public case this browser hasn't voted on (real cases before examples), for the jury loop. */
export async function nextCaseFor(voterId: string | undefined, excludeCaseId: string) {
  const rows = await q<Record<string, unknown>>(
    `${PUBLIC_SELECT}
     where ${PUBLIC_WHERE} and c.id <> $1
       and not exists (select 1 from votes v where v.case_id = c.id and v.voter_id = $2)
     order by c.is_example asc, random() limit 1`,
    [excludeCaseId, voterId ?? ""],
  );
  return rows[0] ? toPublic(rows[0]) : undefined;
}

export async function votesBy(voterId: string | undefined) {
  if (!voterId) return 0;
  const [r] = await q<{ n: number }>(`select count(*)::int as n from votes where voter_id=$1`, [voterId]);
  return r?.n ?? 0;
}

/* ----------------------------- appeals ----------------------------- */

/**
 * Issue an appeal verdict inside the caller's transaction: same evidence and answers, a charge
 * this dog hasn't had before, a new immutable verdict version and a queued render.
 */
export async function appealVerdict(caseId: string, query: Db["query"]) {
  const [c] = await query<CaseRow>(`select * from cases where id=$1 for update`, [caseId]);
  if (!c?.current_verdict_id || !c.portrait_media_id || !c.clip_media_id) throw new Error("case has no verdict to appeal");
  const past = await query<{ premise_id: string; n: number }>(
    `select premise_id, (result->>'appeal')::int as n from verdicts where case_id=$1`,
    [caseId],
  );
  const appealNo = Math.max(0, ...past.map((p) => p.n ?? 0)) + 1;
  const inputs = inputsOf(c);
  const result = generateVerdict(inputs, { exclude: past.map((p) => p.premise_id), appeal: appealNo });
  const [{ v }] = await query<{ v: number }>(`select coalesce(max(version),0)+1 as v from verdicts where case_id=$1`, [caseId]);
  const id = newId(9);
  await query(
    `insert into verdicts (id, case_id, version, catalog_version, premise_id, family, inputs, result) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [id, caseId, v, result.catalogVersion, result.premiseId, result.family, JSON.stringify(inputs), JSON.stringify(result)],
  );
  await query(`update cases set current_verdict_id=$2, updated_at=now() where id=$1`, [caseId, id]);
  const renderId = newId(9);
  await query(
    `insert into renders (id, case_id, verdict_id, portrait_media_id, clip_media_id) values ($1,$2,$3,$4,$5)`,
    [renderId, caseId, id, c.portrait_media_id, c.clip_media_id],
  );
  return { verdictId: id, renderId, appealNo };
}

/* --------------------------- leaderboards -------------------------- */

export interface BoardRow {
  public_no: string;
  dog_name: string;
  country: string;
  charge: string;
  clemency: number;
  total: number;
}

/** Real (non-example) public cases with their live vote counts. */
export async function leaderboards() {
  const rows = await q<BoardRow>(
    `select c.public_no, c.dog_name, c.country, v.result->>'charge' as charge,
            count(vt.voter_id) filter (where vt.choice='clemency')::int as clemency,
            count(vt.voter_id)::int as total
     from cases c
     join verdicts v on v.id = c.current_verdict_id
     left join votes vt on vt.case_id = c.id
     where ${PUBLIC_WHERE} and not c.is_example
     group by c.id, c.public_no, c.dog_name, c.country, v.result`,
  );
  const voted = rows.filter((r) => r.total > 0);
  const mostWanted = [...voted].sort((a, b) => b.total - a.total || a.public_no.localeCompare(b.public_no)).slice(0, 5);
  const mostPardoned = voted
    .filter((r) => r.total >= 3)
    .sort((a, b) => b.clemency / b.total - a.clemency / a.total || b.total - a.total)
    .slice(0, 5);
  const byCountry = new Map<string, { country: string; uphold: number; total: number }>();
  for (const r of voted) {
    const c = byCountry.get(r.country) ?? { country: r.country, uphold: 0, total: 0 };
    c.uphold += r.total - r.clemency;
    c.total += r.total;
    byCountry.set(r.country, c);
  }
  const toughest = [...byCountry.values()]
    .filter((c) => c.total >= 5)
    .sort((a, b) => b.uphold / b.total - a.uphold / a.total || b.total - a.total)
    .slice(0, 5);
  return { mostWanted, mostPardoned, toughest };
}
