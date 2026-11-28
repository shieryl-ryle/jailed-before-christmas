import fsp from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { config } from "./config";
import { q, one, tx } from "./db";
import { newId, newToken, sha256 } from "./ids";
import { ffmpeg } from "./ffmpeg";
import { attachFixtureMedia } from "./uploads";
import { CATALOG_VERSION, FAMILY_BY_ID } from "./catalog";
import { generateVerdict, type VerdictResult } from "./catalog/generate";
import { ensureVerdict, type CaseRow, type MediaRow, type RenderRow, DEMO_CASE_NO } from "./cases";

const PICKLE_ANSWERS = { motive: "A", method: "B", accomplice: "C", reaction: "A", bargain: "B" } as const;

/** Hand-written example verdicts for the two sample docket entries shown in the approved design. */
function exampleVerdict(dogName: string, family: "food", over: Partial<VerdictResult>): VerdictResult {
  const base = generateVerdict({ dogName, clue: "toast", answers: { ...PICKLE_ANSWERS, accomplice: "B" } });
  return { ...base, family, familyLabel: FAMILY_BY_ID[family].label, catalogVersion: CATALOG_VERSION, ...over };
}

const EXAMPLES = [
  {
    no: "NP-019",
    name: "Bao",
    art: "fridge.png",
    verdict: exampleVerdict("Bao", "food", {
      premiseId: "example-bao",
      clue: "toast inspector",
      charge: "Unauthorized toast appraisal",
      finding: "At the first pop of the toaster, Bao blocked the counter and graded every slice out loud. A soft-hearted human accepted the ratings; one raised paw offered to keep the scores quiet for a buttered crust.",
      defense: "Somebody has to check the crunch. I'm qualified.",
      sentence: "Inspect the Christmas cracker crumbs after dinner. Accept compliments only.",
      request: "one buttered crust",
      captions: { charge: "Unauthorized toast appraisal", defense: "Somebody has to check the crunch.", sentence: "Inspect the Christmas cracker crumbs." },
    }),
    votes: { clemency: 61, uphold: 19 },
  },
  {
    no: "NP-011",
    name: "Dot",
    art: "paw.png",
    verdict: exampleVerdict("Dot", "food", {
      premiseId: "example-dot",
      clue: "biscuit radar",
      charge: "Tampering with the biscuit tin",
      finding: "At the first rattle of the lid, Dot nosed the biscuit tin open and rearranged it by size. With the cat on lookout, one pointed look blamed the cat; silence on the “biscuit radar” costs one plain biscuit.",
      defense: "The lid was loose. I secured it.",
      sentence: "Guard the biscuit tin for one carol. Share nicely.",
      request: "one plain biscuit",
      captions: { charge: "Tampering with the biscuit tin", defense: "The lid was loose. I secured it.", sentence: "Guard the biscuit tin for one carol." },
    }),
    votes: { clemency: 33, uphold: 27 },
  },
];

async function makeArtFixtures(art: string, dir: string) {
  await fsp.mkdir(dir, { recursive: true });
  const portrait = path.join(dir, "portrait.jpg");
  const clip = path.join(dir, "clip.mp4");
  try {
    await fsp.access(clip);
    return { portrait, clip };
  } catch {}
  const ill = await sharp(path.join(process.cwd(), "public", "art", art)).resize(640, 640, { fit: "inside" }).toBuffer();
  await sharp({ create: { width: 900, height: 1200, channels: 3, background: "#ECEFD9" } })
    .composite([{ input: ill, gravity: "center" }])
    .jpeg({ quality: 88 })
    .toFile(portrait);
  await ffmpeg(
    ["-loop", "1", "-i", portrait, "-vf",
      "scale=1800:2400,zoompan=z='min(zoom+0.0012,1.15)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=180:s=720x960:fps=30,format=yuv420p",
      "-t", "6", "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", clip],
    { timeoutMs: 120_000 },
  );
  return { portrait, clip };
}

async function seedPickle() {
  if (await one(`select 1 from cases where public_no=$1`, [DEMO_CASE_NO])) return;
  const id = newId(9);
  await q(
    `insert into cases (id, owner_token_hash, is_example, dog_name, clue, answers, public_no, country, petitions_enabled, published_at, example_votes)
     values ($1,$2,true,'Pickle','cheese tax',$3,$4,'Philippines',true,now() - interval '2 days',$5)`,
    [id, sha256(newToken()), JSON.stringify(PICKLE_ANSWERS), DEMO_CASE_NO, JSON.stringify({ clemency: 205, uphold: 45 })],
  );
  await attachFixtureMedia(id, path.join(config.fixturesDir, "pickle-portrait.jpg"), path.join(config.fixturesDir, "pickle-clip.mp4"));
  await ensureVerdict(id);
}

