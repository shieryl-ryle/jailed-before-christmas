import { NextResponse, type NextRequest } from "next/server";

/**
 * Issue the anonymous voter cookie when a public case is first viewed, so that every tab of
 * the browser shares one voter id BEFORE any vote is cast (simultaneous first taps then
 * collapse into a single vote via the votes primary key).
 */
export function proxy(req: NextRequest) {
  const res = NextResponse.next();
  if (!req.cookies.get("jbc_v")?.value) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    const id = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    res.cookies.set("jbc_v", id, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 730,
    });
  }
  return res;
}

export const config = { matcher: ["/cases/:path*"] };
