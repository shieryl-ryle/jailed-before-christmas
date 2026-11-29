import { one } from "@/lib/db";
import { getPublicCase, tally, type RenderRow } from "@/lib/cases";
import { serveStored } from "@/lib/http/serve";
import { storage } from "@/lib/storage";
import { courtName } from "@/lib/countries";
import { displayCaseNo } from "@/lib/ids";
import { FINAL_RULING_AT, finalOutcome, juryClosed } from "@/lib/final";
import { renderFinalRulingPdf } from "@/lib/pdf";

/** Public media for published cases only: portrait | thumb | poster | preview | captions.vtt */
export async function GET(req: Request, ctx: { params: Promise<{ no: string; variant: string }> }) {
  const { no, variant } = await ctx.params;
  const pc = await getPublicCase(no);
  if (!pc) return new Response("Not found", { status: 404 });
  if (variant === "portrait" || variant === "thumb") {
    const m = await one<{ normalized_key: string; thumb_key: string }>(
      `select m.normalized_key, m.thumb_key from media m join cases c on c.portrait_media_id=m.id where c.id=$1 and m.status='ready'`,
      [pc.id],
    );
    if (!m) return new Response("Not found", { status: 404 });
    return serveStored(req, variant === "thumb" ? m.thumb_key : m.normalized_key, "image/jpeg", { cache: "public" });
  }
  if (variant === "og.jpg") {
    // Link-preview card (GUILTY + charge + QR). Falls back to the portrait until it's built.
    const s = await one<{ share_status: string | null; share_key: string | null }>(
      `select share_status, share_key from cases where id=$1`,
      [pc.id],
    );
    if (s?.share_status === "ready" && s.share_key) return serveStored(req, `${s.share_key}/og.jpg`, "image/jpeg", { cache: "public" });
    const m = await one<{ normalized_key: string }>(
      `select m.normalized_key from media m join cases c on c.portrait_media_id=m.id where c.id=$1 and m.status='ready'`,
      [pc.id],
    );
    if (!m) return new Response("Not found", { status: 404 });
    return serveStored(req, m.normalized_key, "image/jpeg", { cache: "public" });
  }
  if (variant === "still") {
    // A clean frame from the owner's clip (no captions) for the case tile.
    const m = await one<{ thumb_key: string }>(
      `select m.thumb_key from media m join cases c on c.clip_media_id=m.id where c.id=$1 and m.status='ready'`,
      [pc.id],
    );
    if (!m) return new Response("Not found", { status: 404 });
    return serveStored(req, m.thumb_key, "image/jpeg", { cache: "public" });
  }
  if (variant === "final-ruling.pdf") {
    // Christmas Eve certificate, only once the jury has closed.
    if (!juryClosed()) return new Response("Not yet: Santa rules on Christmas Eve.", { status: 404 });
    const t = await tally(pc.id);
    const pdf = await renderFinalRulingPdf({
      dogName: pc.dog_name,
      caseNo: displayCaseNo(pc.public_no),
      court: courtName(pc.country),
      charge: pc.verdict.charge,
      sentence: pc.verdict.sentence,
      outcome: finalOutcome(t),
      clemency: t.clemency,
      uphold: t.uphold,
      ruledAt: FINAL_RULING_AT,
    });
    const file = `${pc.dog_name.replace(/[^w-]+/g, "_")}-final-ruling-${pc.public_no}.pdf`;
    return new Response(new Uint8Array(pdf), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${file}"`, "Cache-Control": "public, max-age=3600" },
    });
  }
  if (variant === "captions.vtt") {
    const c = pc.verdict.captions;
    const vtt = `WEBVTT\n\n00:00.000 --> 00:02.100\nGUILTY. ${c.charge}\n\n00:02.100 --> 00:07.100\n“${c.defense}”\n\n00:07.100 --> 00:10.000\nThe Christmas sentence: ${c.sentence} — Santa Claus\n`;
    return new Response(vtt, { headers: { "Content-Type": "text/vtt; charset=utf-8", "Cache-Control": "public, max-age=300" } });
  }
  const r = pc.render_id ? await one<RenderRow>(`select * from renders where id=$1 and status='ready'`, [pc.render_id]) : undefined;
  if (!r) return new Response("Not found", { status: 404 });
  if (variant === "poster") return serveStored(req, r.poster_key!, "image/jpeg", { cache: "public" });
  if (variant === "preview") {
    // Published cases are paid: serve the clean public film (older renders fall back to the preview).
    const clean = r.final_key ? r.final_key.replace(/final.mp4$/, "public.mp4") : null;
    if (clean && (await storage().stat(clean))) return serveStored(req, clean, "video/mp4", { cache: "public" });
    return serveStored(req, r.preview_key!, "video/mp4", { cache: "public" });
  }
  return new Response("Not found", { status: 404 });
}
