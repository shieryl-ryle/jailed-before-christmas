import { one } from "@/lib/db";
import { getOrder } from "@/lib/orders";
import { ownedCase } from "@/lib/session";
import { verifyLink } from "@/lib/ids";
import { serveStored } from "@/lib/http/serve";
import type { RenderRow, VerdictRow } from "@/lib/cases";

/**
 * Paid MP4 download. Requires a fulfilled film order AND either the owner cookie or a
 * signed recovery link (?sig=). Always serves the exact render that was purchased.
 */
export async function GET(req: Request, ctx: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await ctx.params;
  const o = await getOrder(orderId);
  if (!o || (o.kind !== "film" && o.kind !== "appeal") || o.status !== "fulfilled" || !o.render_id) return new Response("Not found", { status: 404 });
  const sig = new URL(req.url).searchParams.get("sig");
  const ok = verifyLink(`film:${o.id}`, sig) || !!(await ownedCase(o.case_id));
  if (!ok) return new Response("Not found", { status: 404 });
  const r = await one<RenderRow>(`select * from renders where id=$1 and case_id=$2 and status='ready'`, [o.render_id, o.case_id]);
  if (!r?.final_key) return new Response("Not found", { status: 404 });
  const v = await one<VerdictRow>(`select * from verdicts where id=$1`, [r.verdict_id]);
  const name = `${(v?.result.dogName ?? "dog").replace(/[^A-Za-z0-9]+/g, "-")}-trial.mp4`;
  return serveStored(req, r.final_key, "video/mp4", { download: name });
}
