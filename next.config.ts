import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone", // self-hosted: node server.js (see .github/workflows/deploy.yml)
  // The figure PNG route (app/api/figure) rasterises with resvg, a native
  // module, and reads its fonts and map data from disk: keep the module out
  // of the bundle and the files in the deployment.
  serverExternalPackages: ["@resvg/resvg-js"],
  outputFileTracingIncludes: {
    "/api/figure": ["./lib/figures/fonts/**/*", "./public/maps/**/*", "./public/diagrams/**/*"],
  },
  async redirects() {
    return [
      // The public blog moved to the marketing origin — content belongs on
      // the main domain, where its authority accrues. The admin editor stays
      // here (/admin/blog); only the reading surface moved.
      { source: "/blog", destination: "https://jabish.az/blogs", permanent: true },
      { source: "/blog/:slug", destination: "https://jabish.az/blogs/:slug", permanent: true },
    ];
  },

  async headers() {
    return [
      {
        // The same noindex the metadata sets, as a header, because the
        // metadata API cannot reach every response: /manifest.webmanifest,
        // /opengraph-image.png, /favicon.ico and /api/* carry no <head>. Images
        // in particular can be indexed in Google Images on their own, and a
        // <meta> tag never gets near them.
        source: "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
