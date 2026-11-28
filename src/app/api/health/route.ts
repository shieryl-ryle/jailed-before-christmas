import { q } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Liveness + DB check for the platform health probe. Reveals no configuration. */
export async function GET() {
  try {
    await q("select 1");
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
