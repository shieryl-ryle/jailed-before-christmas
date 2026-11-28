import { getPetition, petitionTokenOk } from "@/lib/petitions";
import { petitionToken } from "@/lib/session";
import { verifyLink } from "@/lib/ids";
import { renderPetitionPdf } from "@/lib/pdf";

/** Paid petition PDF: only for a published filing, to its author (cookie) or a signed link. */
export async function GET(req: Request, ctx: { params: Promise<{ pid: string }> }) {
  const { pid } = await ctx.params;
  const p = await getPetition(pid);
  if (!p || p.status !== "published") return new Response("Not found", { status: 404 });
  const sig = new URL(req.url).searchParams.get("sig");
  if (!petitionTokenOk(p, await petitionToken(pid)) && !verifyLink(`petition:${pid}`, sig)) return new Response("Not found", { status: 404 });
  const pdf = await renderPetitionPdf(p.document, { status: "FILED", filedAt: p.published_at ? new Date(p.published_at) : new Date() });
  const name = `Petition-${p.document.dogName.replace(/[^A-Za-z0-9]+/g, "-")}-${p.document.caseNo}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
