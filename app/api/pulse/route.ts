import { after } from "next/server";
import { forwardAnalytics, forwardHeaders } from "@/lib/analyticsServer";

/**
 * The page-view beacon. The tracker posts a small JSON body here on every
 * navigation; this replies at once and forwards the hit to the API after the
 * response has gone out, so the visitor never waits on analytics.
 *
 * Deliberately unremarkable: no "analytics" or "collect" in the path, and
 * same-origin, so content blockers have no reason to look twice at it.
 */

export const runtime = "nodejs";

const SITE = "app";

/** 4 KB is many times what a page view needs; anything larger is not one. */
const MAX_BODY = 4096;

function noContent() {
  return new Response(null, { status: 204 });
}

export async function POST(request: Request) {
  let text: string;
  try {
    text = await request.text();
  } catch {
    return noContent();
  }
  if (text.length === 0 || text.length > MAX_BODY) return noContent();

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return noContent();
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return noContent();

  const headers = forwardHeaders(request);
  after(() => forwardAnalytics(SITE, body as Record<string, unknown>, headers));

  return noContent();
}
