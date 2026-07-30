import { NextResponse, type NextRequest } from "next/server";
import { FEATURES } from "@/lib/features";

/**
 * Hard-blocks the routes of dormant platform features (see lib/features.ts).
 * Hiding them from the nav is not enough — typing /classes etc. must 404.
 * Flip a feature flag back on and its routes come back automatically.
 */
const BLOCKED: { flag: keyof typeof FEATURES; prefixes: string[] }[] = [
  { flag: "classes", prefixes: ["/classes", "/calendar", "/roster"] },
  { flag: "students", prefixes: ["/student"] },
  { flag: "orgs", prefixes: ["/qurum", "/q", "/join", "/admin/orgs"] },
  { flag: "jobs", prefixes: ["/jobs", "/applications", "/my-jobs", "/admin/jobs"] },
  // /teachers is deliberately absent: the public directory moved to the
  // marketing site, so this app no longer has that route to block.
  { flag: "profiles", prefixes: ["/profile/public"] },
];

/** Segment-aware prefix match, so "/q" never swallows "/quiz". */
function matches(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(prefix + "/");
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  for (const { flag, prefixes } of BLOCKED) {
    if (!FEATURES[flag] && prefixes.some((p) => matches(pathname, p))) {
      // Rewrite to a route that doesn't exist → renders the 404 page
      // without leaking that the feature is merely switched off.
      return NextResponse.rewrite(new URL("/_dormant/404", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/classes/:path*",
    "/calendar/:path*",
    "/roster/:path*",
    "/student/:path*",
    "/qurum/:path*",
    "/q/:path*",
    "/join/:path*",
    "/admin/orgs/:path*",
    "/admin/jobs/:path*",
    "/jobs/:path*",
    "/applications/:path*",
    "/my-jobs/:path*",
    "/profile/public/:path*",
  ],
};
