import { config } from "@/lib/config";
import { q } from "@/lib/db";
import { safeEqual } from "@/lib/ids";

/**
 * Ops: re-render the example cases' films (e.g. after a sound or caption change) and rebuild their
 * share kits once the new films are ready. `Authorization: Bearer <ADMIN_TOKEN>`.
 */
export async function POST(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!config.adminToken || !safeEqual(token, config.adminToken)) return new Response("Not found", { status: 404 });
  const renders = await q(
    `update renders set status='queued', attempts=0, error=null, progress=0, locked_at=null
     where case_id in (select id from cases where is_example) returning id`,
  );
  // Share kits are only claimed once their film is 'ready' again, so they pick up the new film.
  const kits = await q(`update cases set share_status='queued', share_attempts=0, share_source=null where is_example returning id`);
  return Response.json({ renders: renders.length, shareKits: kits.length });
}