async function seedExample(ex: (typeof EXAMPLES)[number]) {
  if (await one(`select 1 from cases where public_no=$1`, [ex.no])) return;
  const id = newId(9);
  await q(
    `insert into cases (id, owner_token_hash, is_example, dog_name, clue, answers, public_no, country, petitions_enabled, published_at, example_votes)
     values ($1,$2,true,$3,$4,$5,$6,'Philippines',true,now() - interval '5 days',$7)`,
    [id, sha256(newToken()), ex.name, ex.verdict.clue, JSON.stringify({ ...PICKLE_ANSWERS, accomplice: "B" }), ex.no, JSON.stringify(ex.votes)],
  );
  const f = await makeArtFixtures(ex.art, path.join(config.workDir, "..", "fixtures", ex.no));
  const m = await attachFixtureMedia(id, f.portrait, f.clip);
  await tx(async (query) => {
    const vid = newId(9);
    const [c] = await query<CaseRow>(`select * from cases where id=$1`, [id]);
    await query(
      `insert into verdicts (id, case_id, version, catalog_version, premise_id, family, inputs, result) values ($1,$2,1,$3,$4,$5,$6,$7)`,
      [vid, id, CATALOG_VERSION, ex.verdict.premiseId, ex.verdict.family,
        JSON.stringify({ dogName: c.dog_name, clue: c.clue, answers: c.answers }), JSON.stringify(ex.verdict)],
    );
    await query(`update cases set current_verdict_id=$2 where id=$1`, [id, vid]);
    await query(`insert into renders (id, case_id, verdict_id, portrait_media_id, clip_media_id) values ($1,$2,$3,$4,$5)`, [
      newId(9), id, vid, m.portrait.id, m.clip.id,
    ]);
  });
}

type G = typeof globalThis & { __jbcSeed?: Promise<void> };
export function ensureSeeded() {
  const g = globalThis as G;
  if (!g.__jbcSeed) {
    g.__jbcSeed = (async () => {
      if (process.env.SEED_EXAMPLES === "0") return;
      await seedPickle();
      for (const ex of EXAMPLES) await seedExample(ex);
      // Link-preview / share cards for the example cases (built once their films are ready).
      const { queueShareKit } = await import("./worker");
      for (const r of await q<{ id: string }>(`select id from cases where is_example`)) await queueShareKit(r.id);
    })().catch((e) => {
      console.error("[seed]", e);
      g.__jbcSeed = undefined;
    });
  }
  return g.__jbcSeed;
}

/* ------------------------------ demo ------------------------------- */

async function pickleTemplate() {
  await ensureSeeded();
  return one<CaseRow>(`select * from cases where public_no=$1 and is_example`, [DEMO_CASE_NO]);
}

/**
 * Pickle's demo: a private, unpublishable draft pre-filled with the approved fixture.
 * Media rows point at the template's normalized files; nothing from it can be sold or published.
 */
export async function createDemoDraft() {
  const t = await pickleTemplate();
  if (!t) throw new Error("demo template missing");
  const id = newId(9);
  const token = newToken();
  const media = await q<MediaRow & { original_key: string }>(`select * from media where id = any($1::text[])`, [[t.portrait_media_id, t.clip_media_id]]);
  await tx(async (query) => {
    await query(
      `insert into cases (id, owner_token_hash, is_demo, dog_name, clue, answers) values ($1,$2,true,'Pickle','cheese tax',$3)`,
      [id, sha256(token), JSON.stringify(PICKLE_ANSWERS)],
    );
    for (const m of media) {
      const mid = newId(9);
      await query(
        `insert into media (id, case_id, kind, status, original_key, normalized_key, thumb_key, width, height, duration_ms, has_audio, source_mime)
         values ($1,$2,$3,'ready',$4,$5,$6,$7,$8,$9,$10,'fixture')`,
        [mid, id, m.kind, m.original_key, m.normalized_key, m.thumb_key, m.width, m.height, m.duration_ms, m.has_audio],
      );
      await query(`update cases set ${m.kind === "portrait" ? "portrait_media_id" : "clip_media_id"}=$2 where id=$1`, [id, mid]);
    }
  });
  return { id, token };
}

/** If a demo draft still matches the approved fixture, reuse the template's finished film. */
export async function reuseDemoRender(c: CaseRow, render: RenderRow, verdict: VerdictResult) {
  if (!c.is_demo || render.status !== "queued" || verdict.fixture !== "pickle") return;
  const t = await pickleTemplate();
  if (!t) return;
  const tr = await one<RenderRow>(
    `select r.* from renders r where r.case_id=$1 and r.status='ready' order by r.created_at desc limit 1`,
    [t.id],
  );
  const mine = await q<MediaRow>(`select * from media where id = any($1::text[])`, [[render.portrait_media_id, render.clip_media_id]]);
  const theirs = await q<MediaRow>(`select * from media where id = any($1::text[])`, [[t.portrait_media_id, t.clip_media_id]]);
  const same = mine.every((m) => theirs.some((x) => x.normalized_key === m.normalized_key));
  if (!tr || !same) return;
  await q(
    `update renders set status='ready', progress=100, final_key=$2, preview_key=$3, poster_key=$4, finished_at=now() where id=$1 and status='queued'`,
    [render.id, tr.final_key, tr.preview_key, tr.poster_key],
  );
}
