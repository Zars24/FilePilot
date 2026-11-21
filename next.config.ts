import type { NextConfig } from "next";

// Static export (D2). No server, no route handlers, no dynamic server APIs.
// NOTE: `headers()` is unsupported with `output: "export"`, so the CSP and other
// security headers must be set by the static host (see docs/IMPLEMENTATION_BLUEPRINT.md §7.3).
const nextConfig: NextConfig = {
  output: "export",
  // Emit `tools/<slug>/index.html` so nested RSC payloads and prefetch URLs match
  // on a plain static host (avoids 404 prefetch requests).
  trailingSlash: true,
  poweredByHeader: false,
  images: {
    // Default image optimizer needs a server; static export requires this.
    unoptimized: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
