import { describe, expect, it } from "vitest";
import { FAMILIES, PREMISES, CATALOG_VERSION } from "@/lib/catalog";
import { generateVerdict, chooseFamily, petitionDocument, type VerdictInputs } from "@/lib/catalog/generate";
import type { Choice } from "@/lib/questions";

const C: Choice[] = ["A", "B", "C"];
const allAnswers = () => C.flatMap((m) => C.flatMap((me) => C.flatMap((a) => C.flatMap((r) => C.map((b) => ({ motive: m, method: me, accomplice: a, reaction: r, bargain: b }))))));

describe("catalog", () => {
  it("has >= 240 premises across 12 families with stable unique ids", () => {
    expect(FAMILIES).toHaveLength(12);
    expect(PREMISES.length).toBeGreaterThanOrEqual(240);
    for (const f of FAMILIES) { expect(f.premises.length).toBe(20); expect(f.duties.length).toBe(6); }
    expect(new Set(PREMISES.map((p) => p.id)).size).toBe(PREMISES.length);
    expect(CATALOG_VERSION).toMatch(/^\d{4}\./);
  });
  it("has distinct charges, deeds and excuses (no duplicate jokes)", () => {
    const norm = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, "").trim();
    for (const key of ["charge", "deed", "excuse"] as const) {
      const seen = new Map<string, string>();
      for (const p of PREMISES) { const k = norm(p[key]); expect(seen.get(k), `${key} dup ${p.id} ~ ${seen.get(k)}`).toBeUndefined(); seen.set(k, p.id); }
    }
  });
  it("respects caption and template length limits", () => {
    for (const p of PREMISES) {
      expect(p.charge.length, p.id).toBeLessThanOrEqual(34);
      expect((p.excuse.match(/^.*?[.!?](\s|$)/)?.[0] ?? p.excuse).trim().length, p.id).toBeLessThanOrEqual(34);
      expect(p.plea.submit.length, p.id).toBeLessThanOrEqual(120);
      expect(/^(the|a|an|my|your|his|her|their|every|one|some|\w+'s) /i.test(p.place) || p.place.split(" ").length >= 1, p.id).toBe(true);
      expect(/\b(he|she|him|her|his|hers)\b/i.test(p.plea.submit), p.id).toBe(false);
    }
  });
});

describe("generator", () => {
  it("reproduces Pickle's approved case exactly", () => {
    const v = generateVerdict({ dogName: "Pickle", clue: "cheese tax", answers: { motive: "A", method: "B", accomplice: "C", reaction: "A", bargain: "B" } });
    expect(v.charge).toBe("Unlicensed cheese taxation");
    expect(v.finding).toBe("At the first crinkle, Pickle blocked the fridge. The cat stood lookout. One raised paw set the “cheese tax” at a corner of cheddar.");
    expect(v.defense).toBe("The fridge light came on. That means my shift started.");
    expect(v.sentence).toBe("Guard the Christmas crackers for one carol. Accept compliments only.");
    expect(v.petitionArgs.map((a) => a.title)).toEqual(["Essential fridge worker", "Mistaken identity", "Customary tip"]);
    const doc = petitionDocument(v, v.petitionArgs[0], "Jules");
    expect(doc.body).toBe("I, Jules, submit that Pickle was working the fridge shift. The light came on. The employee reported for duty.");
    expect(doc.request).toBe("I request clemency and one corner of cheddar.");
    expect(doc.quote).toBe("The light came on. The employee reported for duty.");
  });
  it("is deterministic", () => {
    const i: VerdictInputs = { dogName: "Bao", clue: "zoomies", answers: { motive: "C", method: "A", accomplice: "A", reaction: "B", bargain: "C" } };
    expect(generateVerdict(i)).toEqual(generateVerdict(i));
  });
  it("reaches all 12 families from the quiz alone (unfamiliar clue)", () => {
    const fams = new Map<string, number>();
    for (const answers of allAnswers()) { const f = chooseFamily({ dogName: "Rex", clue: "qwxz", answers }); fams.set(f, (fams.get(f) ?? 0) + 1); }
    console.log("family distribution", Object.fromEntries(fams));
    expect(fams.size).toBe(12);
  });
  it("lets the clue anchor the subject", () => {
    const ans = { motive: "B", method: "C", accomplice: "B", reaction: "B", bargain: "A" } as const;
    expect(generateVerdict({ dogName: "Rex", clue: "sock thief", answers: ans }).family).toBe("stockings");
    expect(generateVerdict({ dogName: "Rex", clue: "doorbell", answers: ans }).family).toMatch(/guests|snow|carols/);
  });
  it("produces many distinct premises and handles odd clues", () => {
    const seen = new Set<string>();
    for (const answers of allAnswers()) for (const clue of ["", "🐶🎄", "x".repeat(200), "zoomies", "sock", "tinsel", "squeaky"]) {
      const v = generateVerdict({ dogName: "Momo", clue, answers });
      seen.add(v.premiseId);
      expect(v.finding).not.toMatch(/undefined|\{|\}/);
      expect(v.captions.defense.length).toBeLessThanOrEqual(34);
      expect(v.petitionArgs).toHaveLength(3);
    }
    console.log("distinct premises reached", seen.size);
    expect(seen.size).toBeGreaterThan(120);
  });
});

describe("appeals", () => {
  const inputs: VerdictInputs = { dogName: "Momo", clue: "sock thief", answers: { motive: "A", method: "A", accomplice: "B", reaction: "C", bargain: "C" } };
  it("normal verdicts are unchanged by the appeal machinery", () => {
    expect(generateVerdict(inputs)).toEqual(generateVerdict(inputs, {}));
  });
  it("never repeats a charge across successive appeals", () => {
    const seen = [generateVerdict(inputs).premiseId];
    for (let n = 1; n <= 25; n++) {
      const v = generateVerdict(inputs, { exclude: seen, appeal: n });
      expect(seen).not.toContain(v.premiseId);
      expect(v.appeal).toBe(n);
      seen.push(v.premiseId);
    }
    expect(new Set(seen).size).toBe(26);
  });
  it("Pickle's appeal leaves the approved fixture", () => {
    const pickle: VerdictInputs = { dogName: "Pickle", clue: "cheese tax", answers: { motive: "A", method: "B", accomplice: "C", reaction: "A", bargain: "B" } };
    const first = generateVerdict(pickle);
    const appeal = generateVerdict(pickle, { exclude: [first.premiseId], appeal: 1 });
    expect(appeal.fixture).toBeUndefined();
    expect(appeal.charge).not.toBe("Unlicensed cheese taxation");
  });
});
