import { ownedCase } from "@/lib/session";
import { serveStored, json } from "@/lib/http/serve";
import { SHARE_FILES, type ShareVariant } from "@/lib/share";

type ShareCase = { share_status: string | null; share_key: string | null; public_no: string | null; dog_name: string };

/**
 * Owner-only share kit: /api/own/{caseId}/share/{status|story|post|video}[?download=1]
 */
export async function GET(req: Request, ctx: { params: Promise<{ caseId: string; variant: string }> }) {
  const { caseId, variant } = await ctx.params;
  const c = (await ownedCase(caseId)) as (Awaited<ReturnType<typeof ownedCase>> & ShareCase) | null;
  if (!c) return new Response("Not found", { status: 404 });
  if (variant === "status") return json({ status: c.share_status ?? "none" });
  if (!(variant in SHARE_FILES) || variant === "og") return new Response("Not found", { status: 404 });
  if (c.share_status !== "ready" || !c.share_key) return new Response("Not ready", { status: 409 });
  const f = SHARE_FILES[variant as ShareVariant];
  const ext = f.file.split(".").pop();
  const name = `${c.dog_name.replace(/[^A-Za-z0-9]+/g, "-")}-${c.public_no}-${variant}.${ext}`;
  const download = new URL(req.url).searchParams.has("download");
  return serveStored(req, `${c.share_key}/${f.file}`, f.type, download ? { download: name } : {});
}
