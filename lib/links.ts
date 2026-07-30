/**
 * Links from the app to the public marketing site.
 *
 * Mirror of the landing site's lib/links.ts, which points the other way. The
 * public teacher directory and profile pages live over there so they can be
 * server-rendered and indexed, so anything linking to them has to cross
 * origins — a bare /teachers would 404 in this app.
 */
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://portfelim.vercel.app").replace(/\/$/, "");

export function siteUrl(path = "/"): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/** A teacher's public profile on the marketing site. */
export function publicProfileUrl(slug: string): string {
  return siteUrl(`/teacher/${encodeURIComponent(slug)}`);
}

/** The public teacher directory. */
export function directoryUrl(): string {
  return siteUrl("/teachers");
}
