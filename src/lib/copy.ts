import type { VerdictResult } from "./catalog/generate";

/** One-line jury invitation used on the publication card and in share sheets. */
export function invitationLine(v: VerdictResult) {
  if (v.fixture === "pickle") return "Santa caught him collecting a cheese tax. What says the jury?";
  return `Santa found ${v.dogName} guilty of ${v.charge.charAt(0).toLowerCase()}${v.charge.slice(1)}. What says the jury?`;
}
