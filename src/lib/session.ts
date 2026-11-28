import { cookies } from "next/headers";
import { config } from "./config";
import { getCase, verifyOwner } from "./cases";
import { newId, verifyLink } from "./ids";

const year = 60 * 60 * 24 * 365;
const base = { httpOnly: true, sameSite: "lax" as const, secure: config.isProd, path: "/" };

export const ownerCookieName = (caseId: string) => `jbc_o_${caseId}`;
export const petitionCookieName = (id: string) => `jbc_p_${id}`;
export const VOTER_COOKIE = "jbc_v";

export async function setOwnerCookie(caseId: string, token: string) {
  (await cookies()).set(ownerCookieName(caseId), token, { ...base, maxAge: year });
}

/** The draft, if this browser holds its owner token. */
export async function ownedCase(caseId: string) {
  const token = (await cookies()).get(ownerCookieName(caseId))?.value;
  // Email-recovery cookies carry a signed, expiring grant instead of the raw owner token.
  if (token?.startsWith("sig:")) return verifyLink(`owner:${caseId}`, token.slice(4)) ? getCase(caseId) : null;
  return verifyOwner(caseId, token);
}

export async function ownerToken(caseId: string) {
  return (await cookies()).get(ownerCookieName(caseId))?.value;
}

export async function caseExists(caseId: string) {
  return !!(await getCase(caseId));
}

export async function setPetitionCookie(id: string, token: string) {
  (await cookies()).set(petitionCookieName(id), token, { ...base, maxAge: year });
}
export async function petitionToken(id: string) {
  return (await cookies()).get(petitionCookieName(id))?.value;
}

export async function getVoterId() {
  return (await cookies()).get(VOTER_COOKIE)?.value;
}
/** Only callable from route handlers / server actions. */
export async function ensureVoterId() {
  const jar = await cookies();
  let v = jar.get(VOTER_COOKIE)?.value;
  if (!v || !/^[A-Za-z0-9_-]{12,40}$/.test(v)) {
    v = newId(16);
    jar.set(VOTER_COOKIE, v, { ...base, maxAge: year * 2 });
  }
  return v;
}
