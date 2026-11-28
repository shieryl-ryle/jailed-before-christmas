import { config } from "@/lib/config";
import { q } from "@/lib/db";
import { safeEqual } from "@/lib/ids";

/** Ops: requeue failed trial-film renders. `Authorization: Bearer <ADMIN_TOKEN>`. */
export async function POST(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!config.adminToken || !safeEqual(token, config.adminToken)) return new Response("Not found", { status: 404 });
  const rows = await q(`update renders set status='queued', attempts=0, error=null, progress=0, locked_at=null where status='failed' returning id`);
  return Response.json({ requeued: rows.length });
}
