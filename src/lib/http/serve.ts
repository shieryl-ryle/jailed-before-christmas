import { storage } from "../storage";

/** Stream a private stored object with HTTP Range support (needed for iOS video playback). */
export async function serveStored(
  req: Request,
  key: string,
  contentType: string,
  opts: { download?: string; cache?: "private" | "public" } = {},
) {
  const st = await storage().stat(key);
  if (!st) return new Response("Not found", { status: 404 });
  const headers = new Headers({
    "Content-Type": contentType,
    "Accept-Ranges": "bytes",
    "Cache-Control": opts.cache === "public" ? "public, max-age=300" : "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  if (opts.download) headers.set("Content-Disposition", `attachment; filename="${opts.download.replace(/[^A-Za-z0-9._-]/g, "_")}"`);
  const range = req.headers.get("range");
  const m = range && /bytes=(\d*)-(\d*)/.exec(range);
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : st.size - Number(m[2]);
    let end = m[1] && m[2] ? Number(m[2]) : st.size - 1;
    if (!m[1]) end = st.size - 1;
    start = Math.max(0, start);
    end = Math.min(end, st.size - 1);
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${st.size}` } });
    headers.set("Content-Range", `bytes ${start}-${end}/${st.size}`);
    headers.set("Content-Length", String(end - start + 1));
    return new Response(await storage().stream(key, { start, end }), { status: 206, headers });
  }
  headers.set("Content-Length", String(st.size));
  return new Response(await storage().stream(key), { status: 200, headers });
}

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
