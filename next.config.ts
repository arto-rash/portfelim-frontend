import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // The public blog moved to the marketing origin — content belongs on
      // the main domain, where its authority accrues. The admin editor stays
      // here (/admin/blog); only the reading surface moved.
      { source: "/blog", destination: "https://jabish.az/blogs", permanent: true },
      { source: "/blog/:slug", destination: "https://jabish.az/blogs/:slug", permanent: true },
    ];
  },
  /* config options here */
};

export default nextConfig;
