/**
 * Server-side half of the page-view beacon.
 *
 * The browser posts to this site's own /api/pulse route, and the route hands
 * the hit to the API from here with the headers the API needs to attribute it:
 * the visitor's IP address and coarse location as Vercel saw them, and the
 * shared secret that tells the API those headers can be trusted. Same-origin
 * on the way in keeps the beacon clear of ad-block lists and CORS; server to
 * server on the way out keeps the secret out of the browser.
 *
 * Keep this file identical in the landing and app repos.
 */

const API_URL = (process.env.NEXT_PUBLIC_API_URL || "https://api.jabish.az/api").replace(/\/$/, "");
const SECRET = process.env.ANALYTICS_INGEST_SECRET ?? "";

export type AnalyticsSite = "landing" | "app";

/**
 * Header values are ByteStrings: a character above U+00FF makes fetch throw
 * and — because this whole path is best-effort — the hit would vanish without
 * a trace. Vercel already percent-encodes city names (RFC 3986), so the value
 * normally arrives ASCII-safe and passes straight through; anything else is
 * encoded here and decoded again by the API. "Bakı" is the case that matters.
 */
function headerSafe(value: string | null): string {
  if (!value) return "";

  return /^[\x20-\x7E]*$/.test(value) ? value : encodeURIComponent(value);
}

/** Same problem, but the API parses these — so drop odd bytes rather than encode. */
function asciiOnly(value: string | null): string {
  return value ? value.replace(/[^\x20-\x7E]/g, "") : "";
}

/**
 * The headers to forward for one request. Build them while the request is
 * still live — inside after() the request may already be gone.
 */
export function forwardHeaders(request: Request): Record<string, string> {
  const h = request.headers;
  const out: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  if (SECRET) out["X-Analytics-Secret"] = SECRET;

  // Vercel overwrites x-forwarded-for with the client's public address, so
  // the first entry is the visitor, not something the visitor sent.
  const ip = asciiOnly(h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip"));
  if (ip) out["X-Analytics-Ip"] = ip;

  const geo: [string, string][] = [
    ["x-vercel-ip-country", "X-Analytics-Country"],
    ["x-vercel-ip-country-region", "X-Analytics-Region"],
    ["x-vercel-ip-city", "X-Analytics-City"],
  ];
  for (const [from, to] of geo) {
    const value = headerSafe(h.get(from));
    if (value) out[to] = value;
  }

  const ua = asciiOnly(h.get("user-agent"));
  if (ua) out["User-Agent"] = ua;

  const lang = asciiOnly(h.get("accept-language"));
  if (lang) out["Accept-Language"] = lang;

  // The app sends its bearer token so the API can attribute the hit to the
  // member (and drop admins' own traffic). The landing has no accounts.
  const auth = h.get("authorization");
  if (auth?.startsWith("Bearer ")) out.Authorization = asciiOnly(auth);

  return out;
}

/**
 * Fire the hit at the API. Analytics must never break a page, so this never
 * throws — but it does say so in the server log, because a beacon that fails
 * silently looks exactly like a site with no visitors.
 */
export async function forwardAnalytics(
  site: AnalyticsSite,
  payload: Record<string, unknown>,
  headers: Record<string, string>,
): Promise<void> {
  try {
    const response = await fetch(`${API_URL}/analytics/collect`, {
      method: "POST",
      headers,
      cache: "no-store",
      // `site` last: the route decides which site it is, not the client.
      body: JSON.stringify({ ...payload, site }),
      signal: AbortSignal.timeout(3000),
    });

    if (!response.ok) {
      console.warn(`[analytics] ${API_URL} replied ${response.status}`);
    }
  } catch (error) {
    console.warn("[analytics] could not reach the API:", (error as Error)?.message ?? error);
  }
}
