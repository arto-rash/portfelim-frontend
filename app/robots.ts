import type { MetadataRoute } from "next";

/**
 * Deliberately permissive, and deliberately without a sitemap.
 *
 * This subdomain is removed from search with a `noindex` on every route (see
 * the `robots` key in app/layout.tsx) and an X-Robots-Tag header for the
 * responses metadata never touches (next.config.ts). Not with Disallow.
 *
 * The distinction is the whole point: Disallow blocks crawling, not indexing.
 * A URL that is already in the index and then blocked cannot be re-fetched, so
 * Google never discovers the noindex and keeps showing whatever title it
 * cached – which is exactly the state this file is here to get us out of.
 *
 * So this stays permissive permanently. Do not "tidy it up" to Disallow: /
 * once the pages have dropped out; that is how they come back.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/" }],
  };
}
