import { CATALOG_VERSION, FAMILIES, FAMILY_BY_ID, PREMISES, type CatalogPremise } from "./index";
import type { FamilyId } from "./types";
import type { Answers, Choice, QuestionKey } from "../questions";

export interface PetitionArg {
  id: string;
  title: string;
  sub: string;
  /** Completes "I, {signer}, submit that {Name} ___" */
  submit: string;
}

export interface VerdictResult {
  catalogVersion: string;
  premiseId: string;
  family: FamilyId;
  familyLabel: string;
  dogName: string;
  clue: string;
  charge: string;
  finding: string;
  defense: string;
  sentence: string;
  /** Clemency request used to close petitions, e.g. "one corner of cheddar". */
  request: string;
  captions: { charge: string; defense: string; sentence: string };
  petitionArgs: PetitionArg[];
  fixture?: "pickle";
  /** Set on verdicts issued by a paid appeal (1 = first appeal). */
  appeal?: number;
}

export interface VerdictInputs {
  dogName: string;
  clue: string;
  answers: Required<Answers>;
}

/* ----------------------------- helpers ----------------------------- */

export function hash(s: string) {
  // FNV-1a 32-bit: stable across runtimes and releases.
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
const pick = <T,>(arr: T[], seed: string) => arr[hash(seed) % arr.length];

export function cleanClue(raw: string) {
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/["“”«»]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);
}

export function tokens(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s'-]/g, " ")
    .split(/[\s'-]+/)
    .filter((t) => t.length >= 2)
    .map((t) => (t.length > 4 && t.endsWith("s") && !t.endsWith("ss") ? t.slice(0, -1) : t));
}

function kwHit(token: string, kw: string) {
  if (token === kw) return true;
  if (token.length >= 4 && kw.length >= 4 && (token.startsWith(kw) || kw.startsWith(token))) return true;
  return false;
}

function premiseKwScore(p: CatalogPremise, toks: string[]) {
  let s = 0;
  for (const t of toks) if (p.kw.some((k) => kwHit(t, k))) s++;
  return s;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const firstSentence = (s: string) => (s.match(/^.*?[.!?](\s|$)/)?.[0] ?? s).trim();
const afterFirstSentence = (s: string) => s.slice(firstSentence(s).length).trim();

/* ------------------------ answers -> family ------------------------ */

type W = Partial<Record<FamilyId, number>>;
const WEIGHTS: Record<QuestionKey, Record<Choice, W>> = {
  motive: {
    A: { food: 3, presents: 1, stockings: 1, guests: 1 },
    B: { laps: 3, sofas: 2, carols: 1 },
    C: { snow: 3, guests: 2, elves: 1, sleighs: 1 },
  },
  method: {
    A: { stockings: 3, toys: 2, presents: 1 },
    B: { food: 2, elves: 2, sleighs: 1 },
    C: { presents: 2, trees: 2, carols: 1, sofas: 1 },
  },
  accomplice: {
    A: { sleighs: 2, snow: 1, toys: 1 },
    B: { laps: 1, carols: 2, guests: 1 },
    C: { trees: 2, elves: 1, toys: 1 },
  },
  reaction: {
    A: { guests: 1, elves: 1, carols: 1 },
    B: { sofas: 2, laps: 1 },
    C: { trees: 1, toys: 2 },
  },
  bargain: {
    A: { sofas: 2, laps: 1 },
    B: { food: 1, presents: 1 },
    C: { sleighs: 2, snow: 1 },
  },
};

export function scoreFamilies(inputs: VerdictInputs) {
  const toks = tokens(inputs.clue);
  const scores = {} as Record<FamilyId, number>;
  for (const f of FAMILIES) scores[f.id] = 0;
  for (const k of Object.keys(WEIGHTS) as QuestionKey[]) {
    const w = WEIGHTS[k][inputs.answers[k]];
    for (const [fam, v] of Object.entries(w)) scores[fam as FamilyId] += v ?? 0;
  }
  // The owner's clue anchors the subject: a keyword hit outweighs the quiz.
  for (const f of FAMILIES) {
    const hits = PREMISES.filter((p) => p.family === f.id).map((p) => premiseKwScore(p, toks));
    const best = Math.max(0, ...hits);
    const breadth = Math.min(4, hits.filter((h) => h > 0).length);
    scores[f.id] += best * 6 + breadth * 2;
  }
  return scores;
}

function seedOf(i: VerdictInputs) {
  const a = i.answers;
  return `${i.dogName.toLowerCase()}|${i.clue.toLowerCase()}|${a.motive}${a.method}${a.accomplice}${a.reaction}${a.bargain}`;
}

/** Families from best to worst fit for these inputs. */
export function familyOrder(inputs: VerdictInputs): FamilyId[] {
  const scores = scoreFamilies(inputs);
  const seed = seedOf(inputs);
  return (Object.keys(scores) as FamilyId[]).sort(
    (x, y) => scores[y] - scores[x] || (hash(seed + x) % 997) - (hash(seed + y) % 997),
  );
}

export function chooseFamily(inputs: VerdictInputs): FamilyId {
  return familyOrder(inputs)[0];
}

const AFFINITY: Record<QuestionKey, Record<Choice, string[]>> = {
  motive: { A: ["cheese", "wrapper", "snack"], B: ["lap", "cuddle", "knee"], C: ["noise", "door", "window", "bark"] },
  method: { A: ["sock", "diversion", "decoy"], B: ["fridge", "toll", "block"], C: ["blink", "sneak", "quiet"] },
  accomplice: { A: ["alone", "solo"], B: ["human", "hand"], C: ["cat"] },
  reaction: { A: ["paw", "handshake"], B: ["nap", "sleep"], C: ["cat", "blame"] },
  bargain: { A: ["sofa", "cushion"], B: ["cheddar", "cheese"], C: ["walk", "route"] },
};

/** A family's premises from best to worst fit (the first is the normal verdict's premise). */
export function premiseOrder(inputs: VerdictInputs, family: FamilyId): CatalogPremise[] {
  const toks = tokens(inputs.clue);
  const seed = seedOf(inputs);
  const words = (Object.keys(AFFINITY) as QuestionKey[]).flatMap((k) => AFFINITY[k][inputs.answers[k]]);
  return PREMISES.filter((p) => p.family === family)
    .map((p) => {
      const text = `${p.charge} ${p.kw.join(" ")} ${p.place} ${p.loot} ${p.deed}`.toLowerCase();
      const aff = words.reduce((s, w) => s + (text.includes(w) ? 1 : 0), 0);
      return { p, score: premiseKwScore(p, toks) * 100 + aff + (hash(seed + p.id) % 1000) / 250 };
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.p);
}

export function choosePremise(inputs: VerdictInputs, family: FamilyId): CatalogPremise {
  return premiseOrder(inputs, family)[0];
}

/** Best-fitting premise not in `exclude` (used by appeals: never repeat a charge for this dog). */
export function nextPremise(inputs: VerdictInputs, exclude: Set<string>): CatalogPremise {
  for (const fam of familyOrder(inputs)) {
    const p = premiseOrder(inputs, fam).find((x) => !exclude.has(x.id));
    if (p) return p;
  }
  return premiseOrder(inputs, familyOrder(inputs)[0])[0];
}

/* -------------------------- text assembly -------------------------- */

const OPENER: Record<Choice, string> = {
  A: "At the first crinkle",
  B: "The moment a lap came free",
  C: "At the first suspicious noise",
};
const ACCOMPLICE: Record<Choice, string[]> = {
  A: ["Working alone", "With no accomplice in sight"],
  B: ["With a soft-hearted human holding the door", "With a soft-hearted human as cover"],
  C: ["With the cat on lookout", "With the cat keeping watch from the stairs"],
};
/** Reaction + bargain: what would buy the dog's silence. */
const CLOSER: Record<Choice, (subject: string, item: string) => string> = {
  A: (s, item) => `one raised paw offered to keep ${s} quiet for ${item}.`,
  B: (s, item) => `a very long nap ended questioning; silence on ${s} costs ${item}.`,
  C: (s, item) => `one pointed look blamed the cat; silence on ${s} costs ${item}.`,
};
const BARGAIN_ITEM: Record<Choice, string> = {
  A: "sole custody of the sofa",
  B: "a corner of cheddar",
  C: "a walk with no fixed route",
};
const REQUEST: Record<Choice, string> = {
  A: "sole custody of the sofa",
  B: "one corner of cheddar",
  C: "one walk with no fixed route",
};
const SENTENCE_TAIL: Record<Choice, string> = {
  A: "Share the sofa for one film.",
  B: "Accept compliments only.",
  C: "Walk the agreed route only.",
};
const DEFENSE_TAG: Record<Choice, string> = {
  A: "Let's shake on it.",
  B: "Wake me for the verdict.",
  C: "Ask the cat.",
};

function methodClause(m: Choice, p: CatalogPremise) {
  if (m === "A") return `staged a sock diversion and ${p.deed}`;
  if (m === "B") return `blocked ${p.place} and ${p.deed}`;
  return `waited for one human blink and ${p.deed}`;
}

function closer(inputs: VerdictInputs) {
  const subject = inputs.clue ? `the “${inputs.clue}”` : "the whole matter";
  return CLOSER[inputs.answers.reaction](subject, BARGAIN_ITEM[inputs.answers.bargain]);
}

function accompliceArg(c: Choice, p: CatalogPremise): PetitionArg {
  if (c === "A")
    return {
      id: "good-faith",
      title: "Acting in good faith",
      sub: "Nobody said it was against the rules.",
      submit: `acted alone and in good faith. Nobody ever said ${p.loot} was off limits.`,
    };
  if (c === "B")
    return {
      id: "entrapment",
      title: "Entrapment",
      sub: "A human held the door open.",
      submit: "was waved through by a soft-hearted human. The door was held open. The defendant simply walked in.",
    };
  return {
    id: "mistaken-identity",
    title: "Mistaken identity",
    sub: "Has anyone interviewed the cat?",
    submit: "has been mistaken for the real mastermind. Nobody has interviewed the cat.",
  };
}

function bargainArg(c: Choice): PetitionArg {
  if (c === "A")
    return {
      id: "squatters-rights",
      title: "Squatter's rights",
      sub: "Possession is nine-tenths of the sofa.",
      submit: "has held the sofa for many seasons. Possession is nine-tenths of the sofa.",
    };
  if (c === "B")
    return {
      id: "customary-tip",
      title: "Customary tip",
      sub: "Cheddar is a gratuity.",
      submit: "accepted the cheddar as a customary tip. A gratuity is not a tax.",
    };
  return {
    id: "community-service",
    title: "Community service",
    sub: "Someone has to inspect the neighbourhood.",
    submit: "was carrying out an unpaid neighbourhood inspection. Every route needed checking.",
  };
}

/* ---------------------------- fixture ----------------------------- */

const PICKLE_KEY = "pickle|cheese tax|ABCAB";

function pickleFixture(inputs: VerdictInputs): VerdictResult {
  const p = PREMISES.find((x) => x.id === "food-01")!;
  return {
    catalogVersion: CATALOG_VERSION,
    premiseId: p.id,
    family: "food",
    familyLabel: FAMILY_BY_ID.food.label,
    dogName: inputs.dogName,
    clue: inputs.clue,
    charge: "Unlicensed cheese taxation",
    finding:
      "At the first crinkle, Pickle blocked the fridge. The cat stood lookout. One raised paw set the “cheese tax” at a corner of cheddar.",
    defense: "The fridge light came on. That means my shift started.",
    sentence: "Guard the Christmas crackers for one carol. Accept compliments only.",
    request: "one corner of cheddar",
    captions: {
      charge: "Unlicensed cheese taxation",
      defense: "The fridge light came on.",
      sentence: "Guard the Christmas crackers for one carol.",
    },
    petitionArgs: [
      {
        id: "plea",
        title: "Essential fridge worker",
        sub: "Someone has to cover the night shift.",
        submit: "was working the fridge shift. The light came on. The employee reported for duty.",
      },
      {
        id: "mistaken-identity",
        title: "Mistaken identity",
        sub: "Has anyone interviewed the cat?",
        submit: "has been mistaken for the real mastermind. Nobody has interviewed the cat.",
      },
      {
        id: "customary-tip",
        title: "Customary tip",
        sub: "Cheddar is a gratuity.",
        submit: "accepted the cheddar as a customary tip. A gratuity is not a tax.",
      },
    ],
    fixture: "pickle",
  };
}

/* ---------------------------- generate ---------------------------- */

export function generateVerdict(raw: VerdictInputs, opts: { exclude?: string[]; appeal?: number } = {}): VerdictResult {
  const inputs: VerdictInputs = {
    dogName: raw.dogName.trim().slice(0, 24) || "The defendant",
    clue: cleanClue(raw.clue),
    answers: raw.answers,
  };
  const a = inputs.answers;
  const appealing = !!opts.appeal;
  if (!appealing && `${inputs.dogName.toLowerCase()}|${inputs.clue.toLowerCase()}|${a.motive}${a.method}${a.accomplice}${a.reaction}${a.bargain}` === PICKLE_KEY) {
    return pickleFixture(inputs);
  }
  const p = appealing ? nextPremise(inputs, new Set(opts.exclude ?? [])) : choosePremise(inputs, chooseFamily(inputs));
  const family = p.family;
  const fam = FAMILY_BY_ID[family];
  const seed = seedOf(inputs) + (appealing ? `#appeal${opts.appeal}` : "");
  const n = inputs.dogName;

  // Two sentences: what happened, then who helped and what would buy silence.
  const finding = `${OPENER[a.motive]}, ${n} ${methodClause(a.method, p)}. ${pick(ACCOMPLICE[a.accomplice], seed + "acc")}, ${closer(inputs)}`;

  const tag = DEFENSE_TAG[a.reaction];
  const defense = p.excuse.length + tag.length + 1 <= 90 ? `${p.excuse} ${tag}` : p.excuse;
  const duty = pick(fam.duties, seed + "duty");
  const sentence = `${duty} ${SENTENCE_TAIL[a.bargain]}`;

  return {
    catalogVersion: CATALOG_VERSION,
    premiseId: p.id,
    family,
    familyLabel: fam.label,
    dogName: n,
    clue: inputs.clue,
    charge: p.charge,
    finding,
    defense,
    sentence,
    request: REQUEST[a.bargain],
    ...(appealing ? { appeal: opts.appeal } : {}),
    captions: {
      charge: p.charge,
      defense: firstSentence(p.excuse),
      sentence: duty,
    },
    petitionArgs: [
      { id: "plea", title: p.plea.title, sub: p.plea.sub, submit: p.plea.submit },
      accompliceArg(a.accomplice, p),
      bargainArg(a.bargain),
    ],
  };
}

/* -------------------------- presentation -------------------------- */

/** "Unlicensed cheese taxation" -> ["Unlicensed", "cheese taxation"] (second part is set in italic). */
export function splitCharge(charge: string): [string, string] {
  const i = charge.indexOf(" ");
  return i < 0 ? [charge, ""] : [charge.slice(0, i), charge.slice(i + 1)];
}

export function petitionDocument(v: VerdictResult, arg: PetitionArg, signer: string) {
  const body = `I, ${signer}, submit that ${v.dogName} ${arg.submit}`;
  const rest = afterFirstSentence(arg.submit);
  return {
    salutation: "Dear Santa,",
    body,
    request: `I request clemency and ${v.request}.`,
    /** Short public pull-quote for the filed petition. */
    quote: rest || cap(arg.submit),
    signer,
    argumentTitle: arg.title,
  };
}
