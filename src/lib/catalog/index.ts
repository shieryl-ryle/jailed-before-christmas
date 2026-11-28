import type { FamilyId, FamilyModule, Premise } from "./types";
import { family as food } from "./families/food";
import { family as presents } from "./families/presents";
import { family as stockings } from "./families/stockings";
import { family as trees } from "./families/trees";
import { family as toys } from "./families/toys";
import { family as carols } from "./families/carols";
import { family as sofas } from "./families/sofas";
import { family as laps } from "./families/laps";
import { family as sleighs } from "./families/sleighs";
import { family as elves } from "./families/elves";
import { family as snow } from "./families/snow";
import { family as guests } from "./families/guests";

/**
 * Catalog version. Bump when premise TEXT changes. Premise IDs are positional
 * (`food-01`), so only ever APPEND premises; never reorder or delete (mark retired instead).
 * Saved verdicts store their full text, so old cases never change.
 */
export const CATALOG_VERSION = "2026.11-v1";

export const FAMILIES: FamilyModule[] = [
  food, presents, stockings, trees, toys, carols, sofas, laps, sleighs, elves, snow, guests,
];

export const FAMILY_BY_ID = Object.fromEntries(FAMILIES.map((f) => [f.id, f])) as Record<FamilyId, FamilyModule>;

export interface CatalogPremise extends Premise {
  id: string;
  family: FamilyId;
}

export const PREMISES: CatalogPremise[] = FAMILIES.flatMap((f) =>
  f.premises.map((p, i) => ({ ...p, id: `${f.id}-${String(i + 1).padStart(2, "0")}`, family: f.id })),
);

export const PREMISE_BY_ID = Object.fromEntries(PREMISES.map((p) => [p.id, p])) as Record<string, CatalogPremise>;

export function familyLabel(id: string) {
  return FAMILY_BY_ID[id as FamilyId]?.label ?? "Christmas crimes";
}
