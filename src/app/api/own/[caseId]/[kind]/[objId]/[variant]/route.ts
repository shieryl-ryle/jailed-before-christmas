import { one } from "@/lib/db";
import { ownedCase } from "@/lib/session";
import { serveStored } from "@/lib/http/serve";
import { storage } from "@/lib/storage";
import type { MediaRow, RenderRow } from "@/lib/cases";

/**
 * Owner-only media: /api/own/{caseId}/m/{mediaId}/{thumb|portrait|clip|poster}
 *                   /api/own/{caseId}/r/{renderId}/{preview|poster}
 * The final MP4 is never served here — only via a paid download entitlement.
 */
export async function GET(req: Request, ctx: { params: Promise<{ caseId: string; kind: string; objId: string; variant: string }> }) {
  const { caseId, kind, objId, variant } = await ctx.params;
  const c = await ownedCase(caseId);
  if (!c) return new Response("Not found", { status: 404 });
  if (kind === "m") {
    const m = await one<MediaRow & { normalized_key: string; thumb_key: string }>(`select * from media where id=$1 and case_id=$2`, [objId, caseId]);
    if (!m || m.status !== "ready") return new Response("Not found", { status: 404 });
    if (variant === "thumb" || variant === "poster") return serveStored(req, m.thumb_key!, "image/jpeg");
    if (variant === "portrait" && m.kind === "portrait") return serveStored(req, m.normalized_key!, "image/jpeg");
    if (variant === "clip" && m.kind === "clip") return serveStored(req, m.normalized_key!, "video/mp4");
  }
  if (kind === "r") {
    const r = await one<RenderRow>(`select * from renders where id=$1 and case_id=$2`, [objId, caseId]);
    if (!r) return new Response("Not found", { status: 404 });
    if (variant === "captions") {
      const v = await one<{ result: { captions: { charge: string; defense: string; sentence: string } } }>(`select result from verdicts where id=$1`, [r.verdict_id]);
      const cap = v!.result.captions;
      const vtt = `WEBVTT

00:00.000 --> 00:02.100
GUILTY. ${cap.charge}

00:02.100 --> 00:07.100
“${cap.defense}”

00:07.100 --> 00:10.000
The Christmas sentence: ${cap.sentence} — Santa Claus
`;
      return new Response(vtt, { headers: { "Content-Type": "text/vtt; charset=utf-8", "Cache-Control": "private, no-store" } });
    }
    if (r.status !== "ready") return new Response("Not found", { status: 404 });
    if (variant === "preview") {
      // Once this film is paid for, the owner watches it clean (no FREE PREVIEW watermark).
      const paid = await one(`select 1 from orders where render_id=$1 and kind in ('film','appeal') and status='fulfilled'`, [r.id]);
      const clean = paid && r.final_key ? r.final_key.replace(/final.mp4$/, "public.mp4") : null;
      if (clean && (await storage().stat(clean))) return serveStored(req, clean, "video/mp4");
      return serveStored(req, r.preview_key!, "video/mp4");
    }
    if (variant === "poster") return serveStored(req, r.poster_key!, "image/jpeg");
  }
  return new Response("Not found", { status: 404 });
}
