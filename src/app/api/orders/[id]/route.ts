import { getOrder, reconcileOrder } from "@/lib/orders";
import { ownedCase, petitionToken } from "@/lib/session";
import { getPetition, petitionTokenOk } from "@/lib/petitions";
import { json } from "@/lib/http/serve";

/** Order status for the buyer only; reconciles with the provider if the webhook hasn't landed. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const o = await getOrder(id);
  if (!o) return json({ error: "not found" }, 404);
  let allowed = false;
  if (o.kind === "film" || o.kind === "appeal") allowed = !!(await ownedCase(o.case_id));
  else if (o.petition_id) {
    const p = await getPetition(o.petition_id);
    allowed = !!p && petitionTokenOk(p, await petitionToken(p.id));
  }
  if (!allowed) return json({ error: "not found" }, 404);
  const status = await reconcileOrder(id).catch(() => o.status);
  return json({ status: status ?? o.status });
}
