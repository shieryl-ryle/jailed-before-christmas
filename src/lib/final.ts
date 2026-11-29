// Christmas Eve final ruling: the jury closes at one fixed instant and every public case gets
// Santa's last word, computed from the final tally (no extra state to store or migrate).

/** Dec 24 2026, 12:00 UTC (8pm in Manila, 7am in New York). Override with FINAL_RULING_AT. */
export const FINAL_RULING_AT = new Date(process.env.FINAL_RULING_AT || "2026-12-24T12:00:00Z");

export function juryClosed(now = new Date()) {
  return now.getTime() >= FINAL_RULING_AT.getTime();
}

export type FinalOutcome = "pardoned" | "upheld";

/** Majority clemency pardons; a tie or no votes leaves Santa's sentence standing. */
export function finalOutcome(t: { clemency: number; uphold: number }): FinalOutcome {
  return t.clemency > t.uphold ? "pardoned" : "upheld";
}

export function petitionsOpen(c: { petitions_enabled: boolean }, now = new Date()) {
  return c.petitions_enabled && !juryClosed(now);
}

export function daysUntilRuling(now = new Date()) {
  return Math.max(0, Math.ceil((FINAL_RULING_AT.getTime() - now.getTime()) / 86_400_000));
}

export const RULING_LABEL = "Christmas Eve";
