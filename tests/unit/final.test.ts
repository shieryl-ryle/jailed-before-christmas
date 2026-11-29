import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

process.env.PGLITE_DIR = ":memory:";
process.env.PAYMENT_PROVIDER = "simulator";

const { q, getDb } = await import("@/lib/db");
const { castVote, tally, leaderboards } = await import("@/lib/cases");
const { FINAL_RULING_AT, finalOutcome, juryClosed, petitionsOpen, daysUntilRuling } = await import("@/lib/final");
const { renderFinalRulingPdf } = await import("@/lib/pdf");

async function mkCase(id: string, name: string, country = "Philippines", example = false) {
  await q(
    `insert into cases (id, owner_token_hash, dog_name, public_no, published_at, petitions_enabled, country, is_example)
     values ($1,'h',$2,$3,now(),true,$4,$5)`,
    [id, name, `NP-${id}`, country, example],
  );
  await q(
    `insert into verdicts (id, case_id, version, catalog_version, premise_id, family, inputs, result)
     values ($1,$2,1,'t','p','f','{}',$3)`,
    [`v_${id}`, id, JSON.stringify({ charge: `Charge for ${name}` })],
  );
  await q(`update cases set current_verdict_id=$2 where id=$1`, [id, `v_${id}`]);
}
async function votes(id: string, clemency: number, uphold: number) {
  for (let i = 0; i < clemency; i++) await castVote(id, `${id}-c${i}`, "clemency");
  for (let i = 0; i < uphold; i++) await castVote(id, `${id}-u${i}`, "uphold");
}

beforeAll(async () => {
  await getDb();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("Christmas Eve final ruling", () => {
  it("rules on Dec 24 2026, 12:00 UTC", () => {
    expect(FINAL_RULING_AT.toISOString()).toBe("2026-12-24T12:00:00.000Z");
    expect(juryClosed(new Date("2026-12-24T11:59:59Z"))).toBe(false);
    expect(juryClosed(new Date("2026-12-24T12:00:00Z"))).toBe(true);
    expect(daysUntilRuling(new Date("2026-12-22T12:00:00Z"))).toBe(2);
  });
  it("pardons on a clemency majority; ties and empty juries uphold", () => {
    expect(finalOutcome({ clemency: 3, uphold: 2 })).toBe("pardoned");
    expect(finalOutcome({ clemency: 2, uphold: 2 })).toBe("upheld");
    expect(finalOutcome({ clemency: 0, uphold: 0 })).toBe("upheld");
  });
  it("closes petitions with the jury", () => {
    expect(petitionsOpen({ petitions_enabled: true }, new Date("2026-12-20T00:00:00Z"))).toBe(true);
    expect(petitionsOpen({ petitions_enabled: true }, new Date("2026-12-25T00:00:00Z"))).toBe(false);
    expect(petitionsOpen({ petitions_enabled: false }, new Date("2026-12-20T00:00:00Z"))).toBe(false);
  });
  it("ignores votes after the jury closes", async () => {
    await mkCase("fz", "Frost");
    await castVote("fz", "before", "clemency");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-25T00:00:00Z"));
    expect(await castVote("fz", "after", "uphold")).toBeUndefined();
    expect(await castVote("fz", "before", "uphold")).toBe("clemency");
    expect((await tally("fz")).total).toBe(1);
  });
  it("renders the certificate PDF for both outcomes", async () => {
    for (const outcome of ["pardoned", "upheld"] as const) {
      const pdf = await renderFinalRulingPdf({
        dogName: "Pickle", caseNo: "NP–024", court: "Court of the Philippines", charge: "Unauthorized cheese taxation",
        sentence: "Guard the fridge door until New Year.", outcome, clemency: 12, uphold: 4, ruledAt: FINAL_RULING_AT,
      });
      expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
      expect(pdf.length).toBeGreaterThan(5000);
    }
  });
});

describe("leaderboards", () => {
  it("ranks real cases by votes, clemency share and country strictness", async () => {
    await mkCase("l1", "Biscuit", "Philippines");
    await mkCase("l2", "Mochi", "Japan");
    await mkCase("l3", "Rex", "Philippines");
    await mkCase("lx", "Example", "Japan", true);
    await votes("l1", 1, 5); // 6 votes, mostly uphold
    await votes("l2", 3, 0); // 3 votes, all clemency
    await votes("l3", 2, 1);
    await votes("lx", 50, 0); // examples never rank
    const b = await leaderboards();
    const ids = (rows: { public_no: string }[]) => rows.map((r) => r.public_no).filter((n) => n.startsWith("NP-l"));
    expect(ids(b.mostWanted)).toEqual(["NP-l1", "NP-l2", "NP-l3"]);
    expect(ids(b.mostPardoned)[0]).toBe("NP-l2");
    expect(b.toughest.find((c) => c.country === "Philippines")).toMatchObject({ uphold: 6, total: 10 }); // includes Frost's 1 vote
    expect(b.toughest.find((c) => c.country === "Japan")).toBeUndefined(); // under 5 votes
  });
});
