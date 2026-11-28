import crypto from "node:crypto";
import { config } from "./config";

export const newId = (bytes = 12) => crypto.randomBytes(bytes).toString("base64url");
export const newToken = () => crypto.randomBytes(24).toString("base64url");
export const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

export function hmac(data: string) {
  return crypto.createHmac("sha256", config.appSecret).update(data).digest("base64url");
}

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** Signed, expiring capability string: `${payload}.${exp}.${sig}` */
export function signLink(payload: string, ttlSeconds: number) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  return `${exp}.${hmac(`${payload}.${exp}`)}`;
}
export function verifyLink(payload: string, sig: string | null | undefined) {
  if (!sig) return false;
  const [expStr, mac] = sig.split(".");
  const exp = Number(expStr);
  if (!exp || exp < Date.now() / 1000) return false;
  return safeEqual(mac ?? "", hmac(`${payload}.${exp}`));
}

/** "NP-024" display form uses an en dash: "NP–024". */
export const displayCaseNo = (no: string | null | undefined) => (no ?? "").replace("-", "–");
