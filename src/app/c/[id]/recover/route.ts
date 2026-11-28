import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { config } from "@/lib/config";
import { verifyLink } from "@/lib/ids";
import { ownerCookieName } from "@/lib/session";

/** Emailed recovery link → grants owner access in this browser for 30 days. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const sig = url.searchParams.get("sig");
  if (!verifyLink(`owner:${id}`, sig)) return NextResponse.redirect(new URL(`/c/${id}/private`, url));
  const { signLink } = await import("@/lib/ids");
  (await cookies()).set(ownerCookieName(id), `sig:${signLink(`owner:${id}`, 30 * 86400)}`, {
    httpOnly: true, sameSite: "lax", secure: config.isProd, path: "/", maxAge: 30 * 86400,
  });
  return NextResponse.redirect(new URL(`/c/${id}/manage`, url));
}
