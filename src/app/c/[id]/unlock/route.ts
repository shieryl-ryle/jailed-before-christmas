import { NextResponse } from "next/server";
import { verifyOwner } from "@/lib/cases";
import { setOwnerCookie } from "@/lib/session";

/** Private manage link: /c/{id}/unlock?k={ownerToken} → restores ownership in this browser. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const k = url.searchParams.get("k");
  const c = await verifyOwner(id, k);
  if (!c || !k) return NextResponse.redirect(new URL(`/c/${id}/private`, url));
  await setOwnerCookie(id, k);
  const res = NextResponse.redirect(new URL(`/c/${id}/manage`, url));
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
