import { ownedCase } from "@/lib/session";
import { currentRender } from "@/lib/cases";
import { json } from "@/lib/http/serve";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const c = await ownedCase(id);
  if (!c) return json({ error: "not found" }, 404);
  const r = await currentRender(c);
  if (!r) return json({ status: "none" });
  return json({
    status: r.status,
    progress: r.progress,
    attempts: r.attempts,
    error: r.status === "failed" ? "The renderer hit a snag." : null,
    preview: r.status === "ready" ? `/api/own/${id}/r/${r.id}/preview` : null,
    poster: r.status === "ready" ? `/api/own/${id}/r/${r.id}/poster` : null,
  });
}
