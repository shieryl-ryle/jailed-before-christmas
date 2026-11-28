import { config } from "./config";

/** Transactional email via Resend's HTTP API (optional). Returns false when not configured. */
export async function sendEmail(to: string, subject: string, text: string) {
  if (!config.resendApiKey || !config.emailFrom) return false;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${config.resendApiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: config.emailFrom, to, subject, text }),
  });
  if (!r.ok) console.error("[email] send failed", r.status, await r.text().catch(() => ""));
  return r.ok;
}
