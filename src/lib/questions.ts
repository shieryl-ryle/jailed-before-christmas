/** The five intake questions, in the approved PDF order. Choices are fixed (A/B/C). */
export type Choice = "A" | "B" | "C";
export type QuestionKey = "motive" | "method" | "accomplice" | "reaction" | "bargain";
export type Answers = Partial<Record<QuestionKey, Choice>>;

export const QUESTION_KEYS: QuestionKey[] = ["motive", "method", "accomplice", "reaction", "bargain"];

export interface Question {
  key: QuestionKey;
  kicker: string;
  /** Upper-case condensed line; {NAME} is replaced with the dog's name in caps. */
  head: string;
  /** Italic serif line. */
  tail: string;
  art: string;
  artBg: string;
  /** Choice text. `he` = demo wording (PDF), `neutral` = wording for every other dog. */
  choices: Record<Choice, { he: string; neutral: string }>;
}

export const QUESTIONS: Question[] = [
  {
    key: "motive",
    kicker: "The motive",
    head: "What gets {NAME}",
    tail: "out of bed?",
    art: "/art/cheese.png",
    artBg: "var(--illus-bg)",
    choices: {
      A: { he: "The rustle of a cheese wrapper.", neutral: "The rustle of a cheese wrapper." },
      B: { he: "A lap going spare.", neutral: "A lap going spare." },
      C: { he: "A suspicious noise outside.", neutral: "A suspicious noise outside." },
    },
  },
  {
    key: "method",
    kicker: "The method",
    head: "How does {HE}",
    tail: "start trouble?",
    art: "/art/fridge.png",
    artBg: "var(--illus-bg-green)",
    choices: {
      A: { he: "Stages a diversion with a sock.", neutral: "Stages a diversion with a sock." },
      B: { he: "Blocks the fridge and sets a toll.", neutral: "Blocks the fridge and sets a toll." },
      C: { he: "Waits for his human to blink.", neutral: "Waits for the humans to blink." },
    },
  },
  {
    key: "accomplice",
    kicker: "The accomplice",
    head: "Who's in",
    tail: "on the job?",
    art: "/art/cat.png",
    artBg: "var(--illus-bg-warm)",
    choices: {
      A: { he: "Nobody. He works alone.", neutral: "Nobody. A solo operation." },
      B: { he: "The nearest soft-hearted human.", neutral: "The nearest soft-hearted human." },
      C: { he: "The cat. An excellent lookout.", neutral: "The cat. An excellent lookout." },
    },
  },
  {
    key: "reaction",
    kicker: "The reaction",
    head: "Caught red-pawed.",
    tail: "Now what?",
    art: "/art/paw.png",
    artBg: "var(--illus-bg)",
    choices: {
      A: { he: "Offers one paw for a handshake.", neutral: "Offers one paw for a handshake." },
      B: { he: "Suddenly needs a very long nap.", neutral: "Suddenly needs a very long nap." },
      C: { he: "Looks pointedly at the cat.", neutral: "Looks pointedly at the cat." },
    },
  },
  {
    key: "bargain",
    kicker: "The bargain",
    head: "What would buy",
    tail: "{his} silence?",
    art: "/art/gift.png",
    artBg: "var(--illus-bg)",
    choices: {
      A: { he: "Sole custody of the sofa.", neutral: "Sole custody of the sofa." },
      B: { he: "One corner of cheddar.", neutral: "One corner of cheddar." },
      C: { he: "A walk with no fixed route.", neutral: "A walk with no fixed route." },
    },
  },
];

/** Demo (Pickle) uses the approved "he" wording; every other dog gets neutral wording with their name. */
export function questionText(q: Question, dogName: string, demoWording: boolean) {
  const name = dogName.trim() || "your dog";
  const head = q.head
    .replace("{NAME}", name)
    .replace("{HE}", demoWording ? "he" : name);
  const tail = q.tail.replace("{his}", demoWording ? "his" : `${name}'s`);
  const choices = (Object.keys(q.choices) as Choice[]).map((c) => ({
    id: c,
    text: demoWording ? q.choices[c].he : q.choices[c].neutral,
  }));
  return { head, tail, choices };
}

export function isComplete(a: Answers) {
  return QUESTION_KEYS.every((k) => a[k] === "A" || a[k] === "B" || a[k] === "C");
}
