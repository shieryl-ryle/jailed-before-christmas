import type { NextConfig } from "next";

/**
 * Cache Components / partial prefetching are off: nearly every screen reads per-request
 * database or cookie state (see docs/adr/ADR-004). Native/WASM packages stay external.
 */
const nextConfig: NextConfig = {
  cacheComponents: false,
  serverExternalPackages: ["@electric-sql/pglite", "sharp", "pg", "stripe", "@pdf-lib/fontkit", "pdf-lib"],
  poweredByHeader: false,
  outputFileTracingIncludes: { "/**": ["./assets/**/*"] },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
