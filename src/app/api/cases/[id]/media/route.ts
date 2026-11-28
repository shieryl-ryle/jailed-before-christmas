import { ownedCase } from "@/lib/session";
import { acceptUpload } from "@/lib/uploads";
import { MediaError } from "@/lib/media";
import { json } from "@/lib/http/serve";

export const maxDuration = 300;

/**
 * PUT /api/cases/{id}/media?kind=portrait|clip&name=IMG_0001.MOV
 * Raw file body (streamed to disk, not buffered), so large phone videos work with progress.
 */
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const c = await ownedCase(id);
  if (!c) return json({ error: "This draft isn't yours or has expired." }, 403);
  if (c.is_demo) return json({ error: "Pickle's demo uses the approved evidence. Start your own case to upload." }, 400);
  if (c.published_at) return json({ error: "Unpublish the case before replacing its evidence." }, 409);
  const url = new URL(req.url);
  const kind = url.searchParams.get("kind");
  if (kind !== "portrait" && kind !== "clip") return json({ error: "Unknown upload type." }, 400);
  if (!req.body) return json({ error: "The upload was empty." }, 400);
  try {
    const m = await acceptUpload({
      caseId: id,
      kind,
      body: req.body,
      fileName: (url.searchParams.get("name") || "upload").slice(0, 120),
      mime: req.headers.get("content-type") || "",
    });
    return json({
      id: m.id,
      kind: m.kind,
      durationMs: m.duration_ms,
      hasAudio: m.has_audio,
      thumb: `/api/own/${id}/m/${m.id}/thumb`,
    });
  } catch (e) {
    return json({ error: e instanceof MediaError ? e.userMessage : "Upload failed. Please try again." }, 422);
  }
}
