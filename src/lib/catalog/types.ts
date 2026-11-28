/**
 * Charge-premise catalog contract. A premise is one distinct comic crime.
 *
 * How the generator uses each field (Name = the dog's name):
 *   finding : "{opener}, {Name} blocked {place} and {deed}."  /  "{Name} waited for one human blink and {deed}."
 *   defense : "{excuse}"                      (first person, the dog speaking)
 *   caption : first sentence of excuse        (burned into the 9:16 video; must be short)
 *   petition: "I, {Signer}, submit that {Name} {plea.submit}"   (shown as option "{plea.title}" / "{plea.sub}")
 *   generic petition args may say "{Name} believed {loot} was fair payment."
 */
export type FamilyId =
  | "food"
  | "presents"
  | "stockings"
  | "trees"
  | "toys"
  | "carols"
  | "sofas"
  | "laps"
  | "sleighs"
  | "elves"
  | "snow"
  | "guests";

export interface Premise {
  /** Mock-legal offence name, sentence case, 2–5 words, <= 34 chars. e.g. "Unlicensed cheese taxation" */
  charge: string;
  /** 3–8 lowercase single words an owner might type as the dog's signature word/phrase. */
  kw: string[];
  /** Noun phrase with article, <= 28 chars, fits "blocked {place}". e.g. "the fridge" */
  place: string;
  /** Noun phrase with article, <= 30 chars: what the dog was really after. e.g. "a corner of cheddar" */
  loot: string;
  /** Past-tense verb phrase, <= 60 chars, completes "{Name} blocked {place} and ___". e.g. "set a toll on every cheese wrapper" */
  deed: string;
  /** First-person defense, 1–2 sentences, <= 70 chars; FIRST sentence <= 34 chars. */
  excuse: string;
  plea: {
    /** <= 26 chars. e.g. "Essential fridge worker" */
    title: string;
    /** <= 44 chars. e.g. "Someone has to cover the night shift." */
    sub: string;
    /** Completes "I, Jules, submit that Pickle ___", <= 120 chars, no he/she for the dog. */
    submit: string;
  };
}

export interface FamilyModule {
  id: FamilyId;
  /** Court filter label, e.g. "Food crimes" */
  label: string;
  /** Six harmless Christmas sentences (community service), each one sentence <= 52 chars. */
  duties: string[];
  premises: Premise[];
}
